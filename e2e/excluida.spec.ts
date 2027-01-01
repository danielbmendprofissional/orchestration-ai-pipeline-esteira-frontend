import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { comSessao } from './sessao-falsa';

const ID = '019a0000-0000-7000-8000-0000000000eb';
const AGORA = '2027-01-01T18:00:00Z';
const perm = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: true, seraAutoaprovacao: false };
const etapa = (nome: string, estado: string, extra = {}) => ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: AGORA, ...extra });
const fluxo = (id: string, nome: string, etapas: unknown[], extra = {}) => ({ id, projeto: { id: 'p-' + id, nome }, tipoMudanca: 'minor', sha: '3f9c2ab', fatias: [{ codigo: 'B10', comFlag: true }], etapas, permissoes: perm, ...extra });
const entrega = (estado: string, fluxos: unknown[]) => ({ id: ID, aplicacao: { id: 'a1', nome: 'Apresentação' }, nome: 'Versão da API', abertaPor: { nome: 'Dev esteira' }, abertaEm: AGORA, estado, vezDe: null, fluxos });
const ab = etapa('abertura', 'concluido');
const fatia = { codigo: 'B10', comFlag: true, liberacao: { estado: 'excluida', semFlag: false, decididaPor: 'Dev esteira', autoaprovacao: false, excluidaPor: 'Dev esteira', excluidaEm: AGORA, motivoDaExclusao: 'Fatia de teste, não vai para o ar' } };
const EXCLUIDA = entrega('excluida', [fluxo('api', 'apresentacao-api', [ab, etapa('qa', 'concluido'), etapa('hml', 'pulada'), etapa('prd', 'concluido')], { fatias: [fatia] })]);

async function abrir(page: Page, dados: unknown) {
  await comSessao(page);
  await page.route('**/api/v1/aplicacoes/a1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"papeis":[]}' }));
  await page.route('**/features.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ E1b: true, E3: true, E4: true, E6: true, E7: true, E7c: true }) }));
  await page.route(`**/api/v1/entregas/${ID}`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dados) }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/entregas/${ID}`);
  await expect(page.getByTestId('estado-da-entrega')).toBeVisible();
}

test('@E7 sem Fatia sobrando: Excluída, com quem, quando e por quê, e nenhum botão de ação', { tag: '@E7' }, async ({ page }) => {
  await abrir(page, EXCLUIDA);
  await expect(page.getByTestId('estado-da-entrega')).toContainText('Excluída');
  await expect(page.getByTestId('exclusao')).toContainText('Dev esteira');
  await expect(page.getByTestId('exclusao')).toContainText('Fatia de teste');
  for (const id of ['usar-atalho', 'cancelar-fluxo', 'rollback-fluxo', 'excluir-liberacao', 'ligar-fatia', 'desligar-fatia'])
    await expect(page.getByTestId(id)).toHaveCount(0);
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([]);
});
