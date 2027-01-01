import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000f2';
const AGORA = '2026-12-18T10:00:00Z';
const PERM_BASE = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: false, podeReexecutar: false };
const COM_PERM: Esquemas['PermissoesDoFluxoDto'] = { ...PERM_BASE, podeLiberar: true, podeReexecutarLiberacao: true, podeDesligar: true, podeReaplicar: true };
const SEM_PERM: Esquemas['PermissoesDoFluxoDto'] = { ...PERM_BASE, podeLiberar: false, podeReexecutarLiberacao: false, podeDesligar: false, podeReaplicar: false };

type Lib = Esquemas['LiberacaoDaFatiaDto'];
const lib = (estado: string, decididaPor: string | null = null, semFlag = false): Lib => ({ estado, semFlag, decididaPor, autoaprovacao: false });
const etapa = (nome: string, estado: string): Esquemas['EtapaDto'] =>
  ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA, tentativas: 0, deploys: [], podeReexecutar: false }) as Esquemas['EtapaDto'];
const EM_PRD = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')];
const fatia = (codigo: string, comFlag: boolean, liberacao: Lib): Esquemas['FatiaDaEntregaDto'] => ({ codigo, comFlag, flagLigadoNoQaAteOProximoDeploy: false, liberacao });
const entrega = (estado: string, fatias: Esquemas['FatiaDaEntregaDto'][], permissoes = COM_PERM, flagsDeProducao: Esquemas['FlagDeProducaoDto'][] = []): Esquemas['EntregaDto'] => ({
  id: ID, aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: AGORA, estado, vezDe: estado === 'concluida' ? null : 'aprovador-de-negocio',
  fluxos: [{
    id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: '3f9c2ab', fatias, etapas: EM_PRD, permissoes, flagsDeProducao,
    estado: 'em-andamento', posicaoNaFila: null, ocupadoPor: null, superadoPor: null,
  }],
});
const AGUARDANDO = (permissoes = COM_PERM) => entrega('publicada-aguardando-liberacao', [
  fatia('E7c', true, lib('aguardando')), fatia('E7d', true, lib('aguardando')), fatia('E7a', false, lib('liberada', null, true)),
], permissoes);

const json = (rota: Route, status: number, corpo?: unknown) =>
  rota.fulfill({ status, contentType: 'application/json', body: corpo === undefined ? '' : JSON.stringify(corpo) });

/** API simulada: guarda o corpo de cada POST e troca a Entrega servida depois dele (como a recarga real). */
async function comEntrega(page: Page, inicial: Esquemas['EntregaDto'], depois?: Esquemas['EntregaDto'], flags: Record<string, boolean> = { E1b: true, E7c: true }) {
  const posts: { url: string; corpo: unknown }[] = [];
  let atual = inicial;
  await comSessao(page);
  await page.route('**/features.json', (r) => json(r, 200, flags));
  await page.route(`**/api/v1/entregas/${ID}`, (r) => json(r, 200, atual));
  await page.route(/\/api\/v1\/(entregas|aplicacoes)\/.+\/(liberacao|liberacao\/reexecutar|flag\/desligar|flag\/reaplicar)$/, (r) => {
    posts.push({ url: new URL(r.request().url()).pathname, corpo: r.request().postDataJSON() });
    if (depois) atual = depois;
    return json(r, 202, { entregaId: ID, estado: 'liberando', fatias: [] });
  });
  return posts;
}
const semViolacoes = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};
const abrir = async (page: Page) => {
  await page.goto(`/entregas/${ID}`);
  await page.getByTestId('liberacao-do-mapa').click();
  await expect(page.getByTestId('liberacao-secao')).toBeVisible();
};

