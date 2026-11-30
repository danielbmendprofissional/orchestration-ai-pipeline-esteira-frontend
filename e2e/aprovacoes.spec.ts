import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000e6';
const AGORA = '2026-11-28T10:00:00Z';
const SEM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };

const etapa = (nome: string, estado: string, extra: Partial<Esquemas['EtapaDto']> = {}): Esquemas['EtapaDto'] => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA, ...extra,
});
const entrega = (estado: string, etapas: Esquemas['EtapaDto'][], permissoes: Esquemas['PermissoesDoFluxoDto']): Esquemas['EntregaDto'] => ({
  id: ID, aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: AGORA, estado, vezDe: null,
  fluxos: [{ id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: '3f9c2ab', fatias: [{ codigo: 'E3', comFlag: true }], etapas, permissoes }],
});
const com = (extra: Partial<Esquemas['PermissoesDoFluxoDto']>) => ({ ...SEM, ...extra });
const abertura = etapa('abertura', 'concluido');

const CENARIOS: Record<string, { dados: Esquemas['EntregaDto']; etapa: string }> = {
  'qa aguardando o Técnico': {
    dados: entrega('aguardando-aprovacao', [abertura, etapa('qa', 'aguardando-aprovacao'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], com({ podeAprovar: true, podeReprovar: true })),
    etapa: 'qa',
  },
  'qa aguardando sem permissão (quem abriu não decide)': {
    dados: entrega('aguardando-aprovacao', [abertura, etapa('qa', 'aguardando-aprovacao'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], SEM),
    etapa: 'qa',
  },
  'qa aguardando com autoaprovação': {
    dados: entrega('aguardando-aprovacao', [abertura, etapa('qa', 'aguardando-aprovacao'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], com({ podeAprovar: true, podeReprovar: true, seraAutoaprovacao: true })),
    etapa: 'qa',
  },
  'prd aguardando o Publicador': {
    dados: entrega('aguardando-aprovacao', [abertura, etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'aguardando-aprovacao')], com({ podeConfirmarProducao: true })),
    etapa: 'prd',
  },
  'Etapa reprovada': {
    dados: entrega('bloqueada-ou-falha', [abertura, etapa('qa', 'reprovada', { decididaPor: 'Bia <b>Souza</b>', decididaEm: AGORA, motivoDaDecisao: 'Regressão no extrato' }), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], SEM),
    etapa: 'qa',
  },
  'qa e hml puladas': {
    dados: entrega('em-andamento', [abertura, etapa('qa', 'pulada', { pulada: { por: 'Carla Mendes', motivo: 'falha urgente em produção' } }), etapa('hml', 'pulada', { pulada: { por: 'Carla Mendes', motivo: 'falha urgente em produção' } }), etapa('prd', 'aguardando-aprovacao')], SEM),
    etapa: 'qa',
  },
};

async function comEntrega(page: Page, flags: Record<string, boolean>, dados: () => Esquemas['EntregaDto']) {
  await comSessao(page);
  await page.route('**/features.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(flags) }));
  await page.route(`**/api/v1/entregas/${ID}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados()) }));
}

const semViolacoes = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(WCAG).exclude('[data-sonner-toaster]').analyze()).violations).toEqual([]);
};

test.describe('@E3 Aprovações na tela da Entrega', () => {
  for (const [nome, { dados, etapa: alvo }] of Object.entries(CENARIOS)) {
    test(`cenário "${nome}": painel da Etapa e axe`, { tag: '@E3' }, async ({ page }) => {
      await comEntrega(page, { E1b: true, E3: true }, () => dados);
      await page.goto(`/entregas/${ID}`);
      await expect(page.getByTestId('estado-da-entrega')).toBeVisible();
      await semViolacoes(page);
      await page.locator(`[data-etapa="${alvo}"]`).first().click();
      await expect(page.getByTestId('etapa-painel')).toBeVisible();
      await semViolacoes(page);
    });
  }

  test('sem permissão: botões desativados com o papel no title', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: true }, () => CENARIOS['qa aguardando sem permissão (quem abriu não decide)'].dados);
    await page.goto(`/entregas/${ID}`);
    await page.locator('[data-etapa="qa"]').first().click();
    for (const id of ['aprovar', 'reprovar']) {
      await expect(page.getByTestId(id)).toBeDisabled();
      await expect(page.getByTestId(id)).toHaveAttribute('title', /Aprovador técnico.*quem abriu/);
    }
  });

  test('flag E3 desligada oculta os botões, mesmo com permissão', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: false }, () => CENARIOS['qa aguardando o Técnico'].dados);
    await page.goto(`/entregas/${ID}`);
    await page.locator('[data-etapa="qa"]').first().click();
    await expect(page.getByTestId('etapa-painel')).toBeVisible();
    await expect(page.getByTestId('acoes-da-decisao')).toHaveCount(0);
  });

  test('aprovar: POST na rota da Etapa e a tela recarrega', { tag: '@E3' }, async ({ page }) => {
    let atual = CENARIOS['qa aguardando o Técnico'].dados;
    await comEntrega(page, { E1b: true, E3: true }, () => atual);
    const corpos: unknown[] = [];
    await page.route(`**/api/v1/entregas/${ID}/fluxos/f1/etapas/qa/aprovar`, (r) => {
      corpos.push(r.request().postDataJSON());
      atual = entrega('em-andamento', [abertura, etapa('qa', 'concluido', { decididaPor: 'Dev Esteira' }), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], SEM);
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ etapa: 'qa', estado: 'concluido', decididaPor: 'Dev Esteira', decididaEm: AGORA, motivoDaDecisao: null, autoaprovacao: false, confirmadaEm: null, atualizadaEm: AGORA }) });
    });
    await page.goto(`/entregas/${ID}`);
    await page.locator('[data-etapa="qa"]').first().click();
    await page.getByTestId('aprovar').click();
    await expect(page.locator('[data-etapa="qa"]').first()).toContainText('Concluído');
    expect(corpos).toEqual([{}]);
  });

  test('reprovar: gaveta com motivo obrigatório, contador, erro da API e axe', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: true }, () => CENARIOS['qa aguardando o Técnico'].dados);
    await page.route(`**/api/v1/entregas/${ID}/fluxos/f1/etapas/qa/reprovar`, (r) =>
      r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ errors: [{ code: 'aprovacao.estado-invalido', message: 'A Etapa mudou de estado; recarregue e tente de novo.', type: 'Conflict' }] }) }),
    );
    await page.goto(`/entregas/${ID}`);
    await page.locator('[data-etapa="qa"]').first().click();
    await page.getByTestId('reprovar').click();
    await expect(page.getByTestId('reprovar-confirmar')).toBeDisabled();
    await expect(page.getByTestId('reprovar-contador')).toContainText('0 / 2000');
    await semViolacoes(page);
    await page.getByTestId('reprovar-motivo').fill('Regressão no extrato de contas encerradas.');
    await expect(page.getByTestId('reprovar-confirmar')).toBeEnabled();
    await page.getByTestId('reprovar-confirmar').click();
    await expect(page.getByTestId('reprovar-erro')).toContainText('A Etapa mudou de estado');
  });

  test('Etapa reprovada na faixa e no painel, com o texto escapado', { tag: '@E3' }, async ({ page }) => {
    await comEntrega(page, { E1b: true, E3: true }, () => CENARIOS['Etapa reprovada'].dados);
    await page.goto(`/entregas/${ID}`);
    await expect(page.locator('[data-etapa="qa"]').first()).toContainText('Bia <b>Souza</b>');
    await page.locator('[data-etapa="qa"]').first().click();
    await expect(page.getByTestId('reprovada')).toContainText('Reprovada por Bia <b>Souza</b>');
    expect(await page.getByTestId('reprovada').locator('b').count()).toBe(0);
  });
});
