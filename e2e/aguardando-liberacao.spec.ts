import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
type Fatia = Esquemas['FatiaDoPainelDto'];
type Liberacao = NonNullable<Fatia['liberacao']>;
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto', sigla: 'VLT' };
const ENTREGA = '019c0000-0000-7000-8000-000000000001';

const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });

const lib = (parcial: Partial<Liberacao> = {}): Liberacao => ({ estado: 'aguardando', idadeDias: 3, liberadaDepois: false, decididaPor: null, excluidaPor: null, motivoExclusao: null, entregaId: ENTREGA, ...parcial });
const linha = (codigo: string, titulo: string, repositorios: string[], liberacao: Liberacao, pode = true): Fatia => ({
  aplicacaoId: VALUTO.id, aplicacao: VALUTO.nome, sigla: VALUTO.sigla, codigo, titulo, estado: liberacao.estado === 'aguardando' ? 'aguardando-liberacao' : liberacao.estado === 'excluida' ? 'excluida' : 'liberada',
  progresso: null, emCorrecao: false, formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios, specDisponivel: true,
  liberacao, permissoes: { podeLiberar: pode, podeExcluir: pode },
});

/** API simulada do Painel com as abas da E7b; Liberar e Excluir mexem na lista em memória, como a recarga real. */
async function comMenu(page: Page, fatias: Fatia[]) {
  const posts: { url: string; corpo: unknown }[] = [];
  await comSessao(page);
  await page.route('**/features.json', (r) => json(r, 200, { A1: true, P1: true, E7b: true }));
  // a gaveta Liberar pergunta à Entrega de origem se será autoaprovação
  await page.route('**/api/v1/entregas/*', (r) => json(r, 200, { fluxos: [] }));
  await page.route('**/api/v1/fatias**', (rota) => {
    const aba = new URL(rota.request().url()).searchParams.get('aba') ?? 'todas';
    const doEstado = (f: Fatia) => f.liberacao?.estado;
    const itens = fatias.filter((f) => (aba === 'aguardando' ? doEstado(f) === 'aguardando' : aba === 'liberadas' ? ['liberando', 'liberada', 'falha-ao-liberar'].includes(doEstado(f) ?? '') : aba === 'todas'));
    const geradoEm = new Date().toISOString();
    const corpo: Esquemas['PainelListaDto'] = {
      itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [],
      aplicacoes: [{ ...VALUTO, geradoEm, desatualizado: false }], geradoEm, desatualizado: false,
    };
    return json(rota, 200, corpo, { 'X-Page': '1', 'X-Page-Size': '20' });
  });
  await page.route(/\/api\/v1\/aplicacoes\/[^/]+\/fatias\/[^/]+\/(liberar|excluir)$/, (rota) => {
    const partes = new URL(rota.request().url()).pathname.split('/');
    const [codigo, acao] = [decodeURIComponent(partes[6]), partes[7]];
    const corpo = rota.request().postDataJSON();
    posts.push({ url: `${codigo}/${acao}`, corpo });
    const f = fatias.find((x) => x.codigo === codigo)!;
    if (acao === 'liberar') {
      f.estado = 'liberada';
      f.liberacao = lib({ estado: 'liberando', liberadaDepois: true, decididaPor: 'Você' });
      f.permissoes = { podeLiberar: false, podeExcluir: false };
      return json(rota, 202, { codigoFatia: codigo, estado: 'liberando' });
    }
    f.estado = 'excluida';
    f.liberacao = lib({ estado: 'excluida', excluidaPor: 'Você', motivoExclusao: corpo.motivo });
    f.permissoes = { podeLiberar: false, podeExcluir: false };
    return json(rota, 200, { codigoFatia: codigo, estado: 'excluida' });
  });
  return posts;
}

const semViolacoes = async (page: Page) => {
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};

/** A tabela é resumida: progresso, decisões e liberação ficam na gaveta da Fatia. */
async function abrirFatia(page: Page, codigo: string) {
  await page.getByLabel(`Abrir ${codigo}`, { exact: true }).click();
  await expect(page.getByTestId('gaveta')).toBeVisible();
}
const fecharFatia = async (page: Page) => {
  await page.getByTestId('gaveta-fechar').click();
  await expect(page.getByTestId('gaveta')).toHaveCount(0);
};

