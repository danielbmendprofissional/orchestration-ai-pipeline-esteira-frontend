import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const APP = '019a0000-0000-7000-8000-000000000001';
const API = '019a0000-0000-7000-8000-0000000000a1';
const ENTREGA = '019a0000-0000-7000-8000-0000000003c0';
const AGORA = '2026-12-22T10:00:00Z';
const json = (corpo: unknown, status = 200, headers: Record<string, string> = {}) => ({ status, contentType: 'application/json', headers, body: JSON.stringify(corpo) });
const semViolacoes = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(WCAG).exclude('[data-sonner-toaster]').analyze()).violations).toEqual([]);
};

const abertura: Esquemas['AberturaDto'] = {
  aplicacaoId: APP,
  projetos: [{ id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] }],
  fatias: [], permissoes: { podeAbrir: true }, avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
};
const pedido = (over: Partial<Esquemas['HotfixNaListaDto']> = {}): Esquemas['HotfixNaListaDto'] => ({
  aplicacao: { id: APP, nome: 'Valuto' }, issue: 151, motivo: 'Erro 500 no extrato', linkIssue: 'https://gitlab.exemplo.local/i/151', projeto: { id: API, nome: 'valuto-api' }, executor: 'agente',
  pedidoPor: { nome: 'Ana' }, pedidoEm: AGORA, estado: 'pronto-para-entrega', entregaId: null, decisaoEmAndamento: null,
  mr: { repositorio: 'valuto-api', iid: 71, titulo: 't', estado: 'merged', branch: 'hotfix/151', link: 'https://gitlab.exemplo.local/mr/71', statusPipeline: 'success' },
  permissoes: { podeAprovar: false, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: true, autoaprovacao: false }, ...over,
});
const etapa = (nome: string, estado: string): Esquemas['EtapaDto'] => ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA });
const entregaDeHotfix: Esquemas['EntregaDto'] = {
  id: ENTREGA, aplicacao: { id: APP, nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: AGORA, estado: 'em-andamento', vezDe: null, tipo: 'hotfix',
  fluxos: [{ id: 'f1', projeto: { id: API, nome: 'valuto-api' }, tipoMudanca: 'patch', sha: '3f9c2ab', fatias: [], etapas: [etapa('abertura', 'concluido'), etapa('qa', 'executando'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')] }],
};

async function preparar(page: Page, flags: Record<string, boolean> = { E1a: true, E1b: true, E1c: true, E3c: true }) {
  await comSessao(page);
  await page.addInitScript(() => { (window as unknown as { EventSource: unknown }).EventSource = class { addEventListener() {} close() {} }; });
  await page.route('**/features.json', (r) => r.fulfill(json(flags)));
  await page.route(/\/api\/v1\/aplicacoes(\?.*)?$/, (r) =>
    r.fulfill(json([{ id: APP, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', quantidadeProjetos: 1, ativa: true }], 200, { 'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100' })),
  );
  await page.route(`**/api/v1/aplicacoes/${APP}/abertura`, (r) => r.fulfill(json(abertura)));
  await page.route('**/api/v1/hotfixes', (r) => r.fulfill(json({ itens: [pedido(), pedido({ issue: 150, motivo: 'Já aberta', entregaId: ENTREGA })], avisos: [] })));
  await page.route(`**/api/v1/entregas/${ENTREGA}`, (r) => r.fulfill(json(entregaDeHotfix)));
}

test.describe('[E3c] Abertura e detalhe da Entrega de hotfix', () => {
  test('escolhe Hotfix, vê o patch previsto, abre pelo POST e cai na Entrega, axe', { tag: '@E3c' }, async ({ page }) => {
    await preparar(page);
    let postado = false;
    await page.route(`**/api/v1/aplicacoes/${APP}/hotfixes/151/entrega`, (r) => { postado = true; return r.fulfill(json({ id: ENTREGA }, 201, { Location: `/api/v1/entregas/${ENTREGA}` })); });
    await page.goto(`/entregas/abrir?hotfix=151&aplicacao=${APP}`);
    await expect(page.getByTestId('tipo-hotfix')).toBeChecked();
    await expect(page.getByTestId('hotfix-opcao')).toHaveCount(1);
    await expect(page.getByTestId('hotfix-versao-151')).toContainText('patch → v3.7.1');
    await semViolacoes(page);
    await page.getByTestId('abrir').click();
    await expect(page).toHaveURL(new RegExp(`/entregas/${ENTREGA}$`));
    expect(postado).toBe(true);
    await expect(page.getByTestId('marca-hotfix')).toBeVisible();
    await expect(page.getByTestId('sem-fatias')).toContainText('sem Fatias');
    await expect(page.getByTestId('correcao')).toContainText('Já aberta');
    await expect(page.getByTestId('correcao-mr')).toContainText('!71');
    await expect(page.getByTestId('liberacao-secao')).toHaveCount(0);
    await semViolacoes(page);
  });

  test('flag E3c desligada: o radio Hotfix fica desabilitado', { tag: '@E3c' }, async ({ page }) => {
    await preparar(page, { E1a: true, E1b: true });
    await page.goto(`/entregas/abrir?aplicacao=${APP}`);
    await expect(page.getByTestId('tipo-hotfix')).toBeDisabled();
    await semViolacoes(page);
  });
});
