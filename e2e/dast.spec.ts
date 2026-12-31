import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];

const ID = '019a0000-0000-7000-8000-000000000002';
const json = (rota: Route, status: number, corpo?: unknown) =>
  rota.fulfill({ status, contentType: 'application/json', body: corpo === undefined ? '' : JSON.stringify(corpo) });

async function comCadastro(page: Page, podeEditarPolitica: boolean) {
  const api: Esquemas['ProjetoResumoDto'] = { id: 'p1', nome: 'api', caminho: 'valuto/api', stack: 'dotnet', ativo: true, scan: 'superficial', dependeDe: [], ambientes: [] };
  const aplicacao: Esquemas['AplicacaoDetalheDto'] = {
    id: ID, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', ativa: true, papeis: [], politicas: [],
    // o repositório da própria Esteira chega sem scan e não aparece na aba
    projetos: [api, { id: 'p2', nome: 'esteira-api', caminho: 'valuto/esteira-api', stack: 'dotnet', ativo: true, scan: null, dependeDe: [], ambientes: [] }],
  };
  const permissoes = { podeEditar: true, podeEditarCadastro: true, podeEditarPolitica, podeGerenciarPapeis: true, podeEditarTetoCusto: true };

  await page.route('**/api/v1/aplicacoes**', (rota) => {
    const { pathname } = new URL(rota.request().url());
    if (pathname === '/api/v1/aplicacoes/permissoes') return json(rota, 200, { podeCriar: true, podeVer: true });
    if (pathname === `/api/v1/aplicacoes/${ID}/permissoes`) return json(rota, 200, permissoes);
    if (pathname === `/api/v1/aplicacoes/${ID}`) return json(rota, 200, aplicacao);
    return rota.fallback();
  });
  await page.route('**/api/v1/projetos/p1/scan', (rota) => {
    const corpo = rota.request().postDataJSON() as { scan: string };
    return json(rota, 200, { ...api, scan: corpo.scan });
  });
}

async function semViolacoes(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(resultado.violations).toEqual([]);
}

const painel = (page: Page) => page.getByRole('tabpanel', { name: 'DAST' });

async function abrirAba(page: Page) {
  await comSessao(page);
  await page.goto(`/aplicacoes/${ID}`);
  await page.getByRole('tab', { name: 'DAST' }).click();
}

test('aba DAST: troca o scan na gaveta e a tabela reflete na hora', async ({ page }) => {
  await comCadastro(page, true);
  await abrirAba(page);
  const linha = painel(page).getByRole('row', { name: /valuto\/api/ });
  await expect(linha).toContainText('Superficial');
  await expect(painel(page).getByText('valuto/esteira-api')).toHaveCount(0);
  await semViolacoes(page);

  await linha.click();
  const gaveta = page.getByRole('dialog');
  await expect(gaveta.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  await gaveta.getByRole('radio', { name: /Completo/ }).check();
  await semViolacoes(page);
  await gaveta.getByRole('button', { name: 'Salvar' }).click();

  await expect(gaveta).toHaveCount(0);
  await expect(linha).toContainText('Completo');
});

test('aba DAST: quem não edita a Política só lê', async ({ page }) => {
  await comCadastro(page, false);
  await abrirAba(page);

  await expect(painel(page).getByText('quem altera: Aprovador técnico ou MOR')).toBeVisible();
  await painel(page).getByRole('row', { name: /valuto\/api/ }).click();
  const gaveta = page.getByRole('dialog');
  await expect(gaveta.getByRole('radio', { name: /Completo/ })).toBeDisabled();
  await expect(gaveta.getByRole('button', { name: 'Salvar' })).toHaveCount(0);
});
