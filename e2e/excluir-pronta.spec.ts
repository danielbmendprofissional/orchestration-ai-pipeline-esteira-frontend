import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
type Fatia = Esquemas['FatiaDoPainelDto'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto', sigla: 'VLT' };
const API = '019a0000-0000-7000-8000-0000000000a1';
const ISSUE = { numero: 312, link: '/workspace/-/issues/312' };

const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });

const pronta = (codigo: string, titulo: string, flag: boolean, podeExcluir = true): Fatia => ({
  aplicacaoId: VALUTO.id, aplicacao: VALUTO.nome, sigla: VALUTO.sigla, codigo, titulo, estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag, dependeDe: [], entregaId: null, permissoes: { podeLiberar: false, podeExcluir },
});

/** API simulada do Painel: Excluir move a Pronta para Excluída em memória, como a recarga real. */
async function preparar(page: Page, fatias: Fatia[], issueNula = false) {
  const posts: string[] = [];
  await comSessao(page);
  await page.route('**/features.json', (r) => json(r, 200, { A1: true, P1: true, E1a: true, E7b: true, E8: true }));
  await page.route('**/config.json', (r) => json(r, 200, { ambiente: 'DEV', gitlabBase: 'https://gitlab.exemplo.local' }));
  await page.route('**/api/v1/fatias**', (rota) => {
    const aba = new URL(rota.request().url()).searchParams.get('aba') ?? 'todas';
    const itens = fatias.filter((f) => (aba === 'prontas' ? f.estado === 'pronta-para-entrega' : aba === 'todas'));
    const geradoEm = new Date().toISOString();
    const corpo: Esquemas['PainelListaDto'] = {
      itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [],
      aplicacoes: [{ ...VALUTO, geradoEm, desatualizado: false }], geradoEm, desatualizado: false,
    };
    return json(rota, 200, corpo, { 'X-Page': '1', 'X-Page-Size': '20' });
  });
  await page.route(`**/api/v1/aplicacoes/${VALUTO.id}/abertura`, (r) => json(r, 200, { aplicacaoId: VALUTO.id, projetos: [{ id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] }], fatias: [], permissoes: { podeAbrir: true }, avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] } }));
  await page.route(/\/api\/v1\/aplicacoes\/[^/]+\/fatias\/[^/]+\/(excluir|limpeza)$/, (rota) => {
    const partes = new URL(rota.request().url()).pathname.split('/');
    const [codigo, acao] = [decodeURIComponent(partes[6]), partes[7]];
    posts.push(`${codigo}/${acao}`);
    const f = fatias.find((x) => x.codigo === codigo)!;
    if (acao === 'excluir') {
      const semFlag = f.flag === false;
      const issueDeLimpeza = issueNula ? null : ISSUE;
      f.estado = 'excluida';
      f.exclusao = { excluidaPor: 'Rita Alves', motivo: rota.request().postDataJSON().motivo, idadeDias: 0, semFlag, issueDeLimpeza, podePedirLimpeza: issueDeLimpeza === null };
      f.permissoes = { podeLiberar: false, podeExcluir: false };
      return json(rota, 200, { codigoFatia: codigo, estado: 'excluida', semFlag, issueDeLimpeza });
    }
    f.exclusao = { ...f.exclusao!, issueDeLimpeza: ISSUE, podePedirLimpeza: false };
    return json(rota, 200, { codigoFatia: codigo, estado: 'excluida', semFlag: f.exclusao.semFlag, issueDeLimpeza: ISSUE });
  });
  return posts;
}

const semViolacoes = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};

/** A tabela é resumida: progresso, decisões e liberação ficam na gaveta da Fatia. */
async function abrirFatia(page: Page, codigo: string) {
  await page.getByLabel(`Abrir ${codigo}`, { exact: true }).click();
  await expect(page.getByTestId('gaveta')).toBeVisible();
}
const fecharFatia = async (page: Page) => {
  await page.getByTestId('gaveta-fechar').click();
  await expect(page.getByTestId('gaveta')).toHaveCount(0);
};

