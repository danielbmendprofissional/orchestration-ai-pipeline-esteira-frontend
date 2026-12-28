import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
type Item = Esquemas['EntregaNaListaDto'];

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000e1';

const etapas = (...estados: string[]) => ['abertura', 'qa', 'hml', 'prd'].map((etapa, i) => ({ etapa, estado: estados[i] }));
const ENTREGA: Item = {
  id: ID, nome: 'Pix agendado', aplicacao: { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' }, situacao: 'aberta',
  estado: 'aguardando-aprovacao', vezDe: 'aprovador-tecnico', atualizadaEm: new Date(Date.now() - 3 * 3_600_000).toISOString(), liberacao: 'nao-iniciada', fatias: ['V11'],
  fluxos: [
    { projeto: { id: 'p1', nome: 'valuto-api' }, estado: 'aguardando-aprovacao', versao: '3.8.0', etapas: etapas('concluido', 'aguardando-aprovacao', 'nao-iniciado', 'nao-iniciado') },
    { projeto: { id: 'p2', nome: 'valuto-frontend' }, estado: 'em-andamento', versao: null, etapas: etapas('concluido', 'executando', 'nao-iniciado', 'nao-iniciado') },
  ],
};

const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });

async function comEntregas(page: Page, { falha = false } = {}) {
  await comSessao(page);
  await page.route('**/features.json', (r) => json(r, 200, { E1b: true, E1c: true, P1: true }));
  await page.route('**/api/v1/entregas**', (rota) => {
    const url = new URL(rota.request().url());
    if (url.pathname.endsWith('/contagens')) return json(rota, 200, { abertas: 1, concluidas: 0, canceladas: 0, todas: 1 } satisfies Esquemas['ContagensDeEntregaDto']);
    if (url.pathname !== '/api/v1/entregas') return json(rota, 404, { errors: [{ code: 'entrega.nao-encontrada', message: 'x', type: 'NotFound' }] });
    if (falha) return json(rota, 500, { errors: [{ code: 'erro.interno', message: 'x', type: 'Failure' }] });
    const itens = ['abertas', 'todas'].includes(url.searchParams.get('grupo') ?? '') ? [ENTREGA] : [];
    return json(rota, 200, itens, { 'X-Total-Count': String(itens.length), 'X-Total-Pages': String(itens.length), 'X-Page': '1', 'X-Page-Size': '10' });
  });
}

const semViolacoes = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

