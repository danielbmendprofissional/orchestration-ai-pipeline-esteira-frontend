import { defineConfig, devices } from '@playwright/test';

// E2E + acessibilidade (ADR-0005: Playwright + axe-core, WCAG 2.1 AA).
// O E2E é isolado da máquina: servidor próprio, em porta própria (nunca um `ng serve` de desenvolvimento,
// que pode estar com código antigo), e proxy que não alcança API nenhuma (chamada sem mock falha).
// E2E_PORT troca a porta (ex.: duas suítes ao mesmo tempo).
const porta = process.env['E2E_PORT'] ?? '4310';
const url = `http://localhost:${porta}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: process.env['CI'] ? 'line' : 'list',
  use: {
    baseURL: url,
    trace: 'on-first-retry',
    // sem animação: o axe media o contraste de um toast ainda entrando e o teste falhava de vez em quando
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm start -- --port ${porta} --proxy-config e2e/proxy.conf.json`,
    url,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
