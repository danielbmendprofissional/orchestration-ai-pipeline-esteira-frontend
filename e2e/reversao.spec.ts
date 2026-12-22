import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000e1';
const AGORA = '2026-12-18T10:00:00Z';

const etapa = (nome: string, estado: string): Esquemas['EtapaDto'] => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA,
  decididaPor: null, decididaEm: null, motivoDaDecisao: null, autoaprovacao: false, confirmadaEm: null, tentativas: 0, deploys: [], podeReexecutar: false,
});
const permissoes = (extra: Partial<Esquemas['PermissoesDoFluxoDto']>): Esquemas['PermissoesDoFluxoDto'] => ({
  podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: false, podeReexecutar: false, ...extra,
});
const fluxo = (id: string, nome: string, etapas: Esquemas['EtapaDto'][], perm: Esquemas['PermissoesDoFluxoDto'], extra: Partial<Esquemas['FluxoDaEntregaDto']> = {}): Esquemas['FluxoDaEntregaDto'] => ({
  id, projeto: { id: 'p-' + id, nome }, tipoMudanca: 'feature', sha: '3f9c2ab', fatias: [{ codigo: 'E6', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false }], etapas,
  permissoes: perm, estado: 'em-andamento', posicaoNaFila: null, ocupadoPor: null, superadoPor: null, ...extra,
});
const entrega = (estado: string, fluxos: Esquemas['FluxoDaEntregaDto'][]): Esquemas['EntregaDto'] => ({
  id: ID, aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: AGORA, estado, vezDe: null, fluxos,
});

const ANTES = ['concluido', 'concluido', 'aguardando-aprovacao', 'nao-iniciado'];
const PRODUCAO = ['concluido', 'concluido', 'concluido', 'concluido'];
const etapas = (estados: string[]) => ['abertura', 'qa', 'hml', 'prd'].map((n, i) => etapa(n, estados[i]));

/** Sem alvo a leitura diz que não há para onde voltar e a confirmação fica bloqueada (entrega/11, critério 7). */
const ALVO = { alvoDoRollback: { sha: '9d1e4c7a22b1', versao: null } };

const semViolacoes = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  const axe = new AxeBuilder({ page }).withTags(WCAG);
  expect((await axe.analyze()).violations).toEqual([]);
};

