import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { SEM_PAPEL, comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-000000000001';

const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });
const erro = (code: string, message: string, type = 'Validation') => ({ errors: [{ code, message, type }] });

const ambientes = (): Esquemas['AmbienteProjetoDto'][] =>
  ['qa', 'hml', 'producao'].map((ambiente) => ({ id: `p1-${ambiente}`, ambiente, habilitado: true, destinos: [] }));

/** API simulada do cadastro com a validação do grupo (A1b): `podeVer` e `podeCriar` vêm do papel de quem entra. */
async function comCadastro(page: Page, { podeVer, podeCriar }: { podeVer: boolean; podeCriar: boolean }) {
  const aplicacao: Esquemas['AplicacaoDetalheDto'] = {
    id: ID, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', ativa: true, papeis: [],
    politicas: [{ id: 'po1', ambiente: 'review', critica: null, alta: null, media: null, baixa: null, modo: 'avisa' }],
    projetos: [{ id: 'p1', nome: 'api', caminho: 'valuto/api', stack: 'dotnet', ativo: true, dependeDe: [], ambientes: ambientes() }],
  };
  const todas = { podeEditar: true, podeEditarCadastro: true, podeEditarPolitica: true, podeGerenciarPapeis: true, podeEditarTetoCusto: true };

  await page.route('**/api/v1/aplicacoes**', async (rota) => {
    const { pathname, searchParams } = new URL(rota.request().url());
    if (pathname === '/api/v1/aplicacoes/permissoes') return json(rota, 200, { podeCriar, podeVer });
    if (pathname === `/api/v1/aplicacoes/${ID}/permissoes`) return json(rota, 200, todas);
    if (pathname === '/api/v1/aplicacoes/gitlab/grupo') {
      const caminho = searchParams.get('caminho');
      if (caminho === 'valuto') return json(rota, 200, { caminho, nome: 'Valuto S.A.', jaVinculado: false });
      if (caminho === 'portal') return json(rota, 200, { caminho, nome: 'Portal', jaVinculado: true });
      if (caminho === 'fora') return json(rota, 503, erro('gitlab.indisponivel', 'GitLab indisponível.', 'Unavailable'));
      return json(rota, 404, erro('gitlab.grupo-nao-encontrado', 'Grupo não encontrado.', 'NotFound'));
    }
    if (pathname === `/api/v1/aplicacoes/${ID}`) return json(rota, 200, aplicacao);
    if (pathname === '/api/v1/aplicacoes')
      return json(rota, 200, [{ id: ID, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', quantidadeProjetos: 1, ativa: true }], {
        'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '20',
      });
    return rota.fallback();
  });

  await page.route('**/api/v1/projetos/**', (rota) => {
    const partes = new URL(rota.request().url()).pathname.split('/');
    if (partes[5] === 'ambientes' && partes[7] === 'destinos' && rota.request().method() === 'POST') {
      const corpo = rota.request().postDataJSON() as { configuracao?: Record<string, string> };
      const segredo = Object.values(corpo.configuracao ?? {}).some((v) => v.includes('senha'));
      if (segredo) return json(rota, 422, erro('destino.configuracao-com-segredo', 'A configuração do destino não pode ter segredo.'));
    }
    return rota.fallback();
  });
}

async function semViolacoes(page: Page) {
  // o axe mede o contraste errado no meio da animação do toast: espera as animações finitas terminarem
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  const resultado = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(resultado.violations).toEqual([]);
}

test.describe('endurecimento do cadastro (A1b)', () => {
  test('sem papel em nenhuma Aplicação o menu não mostra "Aplicações" e a rota cai em /sem-acesso', { tag: '@A1b' }, async ({ page }) => {
    await comSessao(page, SEM_PAPEL);
    await comCadastro(page, { podeVer: false, podeCriar: false });

    await page.goto('/');
    await expect(page.getByRole('navigation').getByRole('link', { name: 'Aplicações' })).toHaveCount(0);

    await page.goto('/aplicacoes');
    await expect(page).toHaveURL(/\/sem-acesso$/);
  });

  test('MOR digita um grupo inexistente e vê o erro ao sair do campo; os estados passam no axe', { tag: '@A1b' }, async ({ page }) => {
    await comSessao(page);
    await comCadastro(page, { podeVer: true, podeCriar: true });

    await page.goto('/aplicacoes');
    await page.getByRole('button', { name: 'Nova aplicação' }).click();
    const grupo = page.getByLabel('Grupo do GitLab', { exact: true });

    await grupo.fill('nao-existe');
    await page.getByLabel('Sigla').focus();
    await expect(page.getByText('Grupo não encontrado, ou o bot da Esteira não tem acesso a ele.')).toBeVisible();
    await expect(grupo).toHaveAttribute('aria-invalid', 'true');
    await semViolacoes(page);

    await grupo.fill('valuto');
    await page.getByLabel('Sigla').focus();
    await expect(page.getByText('Grupo encontrado: Valuto S.A. (valuto)')).toBeVisible();
    await semViolacoes(page);

    await grupo.fill('portal');
    await page.getByLabel('Sigla').focus();
    await expect(page.getByText(/já está vinculado a outra Aplicação/)).toBeVisible();
    await semViolacoes(page);

    await grupo.fill('fora');
    await page.getByLabel('Sigla').focus();
    await expect(page.getByText(/Não foi possível confirmar o grupo agora/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Criar aplicação' })).toBeEnabled();
    await semViolacoes(page);
  });

  test('Destino com segredo é recusado e a mensagem aparece junto do editor', { tag: '@A1b' }, async ({ page }) => {
    await comSessao(page);
    await comCadastro(page, { podeVer: true, podeCriar: true });

    await page.goto(`/aplicacoes/${ID}`);
    await page.getByRole('tab', { name: 'Ambientes e destinos' }).click();
    await page.getByRole('button', { name: 'Adicionar destino de valuto/api em hml' }).click();
    await page.getByRole('textbox', { name: 'Nome', exact: true }).fill('cluster-a');
    await page.getByLabel('Chave 1', { exact: true }).fill('URL');
    await page.getByLabel('Valor 1').fill('https://u:senha@host'); // betterleaks:allow
    await page.getByRole('button', { name: 'Salvar destino' }).click();

    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('segredo');
    await semViolacoes(page);
  });
});