test.describe('[E7b] Aguardando liberação', () => {
  test('Aprovador de negócio: abre a aba, libera uma Fatia e exclui outra, com axe nas gavetas', { tag: '@E7b' }, async ({ page }) => {
    const posts = await comMenu(page, [
      linha('Q1', 'Exportação em CSV', ['api'], lib()),
      linha('Q2', 'Filtro avançado de extrato', ['api', 'frontend'], lib({ idadeDias: 12 })),
      linha('Q3', 'Tema escuro', ['frontend'], lib({ idadeDias: 41 })),
    ]);
    await page.goto('/fatias');
    await expect(page.getByRole('tab', { name: /Aguardando liberação\s*3/ })).toBeVisible();
    await page.getByRole('tab', { name: /Aguardando liberação/ }).click();
    await expect(page.getByTestId('fatia-linha')).toHaveCount(3);
    await abrirFatia(page, 'Q3');
    await expect(page.getByTestId('fatia-idade')).toContainText('há 41 dias');
    await fecharFatia(page);
    await semViolacoes(page);

    // Liberar Q2 (api + frontend): aviso, ordem e axe.
    await abrirFatia(page, 'Q2');
    await page.getByLabel('Liberar Q2', { exact: true }).click();
    await expect(page.getByTestId('liberar-depois-titulo')).toBeFocused();
    await expect(page.getByTestId('liberar-depois-aviso')).toContainText('não roda smoke nem ZAP');
    await expect(page.getByTestId('liberar-depois-ordem')).toContainText('liga a API e depois o front');
    await semViolacoes(page);
    await page.getByTestId('liberar-depois-confirmar').click();
    await expect(page.getByTestId('liberar-depois-gaveta')).toHaveCount(0);
    expect(posts[0].url).toBe('Q2/liberar');
    // quem liga é uma pipeline: a tela vai para a Entrega, já na Liberação
    await expect(page).toHaveURL(/\/entregas\/[^/]+\?ver=liberacao$/);
    await page.goBack();
    await page.getByRole('tab', { name: /Aguardando liberação/ }).click();
    await expect(page.getByTestId('fatia-linha')).toHaveCount(2);
    await expect(page.getByRole('tab', { name: /Aguardando liberação\s*2/ })).toBeVisible();

    // Excluir Q3: o botão só habilita com motivo válido.
    await abrirFatia(page, 'Q3');
    await page.getByLabel('Excluir Q3', { exact: true }).click();
    await expect(page.getByTestId('excluir-confirmar')).toBeDisabled();
    await page.getByLabel('Motivo').fill('Escopo cancelado pela área de negócio.');
    await expect(page.getByTestId('excluir-confirmar')).toBeEnabled();
    await semViolacoes(page);
    await page.getByTestId('excluir-confirmar').click();
    await expect(page.getByTestId('excluir-gaveta')).toHaveCount(0);
    expect(posts[1]).toEqual({ url: 'Q3/excluir', corpo: { motivo: 'Escopo cancelado pela área de negócio.' } });
    await expect(page.getByTestId('fatia-linha')).toHaveCount(1);

    // A Fatia liberada aparece em Liberadas, só leitura.
    await page.getByRole('tab', { name: 'Liberadas' }).click();
    await expect(page.getByTestId('fatia-linha')).toHaveCount(1);
    await expect(page.getByTestId('fatia-linha').getByTestId('estado-badge')).toContainText('Liberando');
    await page.getByTestId('fatia-abrir').click();
    await expect(page.getByTestId('liberada-depois')).toContainText('sem smoke nem ZAP');
    await expect(page.getByTestId('liberar-depois')).toHaveCount(0);
  });

  test('Esc fecha a gaveta Liberar sem enviar nada', { tag: '@E7b' }, async ({ page }) => {
    const posts = await comMenu(page, [linha('Q1', 'Exportação em CSV', ['api'], lib())]);
    await page.goto('/fatias');
    await page.getByRole('tab', { name: /Aguardando liberação/ }).click();
    await abrirFatia(page, 'Q1');
    await page.getByLabel('Liberar Q1', { exact: true }).click();
    await expect(page.getByTestId('liberar-depois-gaveta')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('liberar-depois-gaveta')).toHaveCount(0);
    expect(posts).toEqual([]);
  });

  test('sem permissão: a linha é só leitura, sem botões', { tag: '@E7b' }, async ({ page }) => {
    await comMenu(page, [linha('Q4', 'Relatório mensal', ['api'], lib({ idadeDias: 5 }), false)]);
    await page.goto('/fatias');
    await page.getByRole('tab', { name: /Aguardando liberação/ }).click();
    await expect(page.getByTestId('fatia-linha')).toHaveCount(1);
    await abrirFatia(page, 'Q4');
    await expect(page.getByTestId('fatia-idade')).toContainText('há 5 dias');
    await expect(page.getByTestId('liberar-depois')).toHaveCount(0);
    await expect(page.getByTestId('excluir-fatia')).toHaveCount(0);
    await semViolacoes(page);
  });

  test('flag E7b desligada: sem as abas novas', { tag: '@E7b' }, async ({ page }) => {
    await comMenu(page, []);
    await page.route('**/features.json', (r) => json(r, 200, { A1: true, P1: true }));
    await page.goto('/fatias');
    await expect(page.getByRole('tab', { name: 'Todas' })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Aguardando liberação/ })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Liberadas' })).toHaveCount(0);
  });
});

