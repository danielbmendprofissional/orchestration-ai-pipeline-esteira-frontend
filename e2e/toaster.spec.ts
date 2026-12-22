import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { comSessao } from './sessao-falsa';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const ID = '019a0000-0000-7000-8000-0000000000e1';

test.describe('[X7] Toast visível e acessibilidade', () => {
  test('toast de erro visível passa no axe sem excluir o toaster', { tag: '@X7' }, async ({ page }) => {
    await comSessao(page);
    await page.route('**/features.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ E1b: true }) }));
    await page.route(`**/api/v1/entregas/${ID}`, (r) =>
      r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ errors: [{ code: 'erro.teste', message: 'Falha simulada do toast.', type: 'Conflict' }] }) }),
    );
    await page.goto(`/entregas/${ID}`);

    const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'Falha simulada do toast.' });
    await expect(toast).toBeVisible();
    // Espera a animação de entrada: no meio dela o contraste medido não é o da tela.
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    await expect(toast).toBeVisible();
    expect(violations).toEqual([]);
  });
});
