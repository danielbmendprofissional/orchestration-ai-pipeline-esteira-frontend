import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { comSessao } from './sessao-falsa';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const APP = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const ENTREGA = '019c0000-0000-7000-8000-000000000001';
const ID = `aprovar-etapa:${ENTREGA}:qa`;
const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });

const item = {
  id: ID, secao: 'decisoes', tipo: 'aprovar-etapa', titulo: 'Aprovar QA', referencia: 'Entrega #12', contexto: 'Valuto · 3 Fatias', evidencias: ['Gates verdes', '1 Exceção ativa'],
  aplicacao: APP, papel: 'Publicador', haMinutos: 125, link: `/aguardando#item=${ID}`, acoes: ['aprovar', 'reprovar'],
};
const entrega = { id: ENTREGA, fluxos: [{ id: 'f1', estado: 'em-andamento', etapas: [{ etapa: 'qa', estado: 'aguardando-aprovacao' }], fatias: [], permissoes: { podeAprovar: true, podeReprovar: true } }] };

/** API simulada: a caixa tem o item até a decisão; o POST de aprovar tira o item da lista, como a recarga real. */
async function comCaixa(page: Page) {
  const posts: string[] = [];
  let itens = [item];
  await comSessao(page);
  await page.route('**/features.json', (r) => json(r, 200, { A1: true, P1: true, E3: true, E3b: true }));
  await page.route('**/api/v1/aguardando/contagem', (r) => json(r, 200, { total: itens.length, decisoes: itens.length }));
  await page.route('**/api/v1/aguardando', (r) => json(r, 200, itens, { 'X-Page': '1', 'X-Page-Size': '100', 'X-Total-Count': String(itens.length), 'X-Total-Pages': '1' }));
  await page.route(`**/api/v1/entregas/${ENTREGA}`, (r) => json(r, 200, entrega));
  await page.route(`**/api/v1/entregas/${ENTREGA}/fluxos/f1/etapas/qa/aprovar`, (r) => {
    posts.push('aprovar');
    itens = [];
    return json(r, 200, {});
  });
  return posts;
}

const semViolacoes = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};

test.describe('[E3b] Folha de decisão', () => {
  test('o link do e-mail abre a folha sem decidir nada; foco preso, Esc fecha; axe na lista e na folha', { tag: '@E3b' }, async ({ page }) => {
    const posts = await comCaixa(page);
    await page.goto('/aguardando');
    await expect(page.getByRole('heading', { name: 'Decisões' })).toBeVisible();
    await semViolacoes(page);

    await page.goto(`/aguardando#item=${encodeURIComponent(ID).replace(/%3A/g, ':')}`);
    const folha = page.getByRole('dialog');
    await expect(page.getByTestId('folha-aprovar')).toBeVisible();
    await expect(folha).toContainText('Gates verdes');
    expect(posts).toEqual([]);
    await semViolacoes(page);

    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(folha).toBeHidden();
  });

  test('abaixo de 760 px o toque abre a folha; Aprovar chama a ação da tela da Entrega e a lista esvazia', { tag: '@E3b' }, async ({ page }) => {
    const posts = await comCaixa(page);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/aguardando');
    const gatilho = page.getByRole('link', { name: 'Aprovar QA' });
    await gatilho.click();
    await expect(page).toHaveURL(/\/aguardando$/);
    await expect(page.getByTestId('folha-aprovar')).toBeVisible();
    const reprovar = page.getByTestId('folha-reprovar');
    const aprovar = page.getByTestId('folha-aprovar');
    expect((await reprovar.boundingBox())!.x).toBeLessThan((await aprovar.boundingBox())!.x);
    await aprovar.click();
    await expect(page.getByTestId('aguardando-vazio')).toBeVisible();
    expect(posts).toEqual(['aprovar']);
  });

  test('link de decisão que já saiu da caixa mostra "Esta decisão já foi tomada"', { tag: '@E3b' }, async ({ page }) => {
    await comCaixa(page);
    await page.goto(`/aguardando#item=aprovar-etapa:${ENTREGA}:hml`);
    await expect(page.getByTestId('folha-ja-decidida')).toContainText('Esta decisão já foi tomada');
    await semViolacoes(page);
  });
});