test.describe('[ADR-0029] Desligar pela gaveta da Fatia', () => {
  test('o pop-up abre por cima da gaveta; Cancelar e Esc voltam para ela; Desligar leva à Entrega', { tag: '@E7b' }, async ({ page }) => {
    const fatia = linha('Q9', 'Mensagem da API', ['api', 'frontend'], lib({ estado: 'liberada' }));
    fatia.estado = 'liberada';
    await comMenu(page, [fatia]);
    const desligados: unknown[] = [];
    await page.route(/\/api\/v1\/aplicacoes\/[^/]+\/fatias\/[^/]+\/flag(\/desligar)?$/, (rota) => {
      if (rota.request().method() === 'POST') {
        desligados.push(rota.request().postDataJSON());
        return json(rota, 202, {});
      }
      return json(rota, 200, { podeDesligar: true, projetos: [{ projetoId: 'p-api', nome: 'contracts-api', stack: 'api', ligado: true }, { projetoId: 'p-web', nome: 'contracts-web', stack: 'front', ligado: true }] });
    });
    await page.goto('/fatias');
    await page.getByRole('tab', { name: 'Liberadas' }).click();
    await abrirFatia(page, 'Q9');

    await page.getByTestId('desligar-flag').click();
    await expect(page.getByTestId('desligar-dialogo')).toBeVisible();
    await expect(page.getByTestId('gaveta')).toBeVisible();
    await semViolacoes(page);
    // clicar e digitar no pop-up não fecha a gaveta
    await page.getByTestId('desligar-projeto').first().check();
    await page.getByTestId('desligar-motivo').fill('erro na API em produção');
    await expect(page.getByTestId('gaveta')).toBeVisible();

    await page.getByTestId('desligar-cancelar').click();
    await expect(page.getByTestId('desligar-dialogo')).toHaveCount(0);
    await expect(page.getByTestId('gaveta')).toBeVisible();

    // Esc fecha só o pop-up
    await page.getByTestId('desligar-flag').click();
    await expect(page.getByTestId('desligar-dialogo')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('desligar-dialogo')).toHaveCount(0);
    await expect(page.getByTestId('gaveta')).toBeVisible();

    await page.getByTestId('desligar-flag').click();
    await page.getByTestId('desligar-projeto').first().check();
    await page.getByTestId('desligar-motivo').fill('erro na API em produção');
    await page.getByTestId('desligar-confirmar').click();
    await expect(page.getByTestId('desligar-dialogo')).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/entregas/${fatia.liberacao!.entregaId}\\?ver=liberacao$`));
    expect(desligados).toEqual([{ motivo: 'erro na API em produção', projetoId: 'p-api' }]);
  });

  test('link direto abre a gaveta da Fatia, e ela leva à Entrega', { tag: '@E7b' }, async ({ page }) => {
    const fatia = linha('Q9', 'Mensagem da API', ['api'], lib({ estado: 'liberada' }));
    fatia.estado = 'liberada';
    await comMenu(page, [fatia]);
    await page.goto(`/fatias?aplicacao=${fatia.aplicacaoId}&fatia=Q9`);
    await expect(page.getByTestId('gaveta')).toContainText('Mensagem da API');
    await semViolacoes(page);
    await page.getByTestId('gaveta-entrega').click();
    await expect(page).toHaveURL(new RegExp(`/entregas/${fatia.liberacao!.entregaId}$`));
    await expect(page.getByTestId('gaveta')).toHaveCount(0);
  });
});
