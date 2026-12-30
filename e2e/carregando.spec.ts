import { expect, test } from '@playwright/test';
import { comSessao } from './sessao-falsa';

test('API lenta: mostra a bolinha de carregando e ela some com a resposta', async ({ page }) => {
  await comSessao(page);
  await page.route('**/features.json', (r) =>
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ E1b: true, E1c: true, X2: true }),
    }),
  );
  let responder = () => {};
  const espera = new Promise<void>((resolve) => (responder = resolve));
  await page.route('**/api/v1/entregas**', async (r) => {
    await espera;
    await r.fulfill({ status: 404, body: '' });
  });
  await page.goto('/');

  const bolinha = page.getByRole('status', { name: 'Carregando' });
  await expect(bolinha).toBeVisible();

  responder();
  await expect(bolinha).toHaveCount(0);
});
