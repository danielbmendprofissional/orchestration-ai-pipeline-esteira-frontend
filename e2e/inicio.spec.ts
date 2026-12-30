import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { comSessao } from './sessao-falsa';

test('abre a Esteira com o ambiente do /config.json', { tag: '@F0' }, async ({ page }) => {
  await comSessao(page);
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
  await expect(page.getByTestId('conta').getByText('DEV · mor')).toBeVisible();
});

test('não tem violação de acessibilidade WCAG 2.1 AA', { tag: '@F0' }, async ({ page }) => {
  await comSessao(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

  expect(resultado.violations).toEqual([]);
});

test('mapa das aplicações: barras, linhas só de quem tem algo, dica ao passar o mouse; axe AA', { tag: '@X2' }, async ({ page }) => {
  await comSessao(page);
  const celula = (estado: string, extra: object = {}) => ({ estado, ...extra });
  const ambientes = Array.from({ length: 12 }, (_, i) => ({
    projeto: { id: `p${i}`, nome: `projeto-${i}` }, aplicacao: { id: `a${i}`, nome: `Aplicação ${String(i).padStart(2, '0')}` },
    qa: celula(['livre', 'ocupado', 'em-fila', 'bloqueado'][i % 4], i % 4 ? { entregaId: 'e1', entregaNome: 'Extrato' } : {}),
    hml: celula('livre'), prd: celula('livre', { versao: '1.2.0' }),
  }));
  const painel = {
    indicadores: { abertas: { total: 1, aplicacoes: 1 }, bloqueadasOuComFalha: { total: 0, entregas: [] }, tempoMedioAteProducao: { horas: null, amostra: 0 } },
    publicacoesPorSemana: [], gatePorSemana: [], tempoPorEtapa: [], ambientes,
  };
  const json = (corpo: unknown) => ({ status: 200, contentType: 'application/json', headers: { 'X-Total-Count': '0', 'X-Total-Pages': '0', 'X-Page': '1', 'X-Page-Size': '5' }, body: JSON.stringify(corpo) });
  await page.route('**/features.json', (r) => r.fulfill(json({ E1b: true, E1c: true, X2: true })));
  await page.route('**/api/v1/entregas**', (r) => r.fulfill(json(new URL(r.request().url()).pathname.endsWith('/painel') ? painel : [])));
  await page.goto('/');

  await expect(page.getByTestId('mapa-total')).toContainText('12 aplicações: 9 com algo acontecendo');
  await expect(page.getByTestId('mapa-linha')).toHaveCount(5);
  await page.getByTestId('mapa-linha').first().getByRole('link').hover();
  await expect(page.getByRole('tooltip')).toContainText('Com problema');

  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
});
