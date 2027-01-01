import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000eb';
const AGORA = '2026-11-28T10:00:00Z';
const SEM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };

const etapa = (nome: string, estado: string, extra: Partial<Esquemas['EtapaDto']> = {}): Esquemas['EtapaDto'] => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA, ...extra,
});
const entrega = (estado: string, etapas: Esquemas['EtapaDto'][], permissoes: Esquemas['PermissoesDoFluxoDto']): Esquemas['EntregaDto'] => ({
  id: ID, aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: AGORA, estado, vezDe: null,
  fluxos: [{ id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: '3f9c2ab', fatias: [], etapas, permissoes }],
});
const abertura = etapa('abertura', 'concluido');
const ANTES = entrega('em-andamento', [abertura, etapa('qa', 'executando'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], { ...SEM, podeUsarAtalho: true });
const PULADAS = (por: string, motivo: string) =>
  entrega('aguardando-aprovacao', [abertura, etapa('qa', 'pulada', { pulada: { por, motivo } }), etapa('hml', 'pulada', { pulada: { por, motivo } }), etapa('prd', 'aguardando-aprovacao')], SEM);

async function comEntrega(page: Page, flags: Record<string, boolean>, dados: () => Esquemas['EntregaDto']) {
  await comSessao(page);
  // a gaveta lê os papéis da Aplicação para sugerir "Quem ordenou"; sem resposta, um aviso de erro cobre os botões dela
  await page.route('**/api/v1/aplicacoes/a1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ papeis: [] }) }));
  await page.route('**/features.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(flags) }));
  await page.route(`**/api/v1/entregas/${ID}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados()) }));
}
const semViolacoes = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};

test.describe('@E3 Atalho na tela da Entrega', () => {
  test('cenário "qa e hml puladas pelo Atalho": quem ordenou e o motivo na faixa e no painel, com axe', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: true }, () => PULADAS('Carla <b>Mendes</b>', 'falha no extrato em produção'));
    await page.goto(`/entregas/${ID}`);
    await expect(page.locator('[data-etapa="qa"]').first()).toContainText('Carla <b>Mendes</b>');
    await expect(page.getByTestId('usar-atalho')).toHaveCount(0);
    await semViolacoes(page);
    await page.locator('[data-etapa="hml"]').first().click();
    await expect(page.getByTestId('pulada')).toContainText('Pulada por Carla <b>Mendes</b> — falha no extrato em produção');
    await semViolacoes(page);
  });

  test('cenário "Fluxo com o Publicador": botão habilitado abre a gaveta com avisos, e o axe passa', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: true }, () => ANTES);
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('usar-atalho')).toBeEnabled();
    await semViolacoes(page);
    await page.getByTestId('usar-atalho').click();
    await expect(page.getByTestId('atalho-avisos')).toContainText('não pula o gate de segurança');
    await expect(page.getByTestId('atalho-confirmar')).toBeDisabled();
    await page.getByTestId('atalho-bloqueantes').check();
    await expect(page.getByTestId('atalho-validade')).toBeVisible();
    await semViolacoes(page);
  });

  test('sem permissão: botão desativado com o papel no title; flag desligada: sem botão', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: true }, () => ({ ...ANTES, fluxos: [{ ...ANTES.fluxos![0], permissoes: SEM }] }));
    await page.goto(`/entregas/${ID}`);
    await expect(page.getByTestId('usar-atalho')).toBeDisabled();
    await expect(page.getByTestId('usar-atalho')).toHaveAttribute('title', /Publicador/);
    const outra = await page.context().newPage();
    await comEntrega(outra, { E1b: true, E3: false }, () => ANTES);
    await outra.goto(`/entregas/${ID}`);
    await expect(outra.getByTestId('estado-da-entrega')).toBeVisible();
    await expect(outra.getByTestId('usar-atalho')).toHaveCount(0);
  });

  test('enviar: POST na rota do Atalho, fecha a gaveta e recarrega as Etapas puladas', { tag: '@E3' }, async ({ page }) => {
    let atual = ANTES;
    await comEntrega(page, { E1b: true, E3: true }, () => atual);
    const corpos: unknown[] = [];
    await page.route(`**/api/v1/entregas/${ID}/atalho`, (r) => {
      corpos.push(r.request().postDataJSON());
      atual = PULADAS('Carla Mendes', 'falha no extrato em produção');
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ etapas: [], excecoesCriadas: 0 }) });
    });
    await page.goto(`/entregas/${ID}`);
    await page.getByTestId('usar-atalho').click();
    await page.getByTestId('atalho-ordenado-por').fill('Carla Mendes');
    await page.getByTestId('atalho-motivo').fill('falha no extrato em produção');
    await page.getByTestId('atalho-confirmar').click();
    await expect(page.locator('[data-etapa="qa"]').first()).toContainText('Carla Mendes');
    await expect(page.getByTestId('atalho')).toHaveCount(0);
    expect(corpos).toEqual([{ ordenadoPor: 'Carla Mendes', motivo: 'falha no extrato em produção', aceitarBloqueantes: false, fluxos: [{ fluxoId: 'f1', etapas: ['qa', 'hml'] }] }]);
  });

  test('409: a gaveta mostra o erro em role=alert e a Entrega recarrega', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: true }, () => ANTES);
    await page.route(`**/api/v1/entregas/${ID}/atalho`, (r) =>
      r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ errors: [{ code: 'atalho.etapa-ja-decidida', message: 'Uma Etapa deste Fluxo já foi decidida.', type: 'Conflict' }] }) }),
    );
    await page.goto(`/entregas/${ID}`);
    await page.getByTestId('usar-atalho').click();
    await page.getByTestId('atalho-ordenado-por').fill('Carla Mendes');
    await page.getByTestId('atalho-motivo').fill('falha no extrato em produção');
    await page.getByTestId('atalho-confirmar').click();
    await expect(page.getByTestId('atalho-erro')).toContainText('já foi decidida');
    await expect(page.getByTestId('atalho-erro')).toHaveAttribute('role', 'alert');
    await semViolacoes(page);
  });
});