test.describe('[E8] Excluir Fatia Pronta para Entrega', () => {
  test('Aprovador de negócio exclui uma Fatia sem flag, vê o link da issue e a Excluída em Todas, com axe', { tag: '@E8' }, async ({ page }) => {
    const posts = await preparar(page, [pronta('V16', 'Módulo legado', false), pronta('V17', 'Sem permissão', true, false), pronta('V18', 'Com flag', true)]);
    await page.goto('/fatias');
    await page.getByRole('tab', { name: /Prontas para Entrega/ }).click();
    await expect(page.getByTestId('fatia-linha')).toHaveCount(3);
    await abrirFatia(page, 'V17');
    await expect(page.getByLabel('Excluir V17', { exact: true })).toHaveCount(0);
    await fecharFatia(page);
    await abrirFatia(page, 'V16');
    await expect(page.getByLabel('Excluir V16', { exact: true })).toBeVisible();
    await semViolacoes(page);

    await page.getByLabel('Excluir V16', { exact: true }).click();
    await expect(page.getByTestId('excluir-titulo')).toBeFocused();
    await expect(page.getByTestId('excluir-aviso-sem-flag')).toBeVisible();
    await expect(page.getByTestId('excluir-confirmar')).toBeDisabled();
    await semViolacoes(page);
    await page.getByTestId('excluir-motivo').fill('Escopo cancelado pela área de negócio');
    await page.getByTestId('excluir-confirmar').click();
    await expect(page.getByTestId('excluir-issue-link')).toHaveAttribute('href', 'https://gitlab.exemplo.local/workspace/-/issues/312');
    expect(posts).toEqual(['V16/excluir']);
    await semViolacoes(page);
    await page.getByTestId('excluir-concluir').click();

    await expect(page.getByTestId('fatia-linha')).toHaveCount(2);
    await page.getByRole('tab', { name: 'Todas' }).click();
    const linha = page.getByTestId('fatia-linha').filter({ hasText: 'V16' });
    await expect(linha).toContainText('Excluída');
    await abrirFatia(page, 'V16');
    await expect(page.getByTestId('exclusao-bloqueia')).toContainText('Bloqueia abrir Entrega do Projeto até a limpeza');
    await semViolacoes(page);
  });

  test('GitLab fora do ar: a Fatia fica Excluída sem issue e a gaveta oferece Pedir a limpeza de novo', { tag: '@E8' }, async ({ page }) => {
    const posts = await preparar(page, [pronta('V19', 'Com flag', true)], true);
    await page.goto('/fatias');
    await page.getByRole('tab', { name: /Prontas para Entrega/ }).click();
    await abrirFatia(page, 'V19');
    await page.getByLabel('Excluir V19', { exact: true }).click();
    await page.getByTestId('excluir-motivo').fill('Não vai mais a produção');
    await page.getByTestId('excluir-confirmar').click();
    await expect(page.getByTestId('excluir-sem-issue')).toBeVisible();
    await semViolacoes(page);
    await page.getByTestId('pedir-limpeza').click();
    await expect(page.getByTestId('excluir-issue-link')).toBeVisible();
    expect(posts).toEqual(['V19/excluir', 'V19/limpeza']);
  });

  test('Abertura com a limpeza pendente de uma Fatia excluída: avisa, linka a issue e bloqueia; axe', { tag: '@E8' }, async ({ page }) => {
    await preparar(page, []);
    await page.route(`**/api/v1/aplicacoes/${VALUTO.id}/abertura`, (r) =>
      json(r, 200, {
        aplicacaoId: VALUTO.id,
        projetos: [{ id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] }],
        fatias: [{ codigo: 'V6', titulo: 'Fatia V6', projetos: [API], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null }],
        permissoes: { podeAbrir: true },
        avisos: { vaoJunto: [], limpezasPendentes: [{ projetoId: API, itens: [{ codigo: 'V16-L', fatia: 'V16', bloqueia: true, issue: ISSUE }] }], dependenciaNaoPublicada: [] },
      } satisfies Esquemas['AberturaDto']),
    );
    await page.route(/\/api\/v1\/aplicacoes(\?.*)?$/, (r) =>
      json(r, 200, [{ id: VALUTO.id, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', quantidadeProjetos: 1, ativa: true }], { 'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100' }),
    );
    await page.goto(`/entregas/abrir?aplicacao=${VALUTO.id}&fatias=V6`);
    await page.getByTestId('conferencia-limpezas').locator('summary').click();
    await expect(page.getByTestId('conferencia-limpezas')).toContainText('bloqueia nova Entrega do Projeto');
    await expect(page.getByTestId('limpeza-issue-V16-L-valuto-api')).toHaveAttribute('href', 'https://gitlab.exemplo.local/workspace/-/issues/312');
    await page.getByTestId('nome').fill('Cartões');
    await expect(page.getByTestId('abrir')).toBeDisabled();
    await semViolacoes(page);
  });
});