test.describe('[E1c] lista de Entregas', () => {
  test('pelo menu, mostra as abas com contagens e a linha, e passa no axe', async ({ page }) => {
    await comEntregas(page);
    await page.goto('/');
    await page.getByRole('link', { name: 'Entregas', exact: true }).click();

    await expect(page.getByRole('heading', { level: 1, name: 'Entregas' })).toBeVisible();
    await expect(page.getByTestId('aba')).toHaveText([/Abertas\s*1/, /Concluídas\s*0/, /Canceladas\s*0/, /Todas\s*1/]);
    const linha = page.getByTestId('entrega');
    await expect(linha).toContainText('Pix agendado');
    await expect(linha).toContainText('valuto-frontend');
    await expect(linha).toContainText('Aguardando aprovação');
    await expect(linha).toContainText('Aprovador técnico');
    await expect(linha).toContainText('há 3 h');
    await expect(linha.getByTitle('QA: Executando')).toBeVisible();
    await semViolacoes(page);

    await page.getByRole('button', { name: /Concluídas/ }).click();
    await expect(page.getByTestId('vazio')).toContainText('Nenhuma Entrega concluída');
    await expect(linha).toHaveCount(0);
    await semViolacoes(page);
  });

  test('a linha abre a Entrega', async ({ page }) => {
    await comEntregas(page);
    await page.goto('/entregas');
    await page.getByTestId('entrega').click();

    await expect(page).toHaveURL(new RegExp(`/entregas/${ID}$`));
    await expect(page.getByTestId('entrega-page')).toBeVisible();
  });

  test('com erro da API mostra o erro e passa no axe', async ({ page }) => {
    await comEntregas(page, { falha: true });
    await page.goto('/entregas');

    await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível carregar as Entregas' })).toBeVisible();
    await expect(page.getByTestId('entrega')).toHaveCount(0);
    await semViolacoes(page);
  });

  test('em tela estreita não há rolagem lateral', async ({ page }) => {
    await comEntregas(page);
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/entregas');

    await expect(page.getByTestId('entrega')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test('com a flag E1c desligada não há menu nem tela', async ({ page }) => {
    await comSessao(page);
    await page.route('**/features.json', (r) => r.fulfill({ json: { E1b: true } }));
    await page.goto('/entregas');

    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Entregas', exact: true })).toHaveCount(0);
  });
});

test.describe('[E1c] busca, Aplicações e páginas na URL', () => {
  const VALUTO = ENTREGA.aplicacao.id;
  const TODAS: Item[] = Array.from({ length: 13 }, (_, i) => ({
    ...ENTREGA, id: i === 12 ? ID : `019a0000-0000-7000-8000-0000000001${String(i).padStart(2, '0')}`, nome: i === 12 ? 'Extrato por período' : `Entrega ${i + 1}`,
  }));

  async function comVariasEntregas(page: Page) {
    await comSessao(page);
    await page.route('**/features.json', (r) => json(r, 200, { E1b: true, E1c: true }));
    await page.route('**/api/v1/aplicacoes**', (rota) =>
      json(rota, 200, [{ id: VALUTO, nome: 'Valuto', sigla: 'VLT', ativa: true }], { 'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100' }),
    );
    await page.route('**/api/v1/entregas**', (rota) => {
      const url = new URL(rota.request().url());
      const busca = (url.searchParams.get('busca') ?? '').toLowerCase();
      const achadas = TODAS.filter((e) => e.nome!.toLowerCase().includes(busca));
      const n = achadas.length;
      if (url.pathname.endsWith('/contagens')) return json(rota, 200, { abertas: n, concluidas: 0, canceladas: 0, todas: n });
      if (url.pathname !== '/api/v1/entregas') return json(rota, 404, { errors: [{ code: 'entrega.nao-encontrada', message: 'x', type: 'NotFound' }] });
      const pagina = Number(rota.request().headers()['x-page']);
      return json(rota, 200, achadas.slice((pagina - 1) * 10, pagina * 10), {
        'X-Total-Count': String(n), 'X-Total-Pages': String(Math.ceil(n / 10)), 'X-Page': String(pagina), 'X-Page-Size': '10',
      });
    });
  }

  test('pagina, busca (voltando à página 1), filtra, restaura ao recarregar e abre a Entrega', async ({ page }) => {
    await comVariasEntregas(page);
    await page.goto('/entregas');
    const linhas = page.getByTestId('entrega');
    await expect(linhas).toHaveCount(10);

    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect(page).toHaveURL(/\/entregas\?pagina=2$/);
    await expect(linhas).toHaveCount(3);

    const busca = page.getByRole('searchbox', { name: 'Buscar Entrega' });
    await busca.fill('extrato');
    await busca.press('Enter');
    await expect(page).toHaveURL(/\/entregas\?busca=extrato$/);
    await expect(linhas).toHaveCount(1);
    await expect(page.getByTestId('aba').first()).toHaveText(/Abertas\s*1/);

    await page.getByTestId('filtro-aplicacao').click();
    await page.getByRole('checkbox', { name: /Valuto/ }).check();
    await expect(page).toHaveURL(new RegExp(`busca=extrato&aplicacaoId=${VALUTO}$`));
    await semViolacoes(page);
    await page.keyboard.press('Escape');

    await page.reload();
    await expect(busca).toHaveValue('extrato');
    await expect(page.getByTestId('filtro-aplicacao')).toHaveText('Valuto');
    await expect(linhas).toHaveCount(1);

    await linhas.click();
    await expect(page).toHaveURL(new RegExp(`/entregas/${ID}$`));
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`busca=extrato&aplicacaoId=${VALUTO}$`));
    await expect(linhas).toHaveCount(1);
  });
});
