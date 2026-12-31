import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000ec';
const AGORA = '2026-12-13T10:00:00Z';
const SEM_PERM: Esquemas['PermissoesDoFluxoDto'] = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: false, podeReexecutar: false };

const etapa = (nome: string, estado: string): Esquemas['EtapaDto'] =>
  ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA, tentativas: 0, deploys: [], podeReexecutar: false }) as Esquemas['EtapaDto'];
const ENTREGA: Esquemas['EntregaDto'] = {
  id: ID, aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: AGORA, estado: 'aguardando-aprovacao', vezDe: null,
  fluxos: [{
    id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: '3f9c2ab', fatias: [{ codigo: 'E5', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false }],
    etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'aguardando-aprovacao'), etapa('prd', 'nao-iniciado')],
    permissoes: SEM_PERM, estado: 'aguardando-aprovacao', posicaoNaFila: null, ocupadoPor: null, superadoPor: null,
  }],
};
const nota = (extra: Partial<Esquemas['NotaDto']> = {}): Esquemas['NotaDto'] =>
  ({ codigoFatia: 'E5', titulo: 'Notas de entrega <b>x</b>', texto: 'Quem aprova lê o que mudou.', origem: 'gerada', editadaPor: null, editadaEm: null, versao: 1, ...extra });
const PRONTA = (podeEditar: boolean, mudancas = true): Esquemas['NotasDoFluxoDto'] => ({
  estado: 'pronta', notas: [nota()], permissoes: { podeEditar, podeGerar: podeEditar },
  mudancasTecnicas: mudancas ? {
    endpoints: [{ metodo: 'GET', caminho: '/api/v1/notas', mudanca: 'adicionado', resumo: '<img src=x onerror=alert(1)>' }],
    rotas: [{ caminho: '/entregas/:id', mudanca: 'alterada' }],
    screenshots: [{ rota: '/entregas/:id', url: 'https://ci.exemplo/shot.png' }, { rota: '/x', url: 'javascript:alert(1)' }],
    recebidoEm: AGORA,
  } : null,
});

async function comNotas(page: Page, notas: () => Esquemas['NotasDoFluxoDto'], flags: Record<string, boolean> = { E1b: true, E5: true }) {
  await comSessao(page);
  await page.route('**/features.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(flags) }));
  await page.route(`**/api/v1/entregas/${ID}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ENTREGA) }));
  await page.route(`**/api/v1/entregas/${ID}/fluxos/f1/notas`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(notas()) }));
}
const abrirHml = async (page: Page) => {
  await page.goto(`/entregas/${ID}`);
  await page.locator('[data-etapa="hml"]').first().click();
  // as Notas são uma aba do painel; com a flag desligada a aba não existe
  await expect(page.getByTestId('etapa-painel')).toBeVisible();
  const aba = page.getByRole('tab', { name: 'Notas de entrega' });
  if (await aba.count()) await aba.click();
};
const semViolacoes = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};

test.describe('[E5] Notas de entrega na tela da Entrega', () => {
  test('pronta com Mudanças técnicas: texto puro, só link https, axe', { tag: '@E5' }, async ({ page }) => {
    await comNotas(page, () => PRONTA(true));
    await abrirHml(page);
    await expect(page.getByTestId('nota-titulo')).toHaveText('Notas de entrega <b>x</b>');
    await expect(page.getByTestId('endpoint')).toContainText('<img src=x onerror=alert(1)>');
    await expect(page.getByTestId('screenshot-link')).toHaveCount(1);
    await expect(page.getByTestId('screenshot-link')).toHaveAttribute('rel', 'noopener noreferrer');
    await semViolacoes(page);
  });

  test('editar: textarea com foco e contador, salvar envia texto e versão, axe', { tag: '@E5' }, async ({ page }) => {
    let atual = PRONTA(true, false);
    await comNotas(page, () => atual);
    const corpos: unknown[] = [];
    await page.route('**/api/v1/entregas/*/fluxos/f1/notas/E5', (r) => {
      corpos.push(r.request().postDataJSON());
      atual = { ...atual, notas: [nota({ texto: 'Novo texto', origem: 'editada', editadaPor: 'Ana', editadaEm: AGORA, versao: 2 })] };
      return r.fulfill({ status: 204 });
    });
    await abrirHml(page);
    await page.getByTestId('editar-nota').click();
    await expect(page.getByTestId('nota-textarea')).toBeFocused();
    await semViolacoes(page);
    await page.getByTestId('nota-textarea').fill('Novo texto');
    await expect(page.getByTestId('nota-contador')).toContainText('10/4000');
    await page.getByTestId('salvar-nota').click();
    await expect(page.getByTestId('nota-textarea')).toHaveCount(0);
    await expect(page.getByTestId('nota-editada-por')).toContainText('editada por Ana');
    expect(corpos).toEqual([{ texto: 'Novo texto', versao: 1 }]);
  });

  test('sem permissão: botões desativados com o motivo, axe', { tag: '@E5' }, async ({ page }) => {
    await comNotas(page, () => PRONTA(false, false));
    await abrirHml(page);
    await expect(page.getByTestId('editar-nota')).toBeDisabled();
    await expect(page.getByTestId('editar-nota')).toHaveAttribute('title', /.+/);
    await semViolacoes(page);
  });

  test('indisponivel mostra o texto de espera; flag desligada some a seção sem chamar a API', { tag: '@E5' }, async ({ page }) => {
    await comNotas(page, () => ({ estado: 'indisponivel', notas: [], mudancasTecnicas: null, permissoes: { podeEditar: false, podeGerar: false } }));
    await abrirHml(page);
    await expect(page.getByTestId('notas-espera')).toContainText('As Notas saem quando o QA começa.');
    await semViolacoes(page);
  });

  test('flag E5 desligada: nenhuma seção e nenhuma chamada', { tag: '@E5' }, async ({ page }) => {
    let chamou = false;
    await comNotas(page, () => { chamou = true; return PRONTA(true); }, { E1b: true });
    await abrirHml(page);
    await expect(page.getByTestId('etapa-painel')).toBeVisible();
    await expect(page.getByTestId('notas-de-entrega')).toHaveCount(0);
    expect(chamou).toBe(false);
  });
});
