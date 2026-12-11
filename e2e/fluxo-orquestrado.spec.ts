import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000ec';
const AGORA = '2026-12-11T10:00:00Z';
const SEM: Esquemas['PermissoesDoFluxoDto'] = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: false, podeReexecutar: false };

const etapa = (nome: string, estado: string, extra: Partial<Esquemas['EtapaDto']> = {}): Esquemas['EtapaDto'] => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA, tentativas: 0, deploys: [], podeReexecutar: false, ...extra,
} as Esquemas['EtapaDto']);
const etapas = (...estados: string[]) => ['abertura', 'qa', 'hml', 'prd'].map((n, i) => etapa(n, estados[i] ?? 'nao-iniciado'));
const fluxo = (id: string, nome: string, es: Esquemas['EtapaDto'][], extra: Partial<Esquemas['FluxoDaEntregaDto']> = {}): Esquemas['FluxoDaEntregaDto'] => ({
  id, projeto: { id: 'p-' + id, nome }, tipoMudanca: 'feature', sha: '3f9c2ab', fatias: [{ codigo: 'E4c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false }], etapas: es,
  permissoes: SEM, estado: 'em-andamento', posicaoNaFila: null, ocupadoPor: null, superadoPor: null, ...extra,
});
const entrega = (estado: string, fluxos: Esquemas['FluxoDaEntregaDto'][]): Esquemas['EntregaDto'] => ({
  id: ID, aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: AGORA, estado, vezDe: null, fluxos,
});

const NA_FILA = (podeSubstituir: boolean, es = etapas('concluido', 'concluido')) =>
  entrega('em-andamento', [fluxo('f1', 'valuto-api', es, { estado: 'em-fila', posicaoNaFila: 2, ocupadoPor: 'valuto-api <b>(Entrega 41)</b>', permissoes: { ...SEM, podeSubstituir } })]);
const FALHOU = (podeReexecutar: boolean) =>
  entrega('bloqueada-ou-falha', [fluxo('f1', 'valuto-api', [
    etapa('abertura', 'concluido'), etapa('qa', 'concluido'),
    etapa('hml', 'falhou', { codigoFalha: 'pipeline.falhou', tentativas: 1, podeReexecutar, deploys: [{ destino: 'hml-cluster-a', estado: 'concluido' }, { destino: 'hml-cluster-<b>b</b>', estado: 'falhou' }] }),
    etapa('prd', 'nao-iniciado'),
  ], { permissoes: { ...SEM, podeReexecutar } })]);

async function comEntrega(page: Page, dados: () => Esquemas['EntregaDto'], flags: Record<string, boolean> = { E1b: true, E4c: true }) {
  await comSessao(page);
  await page.route('**/features.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(flags) }));
  await page.route(`**/api/v1/entregas/${ID}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados()) }));
}
const semViolacoes = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).withTags(WCAG).exclude('[data-sonner-toaster]').analyze()).violations).toEqual([]);
};

test.describe('[E4c] Tela do Fluxo orquestrado', () => {
  test('Em fila no HML: posição e quem ocupa (texto escapado), Substituir habilitado, axe', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => NA_FILA(true));
    await page.goto(`/entregas/${ID}`);
    const estado = page.getByTestId('estado-do-fluxo');
    await expect(estado).toContainText('Em fila no HML');
    await expect(estado).toContainText('posição 2');
    await expect(estado).toContainText('valuto-api <b>(Entrega 41)</b>');
    await expect(page.getByTestId('substituir')).toBeEnabled();
    await semViolacoes(page);
  });

  test('Em fila no HML sem permissão: Substituir desativado com o motivo no title, axe', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => NA_FILA(false));
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('substituir')).toBeDisabled();
    await expect(page.getByTestId('substituir')).toHaveAttribute('title', /.+/);
    await semViolacoes(page);
  });

  test('Em fila na produção: sem Substituir, axe', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => NA_FILA(true, etapas('concluido', 'concluido', 'concluido')));
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('estado-do-fluxo')).toContainText('Em fila');
    await expect(page.getByTestId('substituir')).toHaveCount(0);
    await semViolacoes(page);
  });

  test('Substituir ponta a ponta: gaveta com quem será Superado, motivo obrigatório, POST e recarga', { tag: '@E4c' }, async ({ page }) => {
    let atual = NA_FILA(true);
    await comEntrega(page, () => atual);
    const corpos: unknown[] = [];
    await page.route(`**/api/v1/entregas/${ID}/fluxos/f1/substituir`, (r) => {
      corpos.push(r.request().postDataJSON());
      atual = entrega('em-andamento', [fluxo('f1', 'valuto-api', etapas('concluido', 'concluido', 'executando'))]);
      return r.fulfill({ status: 204 });
    });
    await page.goto(`/entregas/${ID}`);
    await page.getByTestId('substituir').click();
    await expect(page.getByTestId('substituir-alvo')).toContainText('valuto-api <b>(Entrega 41)</b>');
    await expect(page.getByTestId('substituir-confirmar')).toBeDisabled();
    await semViolacoes(page);
    await page.getByTestId('substituir-motivo').fill('urgência da folha');
    await page.getByTestId('substituir-confirmar').click();
    await expect(page.getByTestId('substituir-motivo')).toHaveCount(0);
    await expect(page.getByTestId('estado-do-fluxo')).toHaveCount(0);
    expect(corpos).toEqual([{ motivo: 'urgência da folha' }]);
  });

  test('Substituir: 409 mostra a mensagem da API dentro da gaveta', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => NA_FILA(true));
    await page.route(`**/api/v1/entregas/${ID}/fluxos/f1/substituir`, (r) =>
      r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ errors: [{ code: 'fluxo.nao-esta-na-fila', message: 'O Fluxo não está mais na fila.', type: 'Conflict' }] }) }));
    await page.goto(`/entregas/${ID}`);
    await page.getByTestId('substituir').click();
    await page.getByTestId('substituir-motivo').fill('urgência da folha');
    await page.getByTestId('substituir-confirmar').click();
    await expect(page.getByTestId('substituir-erro')).toContainText('não está mais na fila');
    await semViolacoes(page);
  });

  test('Superado: "Superado por", Etapas canceladas e aviso de flag ligado no qa, axe', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => entrega('em-andamento', [
      fluxo('f1', 'valuto-api', etapas('concluido', 'concluido'), { estado: 'superado', superadoPor: 'valuto-frontend (Entrega 43)', fatias: [{ codigo: 'E4c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: true }] }),
      fluxo('f2', 'valuto-frontend', etapas('concluido', 'executando')),
    ]));
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('estado-do-fluxo').first()).toContainText('Superado por valuto-frontend (Entrega 43)');
    await expect(page.getByTestId('aviso-flag-no-qa')).toContainText('qa');
    await expect(page.locator('[data-etapa="hml"]').first()).toContainText('Cancelada');
    await expect(page.getByTestId('substituir')).toHaveCount(0);
    await semViolacoes(page);
  });

  test('Entrega Superada: estado e texto de Fatias prontas para Entrega, axe', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => entrega('superada', [
      fluxo('f1', 'valuto-api', etapas('concluido', 'concluido'), { estado: 'superado', superadoPor: 'valuto-api (Entrega 44)' }),
      fluxo('f2', 'valuto-frontend', etapas('concluido', 'concluido'), { estado: 'superado', superadoPor: 'valuto-api (Entrega 44)' }),
    ]));
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('estado-da-entrega')).toContainText('Superada');
    await expect(page.getByTestId('entrega-superada')).toContainText('Prontas para Entrega');
    await semViolacoes(page);
  });

  test('Etapa falhou: Deploys por Destino (escapados), Reexecutar com a opção de reconstruir, POST e recarga', { tag: '@E4c' }, async ({ page }) => {
    let atual = FALHOU(true);
    await comEntrega(page, () => atual);
    const corpos: unknown[] = [];
    await page.route(`**/api/v1/entregas/${ID}/fluxos/f1/etapas/hml/reexecutar`, (r) => {
      corpos.push(r.request().postDataJSON());
      atual = entrega('em-andamento', [fluxo('f1', 'valuto-api', etapas('concluido', 'concluido', 'executando'))]);
      return r.fulfill({ status: 204 });
    });
    await page.goto(`/entregas/${ID}`);
    await page.locator('[data-etapa="hml"]').first().click();
    await expect(page.getByTestId('deploy')).toHaveCount(2);
    await expect(page.getByTestId('deploys')).toContainText('hml-cluster-<b>b</b>');
    await expect(page.getByTestId('deploys')).toContainText(/falhou/i);
    await semViolacoes(page);
    await page.getByTestId('reexecutar').click();
    await expect(page.getByTestId('reexecutar-reconstruir')).toBeVisible();
    await semViolacoes(page);
    await page.getByTestId('reexecutar-reconstruir').check();
    await page.getByTestId('reexecutar-confirmar').click();
    await expect(page.getByTestId('reexecutar-gaveta')).toHaveCount(0);
    await expect(page.locator('[data-etapa="hml"]').first()).toContainText(/executando/i);
    expect(corpos).toEqual([{ reconstruir: true }]);
  });

  test('Etapa falhou sem permissão: Reexecutar desativado com o motivo no title, axe', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => FALHOU(false));
    await page.goto(`/entregas/${ID}`);
    await page.locator('[data-etapa="hml"]').first().click();
    await expect(page.getByTestId('deploy')).toHaveCount(2);
    await expect(page.getByTestId('reexecutar')).toBeDisabled();
    await expect(page.getByTestId('reexecutar')).toHaveAttribute('title', /.+/);
    await semViolacoes(page);
  });

  test('Flag E4c desligada: tela da E3, sem fila, Superado, Substituir nem Reexecutar', { tag: '@E4c' }, async ({ page }) => {
    await comEntrega(page, () => NA_FILA(true), { E1b: true, E4c: false });
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('estado-da-entrega')).toBeVisible();
    await expect(page.getByTestId('substituir')).toHaveCount(0);
    await expect(page.getByTestId('estado-do-fluxo')).toHaveCount(0);
  });
});
