import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const APP = '019a0000-0000-7000-8000-000000000001';
const API = '019a0000-0000-7000-8000-0000000000a1';
const ENTREGA = '019a0000-0000-7000-8000-0000000000e1';
const json = (corpo: unknown, status = 200, headers: Record<string, string> = {}) => ({ status, contentType: 'application/json', headers, body: JSON.stringify(corpo) });
const semViolacoes = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

const abertura: Esquemas['AberturaDto'] = {
  aplicacaoId: APP,
  projetos: [{
    id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.8.0', versaoNoAr: '3.7.0', dependeDe: [],
    rollbackRevertido: { projetoId: API, em: '2027-01-01T19:11:00Z', pedidoPor: 'Dev esteira', motivo: 'valuto-api não ficou saudável em produção', fatias: ['V9'], versaoRevertida: '3.8.0', versaoAtual: '3.7.0' },
  }],
  fatias: [{ codigo: 'V15', titulo: 'Filtros salvos', projetos: [API], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null }],
  permissoes: { podeAbrir: true },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
};

async function comFlags(page: Page, flags: Record<string, boolean>) {
  await comSessao(page);
  await page.route('**/features.json', (r) => r.fulfill(json(flags)));
}

test('abrir depois de um rollback pede a confirmação da correção e a manda à API; axe', async ({ page }) => {
  await comFlags(page, { E1a: true, E1b: true });
  await page.route(/\/api\/v1\/aplicacoes(\?.*)?$/, (r) =>
    r.fulfill(json([{ id: APP, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', quantidadeProjetos: 1, ativa: true }], 200, { 'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100' })));
  await page.route(`**/api/v1/aplicacoes/${APP}/abertura`, (r) => r.fulfill(json(abertura)));
  await page.route(`**/api/v1/entregas/${ENTREGA}`, (r) => r.fulfill(json({ errors: [{ code: 'entrega.nao-encontrada', message: 'x', type: 'NotFound' }] }, 404)));
  const corpos: { rollbackConfirmado?: boolean }[] = [];
  await page.route(`**/api/v1/aplicacoes/${APP}/entregas`, (r) => {
    corpos.push(r.request().postDataJSON());
    return r.fulfill({ status: 201, headers: { Location: `/api/v1/entregas/${ENTREGA}` } });
  });

  await page.goto(`/entregas/abrir?aplicacao=${APP}&fatias=V15`);
  await expect(page.locator('.hoje')).toContainText('v3.7.0');
  await page.getByTestId('nome').fill('Filtros salvos no extrato');
  await page.getByTestId('abrir').click();

  const dialogo = page.getByTestId('rollback-dialogo');
  await expect(dialogo).toContainText('Houve rollback em valuto-api');
  await expect(dialogo).toContainText('valuto-api 3.8.0 → 3.7.0');
  await expect(page.getByTestId('rollback-abrir')).toBeDisabled();
  await semViolacoes(page);

  await page.getByTestId('rollback-voltar').click();
  await expect(dialogo).toHaveCount(0);
  expect(corpos).toHaveLength(0);

  await page.getByTestId('abrir').click();
  await page.getByTestId('rollback-confirmo').check();
  await page.getByTestId('rollback-abrir').click();
  await expect.poll(() => corpos.length).toBe(1);
  expect(corpos[0].rollbackConfirmado).toBe(true);
});

test('a lista tem os filtros Rollback e Hotfix com as contagens; axe', async ({ page }) => {
  await comFlags(page, { E1b: true, E1c: true, E4: true, E6: true, E3c: true });
  const grupos: string[] = [];
  await page.route('**/api/v1/hotfixes**', (r) => r.fulfill(json([])));
  await page.route('**/api/v1/entregas**', (r) => {
    const url = new URL(r.request().url());
    if (url.pathname.endsWith('/contagens')) return r.fulfill(json({ abertas: 1, concluidas: 2, canceladas: 0, todas: 3, rollback: 1, hotfix: 0 }));
    grupos.push(url.searchParams.get('grupo') ?? '');
    return r.fulfill(json([], 200, { 'X-Total-Count': '0', 'X-Total-Pages': '0', 'X-Page': '1', 'X-Page-Size': '5' }));
  });
  await page.goto('/entregas');
  await expect(page.getByTestId('aba')).toHaveText([/Abertas\s*1/, /Concluídas\s*2/, /Canceladas\s*0/, /Rollback\s*1/, /Hotfix\s*0/, /Todas\s*3/]);
  await page.getByRole('button', { name: /Rollback/ }).click();
  await expect(page.getByTestId('vazio')).toContainText('Nenhuma Entrega com rollback');
  expect(grupos).toContain('rollback');
  await semViolacoes(page);
});

test('a Entrega concluída com rollback conta o que aconteceu; axe', async ({ page }) => {
  await comFlags(page, { E1b: true, E4: true, E6: true });
  const etapa = (nome: string): Esquemas['EtapaDto'] => ({
    etapa: nome, estado: 'concluido', codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2027-01-01T18:55:00Z', decididaPor: null, decididaEm: null,
    motivoDaDecisao: null, autoaprovacao: false, confirmadaEm: nome === 'prd' ? '2027-01-01T18:55:00Z' : null, tentativas: 1, deploys: [], podeReexecutar: false,
  });
  const entrega = {
    id: ENTREGA, aplicacao: { id: APP, nome: 'Valuto' }, abertaPor: { nome: 'Dev esteira' }, abertaEm: '2027-01-01T18:00:00Z', estado: 'revertida', vezDe: null, nome: 'Resumo mensal', tipo: 'normal',
    fluxos: [{
      id: 'f1', projeto: { id: API, nome: 'valuto-api' }, tipoMudanca: 'minor', sha: 'a'.repeat(40), fatias: [{ codigo: 'V9', comFlag: true }],
      etapas: ['abertura', 'qa', 'hml', 'prd'].map(etapa), permissoes: {}, estado: 'em-andamento', posicaoNaFila: null, ocupadoPor: null, superadoPor: null,
      versao: { numero: '3.8.0', prevista: null, previstaProvisoria: false, rotulo: { estado: 'aplicado' } },
      rollback: { estado: 'concluido', shaAlvo: 'b'.repeat(40), motivo: 'valuto-api não ficou saudável em produção', por: 'Dev esteira', contractIgnorado: false },
      datasDoRollback: { pedidoEm: '2027-01-01T19:05:00Z', concluidoEm: '2027-01-01T19:11:00Z', versaoAtual: '3.7.0' },
    }],
  };
  await page.route(`**/api/v1/entregas/${ENTREGA}`, (r) => r.fulfill(json(entrega)));
  await page.goto(`/entregas/${ENTREGA}`);
  await expect(page.getByTestId('estado-da-entrega')).toContainText('Concluída com rollback');
  const historico = page.getByTestId('rollback-historico');
  await expect(historico.getByRole('listitem')).toHaveCount(4);
  await expect(historico).toContainText('valuto-api voltou para 3.7.0');
  await expect(historico).toContainText('Nada a fazer nesta Entrega');
  await semViolacoes(page);
});
