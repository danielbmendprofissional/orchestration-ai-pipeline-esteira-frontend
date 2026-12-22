import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const APP = '019a0000-0000-7000-8000-000000000001';
const API = '019a0000-0000-7000-8000-0000000000a1';
const json = (corpo: unknown, status = 200, headers: Record<string, string> = {}) => ({ status, contentType: 'application/json', headers, body: JSON.stringify(corpo) });
const abertura: Esquemas['AberturaDto'] = {
  aplicacaoId: APP,
  projetos: [{ id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] }],
  fatias: [],
  permissoes: { podeAbrir: true },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
};

async function preparar(page: Page) {
  await comSessao(page);
  await page.route('**/features.json', (r) => r.fulfill(json({ E1a: true, E1b: true, E1c: true, E3c: true })));
  await page.route(/\/api\/v1\/aplicacoes(\?.*)?$/, (r) =>
    r.fulfill(json([{ id: APP, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', quantidadeProjetos: 1, ativa: true }], 200, { 'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100' })),
  );
  await page.route(`**/api/v1/aplicacoes/${APP}/abertura`, (r) => r.fulfill(json(abertura)));
  await page.route(`**/api/v1/aplicacoes/${APP}/hotfixes`, (r) =>
    r.fulfill(json({ issue: 154, linkIssue: 'https://gitlab/i/154', projetoId: API, motivo: 'Erro 500 no extrato', executor: 'agente' })),
  );
}
const semViolacoes = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(WCAG).exclude('[data-sonner-toaster]').analyze()).violations).toEqual([]);
};

test.describe('[E3c] Pedir hotfix', () => {
  test('formulário, pedido com executor agente e frase pronta, axe', { tag: '@E3c' }, async ({ page }) => {
    await preparar(page);
    await page.goto('/entregas/pedir-hotfix');
    await expect(page.getByRole('heading', { name: 'Pedir hotfix' })).toBeVisible();
    await expect(page.getByTestId('versao-prevista')).toContainText('v3.7.1');
    await expect(page.getByTestId('pedir')).toBeDisabled();
    await semViolacoes(page);
    await page.getByTestId('motivo').fill('Erro 500 no extrato');
    await page.getByTestId('pedir').click();
    await expect(page.getByTestId('pedido-registrado')).toBeVisible();
    await expect(page.getByTestId('frase')).toContainText('hotfix/154');
    await semViolacoes(page);
  });
});
