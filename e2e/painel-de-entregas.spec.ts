import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Painel = components['schemas']['PainelDeEntregasDto'];

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000e1';
const APP = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };

const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });

const semanas = Array.from({ length: 8 }, (_, i) => new Date(Date.UTC(2026, 10, 2 + i * 7)).toISOString().slice(0, 10));
const PAINEL: Painel = {
  indicadores: {
    abertas: { total: 9, aplicacoes: 2 },
    aguardandoVoce: { total: 2, porTipo: [{ tipo: 'aprovacao', total: 2 }] },
    bloqueadasOuComFalha: { total: 1, entregas: [{ id: ID, nome: 'Cadastro de cartões', motivo: 'Gate bloqueou' }] },
    tempoMedioAteProducao: { horas: 52.5, amostra: 9 },
  },
  publicacoesPorSemana: semanas.map((semana, i) => ({ semana, total: i % 4 })),
  gatePorSemana: semanas.map((semana, i) => ({ semana, liberado: i + 1, bloqueado: i % 3 })),
  tempoPorEtapa: [{ etapa: 'abertura', horas: 1.5, amostra: 9 }, { etapa: 'qa', horas: 6, amostra: 9 }, { etapa: 'liberacao', horas: null, amostra: 0 }],
  ambientes: [{
    projeto: { id: 'p1', nome: 'valuto-api' }, aplicacao: APP,
    qa: { estado: 'ocupado', entregaId: ID, entregaNome: 'Cadastro de cartões', versao: '3.8.0' }, hml: { estado: 'livre' }, prd: { estado: 'livre', versao: '3.7.0' },
  }],
};

async function comPainel(page: Page) {
  await comSessao(page);
  await page.route('**/features.json', (r) => json(r, 200, { E1b: true, E1c: true, X2: true, P1: true }));
  await page.route('**/api/v1/aplicacoes**', (r) => json(r, 200, [APP], { 'X-Total-Count': '1', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100' }));
  await page.route('**/api/v1/entregas**', (rota) => {
    const url = new URL(rota.request().url());
    if (url.pathname === '/api/v1/entregas/painel') return json(rota, 200, PAINEL);
    if (url.pathname.endsWith('/contagens')) return json(rota, 200, { abertas: 0, concluidas: 0, canceladas: 0, todas: 0 });
    if (url.pathname !== '/api/v1/entregas') return json(rota, 404, { errors: [{ code: 'entrega.nao-encontrada', message: 'x', type: 'NotFound' }] });
    return json(rota, 200, [], { 'X-Total-Count': '0', 'X-Total-Pages': '0', 'X-Page': '1', 'X-Page-Size': '10' });
  });
}

test.describe('[X2] painel de indicadores das Entregas', () => {
  test('mostra cartões, gráficos, tempo por Etapa e grade, e passa no axe', async ({ page }) => {
    await comPainel(page);
    await page.goto('/entregas?visao=painel');

    await expect(page.getByTestId('painel-ok')).toBeVisible();
    await expect(page.getByTestId('cartao-abertas')).toContainText('9');
    await expect(page.getByTestId('cartao-aguardando')).toBeVisible();
    await expect(page.getByTestId('cartao-tempo-medio')).toContainText('2,2 dias');
    await expect(page.getByRole('group', { name: /Publicações em produção por semana/ })).toBeVisible();
    await expect(page.getByRole('group', { name: /Resultado do gate por semana/ })).toBeVisible();
    await expect(page.getByTestId('tempo-etapas')).toContainText('sem dado');
    await expect(page.getByTestId('ambiente-celula')).toHaveCount(3);

    const coluna = page.getByTestId('grafico-publicacoes').getByTestId('coluna').first();
    await coluna.focus();
    await expect(page.getByRole('tooltip')).toBeVisible();

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(violations).toEqual([]);
  });

  test('a Entrega bloqueada e a célula da grade abrem /entregas/<id>', async ({ page }) => {
    await comPainel(page);
    await page.goto('/entregas?visao=painel');
    await page.getByTestId('bloqueada-link').click();
    await expect(page).toHaveURL(new RegExp(`/entregas/${ID}$`));

    await page.goBack();
    await page.getByTestId('ambiente-celula').first().getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`/entregas/${ID}$`));
  });
});

test.describe('[X7] ida e volta no Painel', { tag: '@X7' }, () => {
  test('voltar pela alternância restaura busca, aba e página da Lista', async ({ page }) => {
    await comPainel(page);
    // Lista com 3 páginas, para a página 2 existir (a rota registrada depois vence).
    await page.route(
      (url) => url.pathname === '/api/v1/entregas',
      (rota) => json(rota, 200, [], { 'X-Total-Count': '25', 'X-Total-Pages': '3', 'X-Page': rota.request().headers()['x-page'], 'X-Page-Size': '10' }),
    );
    await page.goto('/entregas?aba=todas&busca=pix&pagina=2');
    await expect(page.getByRole('searchbox', { name: 'Buscar Entrega' })).toHaveValue('pix');

    await page.getByRole('button', { name: 'Painel', exact: true }).click();
    await expect(page.getByTestId('painel-ok')).toBeVisible();
    await expect(page).toHaveURL(/\/entregas\?visao=painel$/);
    await page.getByRole('button', { name: 'Lista', exact: true }).click();

    await expect(page).toHaveURL(/\/entregas\?aba=todas&busca=pix&pagina=2$/);
    await expect(page.getByRole('searchbox', { name: 'Buscar Entrega' })).toHaveValue('pix');
    await expect(page.getByTestId('aba').filter({ hasText: 'Todas' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Página 2' })).toHaveAttribute('aria-current', 'page');
  });
});