test.describe('[E7c] Tela da Liberação', () => {
  test('aguardando Liberação: cabeçalho, Fatias com caixa, sem flag travada, Excluir desativado, axe', { tag: '@E7c' }, async ({ page }) => {
    await comEntrega(page, AGUARDANDO());
    await abrir(page);
    await expect(page.getByTestId('estado-da-entrega')).toContainText('Aguardando Liberação');
    await expect(page.getByTestId('vez-de')).toContainText('Aprovador de negócio');
    await expect(page.getByLabel('Liberar E7c')).toBeEnabled();
    await expect(page.getByTestId('fatia-sem-flag')).toBeVisible();
    await expect(page.getByTestId('excluir-liberacao')).toBeDisabled();
    await semViolacoes(page);
  });

  test('flag E7c desligada: tela da E5, sem seção Liberação', { tag: '@E7c' }, async ({ page }) => {
    await comEntrega(page, AGUARDANDO(), undefined, { E1b: true, E7c: false });
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('cabecalho')).toBeVisible();
    await expect(page.getByTestId('liberacao-secao')).toHaveCount(0);
  });

  test('sem permissão: Liberar desativado com o motivo no title, axe', { tag: '@E7c' }, async ({ page }) => {
    await comEntrega(page, AGUARDANDO(SEM_PERM));
    await abrir(page);
    const botao = page.getByTestId('liberar-selecionadas');
    await expect(botao).toBeDisabled();
    await expect(botao).toHaveAttribute('title', /Aprovador de negócio/);
    await semViolacoes(page);
  });

  test('Liberar ponta a ponta: marca, confirma na gaveta, envia a lista e mostra Liberando, axe', { tag: '@E7c' }, async ({ page }) => {
    const depois = entrega('publicada-aguardando-liberacao', [fatia('E7c', true, lib('liberando', 'Ana')), fatia('E7d', true, lib('aguardando')), fatia('E7a', false, lib('liberada', null, true))]);
    const posts = await comEntrega(page, AGUARDANDO(), depois);
    await abrir(page);
    await page.getByLabel('Liberar E7c').check();
    await page.getByTestId('liberar-selecionadas').click();
    await expect(page.getByTestId('liberar')).toBeVisible();
    await expect(page.getByTestId('liberar-item')).toHaveCount(1);
    await semViolacoes(page);
    await page.getByTestId('liberar-confirmar').click();
    await expect(page.getByTestId('liberar')).toHaveCount(0);
    await expect(page.getByTestId('estado-liberacao').filter({ hasText: 'Liberando' })).toHaveCount(1);
    expect(posts).toEqual([{ url: `/api/v1/entregas/${ID}/liberacao`, corpo: { fatias: ['E7c'] } }]);
  });

  test('Liberar com lista vazia: "Concluir sem liberar nada" envia fatias vazio', { tag: '@E7c' }, async ({ page }) => {
    const posts = await comEntrega(page, AGUARDANDO(), entrega('concluida', [fatia('E7c', true, lib('aguardando')), fatia('E7d', true, lib('aguardando'))]));
    await abrir(page);
    await page.getByTestId('liberar-selecionadas').click();
    await expect(page.getByTestId('liberar-vazia')).toBeVisible();
    await page.getByTestId('liberar-confirmar').click();
    await expect(page.getByTestId('estado-da-entrega')).toContainText('Concluída');
    expect(posts[0].corpo).toEqual({ fatias: [] });
  });

  test('liberada com flag divergente: Reaplicar e Desligar com motivo, axe', { tag: '@E7c' }, async ({ page }) => {
    const inicial = entrega('concluida', [fatia('E7c', true, lib('liberada', 'Ana'))], COM_PERM, [{ fatia: 'E7c', ligado: false, estado: 'aplicado', divergente: true }]);
    const posts = await comEntrega(page, inicial);
    await abrir(page);
    await expect(page.getByTestId('aviso-divergencia')).toBeVisible();
    await semViolacoes(page);
    await page.getByTestId('reaplicar-fatia').click();
    await page.getByTestId('confirmar-acao-ok').click();
    await expect.poll(() => posts.length).toBe(1);
    await page.getByTestId('desligar-fatia').click();
    await expect(page.getByTestId('desligar-dialogo')).toBeVisible();
    await expect(page.getByTestId('desligar-confirmar')).toBeDisabled();
    await page.getByTestId('desligar-motivo').fill('regressão em produção');
    await semViolacoes(page);
    await page.getByTestId('desligar-confirmar').click();
    await expect(page.getByTestId('desligar-dialogo')).toHaveCount(0);
    expect(posts).toEqual([
      { url: '/api/v1/aplicacoes/a1/fatias/E7c/flag/reaplicar', corpo: null },
      { url: '/api/v1/aplicacoes/a1/fatias/E7c/flag/desligar', corpo: { motivo: 'regressão em produção' } },
    ]);
  });

  test('falha-ao-liberar: Reexecutar chama a rota da Fatia, axe', { tag: '@E7c' }, async ({ page }) => {
    const posts = await comEntrega(page, entrega('publicada-aguardando-liberacao', [fatia('E7c', true, lib('falha-ao-liberar', 'Ana'))]));
    await abrir(page);
    await expect(page.getByTestId('estado-liberacao')).toContainText(/Falha/i);
    await semViolacoes(page);
    await page.getByTestId('reexecutar-fatia').click();
    await page.getByTestId('confirmar-acao-ok').click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0].url).toBe(`/api/v1/entregas/${ID}/fatias/E7c/liberacao/reexecutar`);
  });

  test('texto de pessoa e de Fatia entra escapado, axe', { tag: '@E7c' }, async ({ page }) => {
    await comEntrega(page, entrega('concluida', [fatia('E7<i>c</i>', true, lib('liberada', '<img src=x onerror=alert(1)>'))]));
    await abrir(page);
    await expect(page.getByTestId('liberacao-decidida')).toContainText('<img src=x onerror=alert(1)>');
    await expect(page.getByTestId('liberacao-secao').locator('img, i')).toHaveCount(0);
    await semViolacoes(page);
  });
});
