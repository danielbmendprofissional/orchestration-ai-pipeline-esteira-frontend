import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];

const ID = '019a0000-0000-7000-8000-000000000002';
const PADRAO = 'https://valuto-qa.localhost:8444/api/scalar/';
const json = (rota: Route, status: number, corpo?: unknown) =>
  rota.fulfill({ status, contentType: 'application/json', body: corpo === undefined ? '' : JSON.stringify(corpo) });

const ambientes = (p: string): Esquemas['AmbienteProjetoDto'][] =>
  ['qa', 'hml', 'producao'].map((ambiente) => ({ id: `${p}-${ambiente}`, ambiente, habilitado: true, destinos: [] }));

async function comCadastro(page: Page) {
  const aplicacao: Esquemas['AplicacaoDetalheDto'] = {
    id: ID, nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', ativa: true, papeis: [], politicas: [],
    projetos: [
      { id: 'p1', nome: 'api', caminho: 'valuto/api', stack: 'dotnet', ativo: true, dependeDe: [], ambientes: ambientes('p1'), documentacoes: [], documentacaoPadrao: { qa: PADRAO } },
      { id: 'p2', nome: 'web', caminho: 'valuto/web', stack: 'angular', ativo: true, dependeDe: [], ambientes: ambientes('p2'), documentacoes: [], documentacaoPadrao: {} },
    ],
  };
  const todas = { podeEditar: true, podeEditarCadastro: true, podeEditarPolitica: true, podeGerenciarPapeis: true, podeEditarTetoCusto: true };

  await page.route('**/api/v1/aplicacoes**', (rota) => {
    const { pathname } = new URL(rota.request().url());
    if (pathname === '/api/v1/aplicacoes/permissoes') return json(rota, 200, { podeCriar: true, podeVer: true });
    if (pathname === `/api/v1/aplicacoes/${ID}/permissoes`) return json(rota, 200, todas);
    if (pathname === `/api/v1/aplicacoes/${ID}`) return json(rota, 200, aplicacao);
    return rota.fallback();
  });
  await page.route('**/api/v1/projetos/*/documentacoes**', (rota) => {
    const metodo = rota.request().method();
    if (metodo === 'DELETE') return json(rota, 204);
    const corpo = rota.request().postDataJSON() as Esquemas['DocumentacaoRequest'];
    return json(rota, metodo === 'POST' ? 201 : 200, {
      id: 'd1', ambiente: corpo.ambiente ?? 'qa', origem: corpo.origem, url: corpo.origem === 'padrao' ? PADRAO : corpo.endereco,
    });
  });
}

async function semViolacoes(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(resultado.violations).toEqual([]);
}

test('aba Documentação: cadastra a da API com o endereço padrão, a do front com o informado, e exclui', async ({ page }) => {
  await comSessao(page);
  await comCadastro(page);
  await page.goto(`/aplicacoes/${ID}`);
  await page.getByRole('tab', { name: 'Documentação' }).click();
  await expect(page.getByText('Nenhuma documentação cadastrada.')).toBeVisible();

  await page.getByRole('button', { name: 'Nova documentação' }).click();
  const gaveta = page.getByRole('dialog');
  await expect(gaveta.getByRole('button', { name: 'Salvar documentação' })).toBeDisabled();
  await gaveta.getByLabel('Projeto').selectOption('p1');
  await expect(gaveta.getByLabel('Endereço', { exact: true })).toHaveValue(PADRAO);
  await semViolacoes(page);
  await gaveta.getByRole('button', { name: 'Salvar documentação' }).click();
  await expect(page.getByRole('link', { name: PADRAO })).toBeVisible();

  await page.getByRole('button', { name: 'Nova documentação' }).click();
  await gaveta.getByLabel('Projeto').selectOption('p2');
  await expect(gaveta.getByRole('button', { name: 'Padrão' })).toHaveCount(0);
  await gaveta.getByLabel('Endereço', { exact: true }).fill('http://wiki.exemplo.com');
  await expect(gaveta.getByRole('button', { name: 'Salvar documentação' })).toBeDisabled();
  await gaveta.getByLabel('Endereço', { exact: true }).fill('https://wiki.exemplo.com/web');
  await gaveta.getByRole('button', { name: 'Salvar documentação' }).click();
  await expect(page.getByRole('link', { name: 'https://wiki.exemplo.com/web' })).toBeVisible();
  await semViolacoes(page);

  page.on('dialog', (d) => d.accept());
  await page.getByRole('cell', { name: 'valuto/web' }).click();
  await gaveta.getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('link', { name: 'https://wiki.exemplo.com/web' })).toHaveCount(0);
});
