import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { comProvedorIndisponivel } from './sessao-falsa';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test.describe('provedor de login indisponível', () => {
  test('boot com refresh 503 abre /indisponivel e Tentar de novo volta ao shell', { tag: '@B4' }, async ({ page }) => {
    const api = await comProvedorIndisponivel(page);
    await page.goto('/');

    await page.waitForURL(/\/indisponivel\?returnUrl=%2F$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Serviço de login indisponível' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Principal' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeEnabled();
    await expect(page.getByRole('main').getByRole('status')).toContainText('ainda está indisponível');

    api.voltar();
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('a página não tem violação do axe e o botão é alcançável por teclado', { tag: '@B4' }, async ({ page }) => {
    await comProvedorIndisponivel(page);
    await page.goto('/indisponivel');

    await expect(page.getByRole('main').getByRole('status')).toContainText('O serviço de login está indisponível');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeFocused();

    const resultado = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(resultado.violations).toEqual([]);
  });
});
