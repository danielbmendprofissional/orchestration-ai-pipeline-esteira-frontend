import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { SEM_PAPEL, comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const APP = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto', sigla: 'VLT' };
const BASE = 'https://gitlab.exemplo.local/vlt';
const ACAO_REABRIR = '019a0000-0000-7000-8000-000000000401';

const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });

/** API simulada com uma Fatia em correção (MR fechada pela reprovação); `podeReabrir` = MOR/Aprovador. */
async function comFatiaEmCorrecao(page: Page, podeReabrir: boolean) {
  const estado = { reabrindo: false, chamadas: [] as string[] };
  const geradoEm = new Date().toISOString();
  const bloqueada = { pode: false, motivo: 'sem-mr-aberta' };
  const acoes = (): Esquemas['AcoesDaFatiaDto'] => {
    const reabrir = estado.reabrindo
      ? { pode: false, motivo: 'decisao-em-andamento' }
      : podeReabrir ? { pode: true, motivo: null } : { pode: false, motivo: 'papel' };
    return { podeAbrirReview: bloqueada, podeAprovar: bloqueada, podeReprovar: bloqueada, podeReabrir: reabrir };
  };
  const decisao = () => (estado.reabrindo ? 'reabrindo' : 'nenhuma');
  const linha = (): Esquemas['FatiaDoPainelDto'] => ({
    aplicacaoId: APP.id, aplicacao: APP.nome, sigla: APP.sigla, codigo: 'R9', titulo: 'Titulo R9', estado: 'em-revisao', progresso: null,
    emCorrecao: true, formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
    acoes: acoes(), review: { estado: 'nenhum', link: null }, decisao: decisao(),
  });
  const gaveta = (): Esquemas['GavetaDto'] => ({
    aplicacaoId: APP.id, codigo: 'R9', titulo: 'Titulo R9', estado: 'em-revisao', progresso: null, emCorrecao: true, formatoAnterior: false,
    spec: { disponivel: true, caminho: 'specs/R9.md', link: `${BASE}/workspace/-/blob/main/specs/R9.md`, risco: 'medio', formatoAnterior: false },
    mae: null, filhas: [], tasks: [],
    repositorios: [{
      repositorio: 'api', branch: 'feature/r9-slug', linkBranch: `${BASE}/api/-/tree/feature/r9-slug`,
      mrs: [{ iid: 7, titulo: 'R9: Titulo', estado: 'closed', branch: 'feature/r9-slug', statusPipeline: 'success', link: `${BASE}/api/-/merge_requests/7`, linkBranch: null }],
    }],
    acoes: acoes(), review: { estado: 'nenhum', link: null }, decisao: decisao(),
    acoesPedidas: estado.reabrindo
      ? [{
          id: ACAO_REABRIR, tipo: 'reabrir', estado: 'pedida', repositorio: 'api', mrIid: 7, pedidaPor: 'dev', pedidaEm: geradoEm, atualizadaEm: geradoEm,
          codigoErro: null, comentario: null, podeReexecutar: { pode: false, motivo: 'nao-falhou' },
        }]
      : [],
  });

  await page.route('**/features.json', (rota) => json(rota, 200, { A1: true, P1: true, P2: true }));
  await page.route('**/api/v1/fatias**', (rota) => {
    const h = rota.request().headers();
    const corpo: Esquemas['PainelListaDto'] = {
      itens: [linha()], pagina: 1, tamanhoPagina: 20, total: 1, totalPaginas: 1, avisos: [],
      aplicacoes: [{ ...APP, geradoEm, desatualizado: false }], geradoEm, desatualizado: false,
    };
    return json(rota, 200, corpo, { 'X-Page': h['x-page'] ?? '1', 'X-Page-Size': h['x-page-size'] ?? '20' });
  });
  await page.route('**/api/v1/aplicacoes/*/fatias/R9/**', (rota) => {
    const { pathname } = new URL(rota.request().url());
    if (rota.request().method() === 'POST' && pathname.endsWith('/fatias/R9/reabrir')) {
      estado.chamadas.push(pathname);
      estado.reabrindo = true;
      const corpo: Esquemas['AcoesPedidasDto'] = { acoes: [{ id: ACAO_REABRIR, tipo: 'reabrir', estado: 'pedida', repositorio: 'api', mrIid: 7 }] };
      return json(rota, 202, corpo);
    }
    return json(rota, 404);
  });
  await page.route('**/api/v1/aplicacoes/*/fatias/R9', (rota) => json(rota, 200, gaveta()));
  return estado;
}

async function semViolacoes(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  const resultado = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(resultado.violations).toEqual([]);
}

test.describe('@P2c Reabrir a MR', () => {
  test('MOR abre a gaveta da Fatia em correção, confirma Reabrir MR e vê a Ação em andamento (axe)', { tag: '@P2c' }, async ({ page }) => {
    await comSessao(page);
    const sim = await comFatiaEmCorrecao(page, true);
    await page.goto('/fatias');

    await page.getByTestId('fatia-abrir').click();
    await expect(page.getByTestId('gaveta-reabrir')).toBeEnabled();
    await semViolacoes(page);

    await page.getByTestId('gaveta-reabrir').click();
    await expect(page.getByRole('dialog', { name: /Reabrir a MR de R9\?/ })).toBeVisible();
    expect(sim.chamadas).toEqual([]);
    await semViolacoes(page);

    await page.getByTestId('reabrir-confirmar').click();
    await expect(page.getByTestId('gaveta-aviso')).toContainText('Reabrindo a MR');
    await expect(page.getByTestId('gaveta-acao')).toHaveCount(1);
    await expect(page.getByTestId('gaveta-acao')).toContainText('Reabrir MR');
    await expect(page.getByTestId('gaveta-acao')).toContainText('pedida');
    await expect(page.getByTestId('gaveta-reabrir')).toBeDisabled();
    expect(sim.chamadas).toHaveLength(1);
    await expect(page.getByTestId('decisao-estado')).toHaveText('reabrindo a MR');
    await semViolacoes(page);
  });

  test('Membro vê o botão Reabrir MR desativado, com o motivo (axe)', { tag: '@P2c' }, async ({ page }) => {
    await comSessao(page, SEM_PAPEL);
    const sim = await comFatiaEmCorrecao(page, false);
    await page.goto('/fatias');

    await page.getByTestId('fatia-abrir').click();
    const botao = page.getByTestId('gaveta-reabrir');
    await expect(botao).toBeDisabled();
    await expect(botao).toHaveAttribute('title', 'Seu papel não permite esta ação.');
    expect(sim.chamadas).toEqual([]);
    await semViolacoes(page);
  });
});
