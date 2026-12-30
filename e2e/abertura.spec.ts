import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const APP = '019a0000-0000-7000-8000-000000000001';
const API = '019a0000-0000-7000-8000-0000000000a1';
const FRONT = '019a0000-0000-7000-8000-0000000000a2';
const ENTREGA = '019a0000-0000-7000-8000-0000000000e1';

const fatia = (codigo: string, extra: Partial<Esquemas['FatiaDaAberturaDto']> = {}): Esquemas['FatiaDaAberturaDto'] =>
  ({ codigo, titulo: `Fatia ${codigo}`, projetos: [FRONT], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null, ...extra });
const abertura = (avisos: Partial<Esquemas['AvisosDaAberturaDto']> = {}, podeAbrir = true): Esquemas['AberturaDto'] => ({
  aplicacaoId: APP,
  projetos: [
    { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] },
    { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
  ],
  fatias: [fatia('V6'), fatia('V7', { projetos: [API, FRONT] }), fatia('V8', { projetos: [API], flag: false, risco: 'alto' }), fatia('V15', { projetos: [API] })],
  permissoes: { podeAbrir },
  avisos: {
    vaoJunto: [{ fatia: 'V7', projetoId: API, arrasta: [{ codigo: 'V15', titulo: 'Filtros <b>salvos</b>', flag: true }] }],
    limpezasPendentes: [{ projetoId: FRONT, itens: [{ codigo: 'V14-L', fatia: 'V14', bloqueia: false }] }],
    dependenciaNaoPublicada: [],
    ...avisos,
  },
});
const json = (corpo: unknown, status = 200, headers: Record<string, string> = {}) => ({ status, contentType: 'application/json', headers, body: JSON.stringify(corpo) });

