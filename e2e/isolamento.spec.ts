import { expect, test } from '@playwright/test';

// X7, critério 4: o resultado do E2E não depende de API na 5105 nem de `ng serve` de dev na 4200.
test.describe('isolamento da máquina', () => {
  test('chamada sem mock não chega a API nenhuma', { tag: '@X7' }, async ({ request }) => {
    const resposta = await request.get('/api/v1/usuarios/me');

    // o proxy do E2E falha ao conectar; uma API na 5105 responderia 200 ou 401
    expect(resposta.status()).toBeGreaterThanOrEqual(500);
  });

  test('o servidor é próprio: fora da 4200 e sem reaproveitar um já aberto', { tag: '@X7' }, async ({ baseURL }, testInfo) => {
    expect(new URL(baseURL!).port).not.toBe('4200');
    expect(testInfo.config.webServer?.reuseExistingServer).toBe(false);
  });
});