/** API simulada da Entrega: o corpo é o `dados()` atual e cada POST de E6 passa por `aoPostar`. */
async function comEntrega(page: Page, flags: Record<string, boolean>, dados: () => Esquemas['EntregaDto'], aoPostar: (caminho: string, corpo: unknown) => { status: number; json?: unknown } = () => ({ status: 202 })) {
  const posts: { caminho: string; corpo: unknown }[] = [];
  await comSessao(page);
  await page.route('**/features.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(flags) }));
  await page.route(`**/api/v1/entregas/${ID}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados()) }));
  await page.route(`**/api/v1/entregas/${ID}/**`, (r) => {
    const req = r.request();
    const caminho = new URL(req.url()).pathname.replace(`/api/v1/entregas/${ID}`, '');
    const corpo = req.postDataJSON() as unknown;
    posts.push({ caminho, corpo });
    const { status, json } = aoPostar(caminho, corpo);
    return r.fulfill({ status, contentType: 'application/json', body: json === undefined ? '' : JSON.stringify(json) });
  });
  return posts;
}

test.describe('@E6 Cancelamento e Rollback na tela da Entrega', () => {
  test('flag desligada esconde tudo', { tag: '@E6' }, async ({ page }) => {
    await comEntrega(page, { E1b: true }, () => entrega('em-andamento', [fluxo('f1', 'valuto-api', etapas(PRODUCAO), permissoes({ podeCancelar: true, podeReverter: true, podeVoltarEntrega: true }))]));
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('estado-da-entrega')).toBeVisible();
    for (const id of ['cancelar-entrega', 'voltar-entrega', 'cancelar-fluxo', 'rollback-fluxo']) await expect(page.getByTestId(id)).toHaveCount(0);
  });

  test('Cancelar o Fluxo: erro de domínio fica na gaveta, depois dá certo e o estado muda (axe)', { tag: '@E6' }, async ({ page }) => {
    let cancelado = false;
    const dados = () => entrega('aguardando-aprovacao', [
      fluxo('f1', 'valuto-api', etapas(ANTES), permissoes({ podeCancelar: true, podeDesvincular: true }), cancelado ? { cancelamento: { destino: 'absorver', motivo: 'a prioridade mudou', por: 'Dev Esteira', em: AGORA } } : {}),
      fluxo('f2', 'valuto-frontend', etapas(ANTES), permissoes({ podeCancelar: true }), cancelado ? { cancelamento: { destino: 'absorver', motivo: 'a prioridade mudou', por: 'Dev Esteira', em: AGORA } } : {}),
    ]);
    let tentativas = 0;
    const posts = await comEntrega(page, { E1b: true, E6: true }, dados, () => {
      if (tentativas++ === 0) return { status: 409, json: { errors: [{ code: 'cancelamento.fluxo-invalido', message: 'A prd está em execução: espere terminar ou falhar.', type: 'Conflict' }] } };
      cancelado = true;
      return { status: 202 };
    });
    await page.goto(`/entregas/${ID}`);

    await page.locator('[data-testid="fluxo-f1"] [data-testid="cancelar-fluxo"]').click();
    await expect(page.getByTestId('cancelar-gaveta')).toBeVisible();
    await page.getByTestId('cancelar-destino-absorver').check();
    await page.getByTestId('cancelar-escopo-entrega').check();
    await page.getByTestId('cancelar-motivo').fill('a prioridade mudou');
    await semViolacoes(page);

    await page.getByTestId('cancelar-confirmar').click();
    await expect(page.getByTestId('cancelar-erro')).toContainText('A prd está em execução');
    await expect(page.getByTestId('cancelar-gaveta')).toBeVisible();
    await expect(page.getByTestId('estado-da-entrega')).not.toContainText('Cancelada');

    await page.getByTestId('cancelar-confirmar').click();
    await expect(page.getByTestId('cancelar-gaveta')).toHaveCount(0);
    expect(posts.at(-1)).toEqual({ caminho: '/fluxos/f1/cancelar', corpo: { destino: 'absorver', motivo: 'a prioridade mudou', escopo: 'entrega-inteira' } });
    await expect(page.getByTestId('estado-da-entrega')).toContainText('Cancelada');
    await expect(page.getByTestId('fluxo-cancelado').first()).toContainText('Cancelado, código absorvido');
    await semViolacoes(page);
  });

  test('botões sem permissão ficam desativados com o motivo no title', { tag: '@E6' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E6: true }, () => entrega('em-andamento', [
      fluxo('f1', 'valuto-api', etapas(PRODUCAO), permissoes({ motivoDeNaoPoder: { cancelar: 'acesso.papel-insuficiente', cancelarEntrega: 'acesso.papel-insuficiente', reverter: 'acesso.papel-insuficiente', voltarEntrega: 'acesso.papel-insuficiente' } })),
    ]));
    await page.goto(`/entregas/${ID}`);
    for (const id of ['cancelar-entrega', 'voltar-entrega', 'cancelar-fluxo', 'rollback-fluxo']) {
      await expect(page.getByTestId(id)).toBeDisabled();
      await expect(page.getByTestId(id)).toHaveAttribute('title', /Publicador/);
    }
    await semViolacoes(page);
  });

  test('Rollback em dois passos e a Entrega passa a Em rollback (axe)', { tag: '@E6' }, async ({ page }) => {
    let pedido = false;
    const dados = () => entrega(pedido ? 'em-rollback' : 'em-andamento', [
      fluxo('f1', 'valuto-api', etapas(PRODUCAO), permissoes({ podeReverter: true }), pedido
        ? { estado: 'em-rollback', rollback: { estado: 'executando', shaAlvo: '9d1e4c7a22b1', motivo: 'quebrou o extrato em produção', por: 'Dev Esteira', contractIgnorado: false } }
        : ALVO),
    ]);
    const posts = await comEntrega(page, { E1b: true, E6: true }, dados, () => {
      pedido = true;
      return { status: 202 };
    });
    await page.goto(`/entregas/${ID}`);

    await page.getByTestId('rollback-fluxo').click();
    await page.getByTestId('rollback-motivo').fill('quebrou o extrato em produção');
    await semViolacoes(page);
    await page.getByTestId('rollback-continuar').click();
    await expect(page.getByTestId('rollback-passo-confirmacao')).toBeVisible();
    expect(posts).toEqual([]);
    await semViolacoes(page);

    await page.getByTestId('rollback-confirmar').click();
    await expect(page.getByTestId('rollback-gaveta')).toHaveCount(0);
    expect(posts).toEqual([{ caminho: '/fluxos/f1/rollback', corpo: { motivo: 'quebrou o extrato em produção' } }]);
    await expect(page.getByTestId('estado-da-entrega')).toContainText('Em rollback');
    await expect(page.getByTestId('fluxo-rollback')).toContainText('9d1e4c7');
    await semViolacoes(page);
  });

  test('Voltar a Entrega: Fatia com contract bloqueia e o MOR segue mesmo assim com motivo próprio', { tag: '@E6' }, async ({ page }) => {
    const dados = () => entrega('em-andamento', [
      fluxo('f1', 'valuto-frontend', etapas(PRODUCAO), permissoes({ podeVoltarEntrega: true, podeReverter: true }), ALVO),
      fluxo('f2', 'valuto-api', etapas(PRODUCAO), permissoes({ podeVoltarEntrega: true, podeReverter: true }), { ...ALVO, fatias: [{ codigo: 'E7', comFlag: false, flagLigadoNoQaAteOProximoDeploy: false, comContract: true }] }),
    ]);
    const posts = await comEntrega(page, { E1b: true, E6: true }, dados);
    await page.goto(`/entregas/${ID}`);
    await expect(page.locator('[data-testid="fatia-contract"]')).toContainText('E7');

    await page.getByTestId('voltar-entrega').click();
    await expect(page.getByTestId('rollback-aviso-contract')).toContainText('E7');
    await page.getByTestId('rollback-motivo').fill('produção quebrou depois da versão');
    await expect(page.getByTestId('rollback-continuar')).toBeDisabled();
    await page.getByTestId('rollback-ignorar-contract').check();
    await page.getByTestId('rollback-motivo-contract').fill('o MOR assume o risco');
    await semViolacoes(page);
    await page.getByTestId('rollback-continuar').click();
    await page.getByTestId('rollback-confirmar').click();
    await expect(page.getByTestId('rollback-gaveta')).toHaveCount(0);
    expect(posts).toEqual([{ caminho: '/rollback', corpo: { motivo: 'produção quebrou depois da versão', ignorarContract: true, motivoContract: 'o MOR assume o risco' } }]);
  });
});