async function preparar(page: Page, a: Esquemas['AberturaDto'], flags: Record<string, boolean> = { E1a: true, E1b: true }) {
  await comSessao(page);
  await page.route('**/features.json', (r) => r.fulfill(json(flags)));
  await page.route(/\/api\/v1\/aplicacoes(\?.*)?$/, (r) =>
    r.fulfill(json([{ id: APP, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', quantidadeProjetos: 2, ativa: true }], 200, { 'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100' })),
  );
  await page.route(`**/api/v1/aplicacoes/${APP}/abertura`, (r) => r.fulfill(json(a)));
  await page.route(`**/api/v1/entregas/${ENTREGA}`, (r) => r.fulfill(json({ errors: [{ code: 'entrega.nao-encontrada', message: 'Não encontrada.', type: 'NotFound' }] }, 404)));
}
const semViolacoes = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};
const nome = (page: Page) => page.getByTestId('nome');

test.describe('[E1a] Abertura por seleção', () => {
  test('carrega com as Fatias: nome, cadeado nas sem flag, Fluxos API → front, versão prevista, axe', { tag: '@E1a' }, async ({ page }) => {
    await preparar(page, abertura());
    await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V6,V7`);
    await expect(page.getByRole('heading', { name: 'Abrir Entrega' })).toBeVisible();
    await expect(page.getByTestId('travada-V8')).toBeVisible();
    await expect(page.getByTestId('remover-V8')).toHaveCount(0);
    await expect(page.getByTestId('remover-V6')).toBeVisible();
    await expect(page.getByTestId('versao-prevista-valuto-api')).toContainText('minor → v3.8.0');
    await expect(page.getByTestId('ordem')).toContainText('valuto-api');
    await expect(page.getByTestId('tipo-hotfix')).toBeDisabled();
    await expect(page.getByTestId('abrir')).toBeDisabled();
    await expect(page.getByTestId('abrir')).toHaveAttribute('title', 'Falta: dê um nome à Entrega');
    await page.getByTestId('major-valuto-api').check();
    await expect(page.getByTestId('versao-prevista-valuto-api')).toContainText('major → v4.0.0');
    await semViolacoes(page);
  });

  test('Conferência aberta: vão junto e limpezas só avisam, sem bloco de MRs sem Fatia; axe', { tag: '@E1a' }, async ({ page }) => {
    await preparar(page, abertura());
    await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V7`);
    await page.getByTestId('conferencia-vao-junto').locator('summary').click();
    await page.getByTestId('conferencia-limpezas').locator('summary').click();
    await expect(page.getByTestId('conferencia-vao-junto')).toContainText('Filtros <b>salvos</b>');
    await expect(page.getByTestId('conferencia-limpezas')).toContainText('V14-L');
    await expect(page.getByText('MRs mergeadas sem Fatia')).toHaveCount(0);
    await nome(page).fill('Cartões');
    await expect(page.getByTestId('abrir')).toBeEnabled();
    await semViolacoes(page);
  });

  test('limpeza que bloqueia: faixa e botão desativado com o motivo; axe', { tag: '@E1a' }, async ({ page }) => {
    await preparar(page, abertura({ limpezasPendentes: [{ projetoId: API, itens: [{ codigo: 'V16-L', fatia: 'V16', bloqueia: true }] }] }));
    await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V7`);
    await nome(page).fill('Cartões');
    await expect(page.getByTestId('faixa-bloqueio')).toContainText('V16-L');
    await expect(page.getByTestId('abrir')).toBeDisabled();
    await expect(page.getByTestId('abrir')).toHaveAttribute('title', 'Falta: limpeza pendente em valuto-api (V16-L)');
    await semViolacoes(page);
  });

  test('abre: manda só códigos por Fluxo e navega para /entregas/<id> do Location', { tag: '@E1a' }, async ({ page }) => {
    await preparar(page, abertura());
    const corpos: unknown[] = [];
    await page.route(`**/api/v1/aplicacoes/${APP}/entregas`, (r) => {
      corpos.push(r.request().postDataJSON());
      return r.fulfill({ status: 201, headers: { Location: `/api/v1/entregas/${ENTREGA}` } });
    });
    await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V6,V7`);
    await nome(page).fill('Cartões e exportação');
    await page.getByTestId('abrir').click();
    await page.waitForURL(`**/entregas/${ENTREGA}`);
    expect(corpos).toEqual([{
      nome: 'Cartões e exportação',
      fluxos: [
        { projetoId: API, tipoMudanca: 'minor', fatias: ['V7', 'V8'] },
        { projetoId: FRONT, tipoMudanca: 'minor', fatias: ['V6', 'V7'] },
      ],
    }]);
  });

  test('main vermelha: mensagem da API, formulário intacto, botão travado; axe', { tag: '@E1a' }, async ({ page }) => {
    await preparar(page, abertura());
    await page.route(`**/api/v1/aplicacoes/${APP}/entregas`, (r) =>
      r.fulfill(json({ errors: [{ code: 'entrega.main-vermelha', message: 'A pipeline da main de valuto-api está vermelha.', type: 'Failure' }] }, 422)),
    );
    await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V6,V7`);
    await nome(page).fill('Cartões');
    await page.getByTestId('major-valuto-api').check();
    await page.getByTestId('abrir').click();
    await expect(page.getByTestId('erro-dominio')).toContainText('A pipeline da main de valuto-api está vermelha.');
    await expect(nome(page)).toHaveValue('Cartões');
    await expect(page.getByTestId('versao-prevista-valuto-api')).toContainText('major → v4.0.0');
    await expect(page.getByTestId('abrir')).toHaveAttribute('title', 'Falta: main vermelha');
    expect(new URL(page.url()).pathname).toBe('/entregas/abrir');
    await semViolacoes(page);
  });

  test('Fluxo parado: mensagem da API e formulário intacto', { tag: '@E1a' }, async ({ page }) => {
    await preparar(page, abertura());
    await page.route(`**/api/v1/aplicacoes/${APP}/entregas`, (r) =>
      r.fulfill(json({ errors: [{ code: 'entrega.projeto-com-fluxo-parado', message: 'O Projeto valuto-api tem um Fluxo parado.', type: 'Conflict' }] }, 409)),
    );
    await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V6`);
    await nome(page).fill('Cartões');
    await page.getByTestId('abrir').click();
    await expect(page.getByTestId('erro-dominio')).toContainText('O Projeto valuto-api tem um Fluxo parado.');
    await expect(nome(page)).toHaveValue('Cartões');
  });

  test('Features:E1a desligada: a rota nem casa', { tag: '@E1a' }, async ({ page }) => {
    await preparar(page, abertura(), { E1a: false, E1b: false });
    await page.goto(`/entregas/abrir?aplicacao=${APP}`);
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
  });
});

test('main fora do verde: a Abertura avisa antes, com o link da pipeline; axe', { tag: '@E1a' }, async ({ page }) => {
  await preparar(page, abertura());
  await page.route(`**/api/v1/aplicacoes/${APP}/main`, (r) =>
    r.fulfill(json([
      { projetoId: API, nome: 'valuto-api', repositorio: 'api', estado: 'rodando', link: 'https://gitlab.test/valuto/api/-/pipelines/7' },
      { projetoId: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', estado: 'verde', link: null },
    ])),
  );
  await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V7`);

  await expect(page.getByTestId('main-do-projeto')).toHaveText(/valuto-api: a pipeline da main está rodando/);
  await expect(page.getByRole('link', { name: /Ver pipeline/ })).toHaveAttribute('href', 'https://gitlab.test/valuto/api/-/pipelines/7');
  await semViolacoes(page);
});
