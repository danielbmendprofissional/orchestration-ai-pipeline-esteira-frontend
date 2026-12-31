import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import type { components } from '../src/app/core/api/esteira-api';
import { DEV, comSessao } from './sessao-falsa';

type Esquemas = components['schemas'];
type Detalhe = Required<Pick<Esquemas['ExcecaoDetalheDto'], 'id' | 'aplicacaoId' | 'aplicacaoNome' | 'chaveDoTipo' | 'achadoTitulo' | 'achadoFonte' | 'achadoSeveridade' | 'tipo' | 'ambientes' | 'validaAte' | 'motivo' | 'estado' | 'vencida' | 'vencendo' | 'origem' | 'pedidaPorNome' | 'pedidaEm' | 'autoaprovacao'>> & Esquemas['ExcecaoDetalheDto'];
type Pedido = Esquemas['PedirExcecaoRequest'];

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const PORTAL = { id: '019a0000-0000-7000-8000-000000000002', nome: 'Portal do Cliente' };
const ENTREGA_ID = '019a0000-0000-7000-8000-0000000000e1';
const AGORA = new Date();
const dataEm = (dias: number) => {
  const d = new Date(AGORA.getFullYear(), AGORA.getMonth(), AGORA.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const exc = (n: number, extra: Partial<Detalhe>): Detalhe => ({
  id: `019a0000-0000-7000-8000-${String(n).padStart(12, '0')}`, aplicacaoId: VALUTO.id, aplicacaoNome: VALUTO.nome, chaveDoTipo: `opengrep:regra-${n}`,
  achadoTitulo: `Achado ${n}`, achadoFonte: 'Opengrep', achadoRegraId: `regra-${n}`, achadoSeveridade: 'alta', tipo: 'falso-positivo', ambientes: ['qa', 'hml'],
  validaAte: dataEm(60), motivo: 'O arquivo é validado no gateway antes de chegar aqui.', estado: 'pendente', vencida: false, vencendo: false, origem: 'pedido',
  pedidaPorNome: 'Carla Mendes', pedidaEm: AGORA.toISOString(), autoaprovacao: false,
  ondeAparece: [{ entregaId: ENTREGA_ID, fluxoId: ENTREGA_ID, etapa: 'qa', recebidaEm: AGORA.toISOString() }], ...extra,
});

const semente = (): Detalhe[] => [
  exc(1, { achadoTitulo: 'Path traversal no upload', validaAte: dataEm(90) }),
  exc(2, { achadoTitulo: 'CVE crítica no Npgsql', achadoSeveridade: 'critica', aplicacaoId: PORTAL.id, aplicacaoNome: PORTAL.nome, tipo: 'risco-aceito', validaAte: dataEm(20) }),
  exc(3, { achadoTitulo: 'SQL montado com <script>alert(1)</script>', estado: 'ativa', vencendo: true, validaAte: dataEm(4), decididaPorNome: 'Daniel', decididaEm: AGORA.toISOString(), autoaprovacao: true, motivoDaDecisao: 'Único aprovador técnico disponível.' }),
  exc(4, { achadoTitulo: 'Deserialização insegura', estado: 'ativa', vencida: true, validaAte: dataEm(-8), achadoSeveridade: 'critica' }),
  exc(6, { achadoTitulo: 'Segredo no log', estado: 'ativa', validaAte: dataEm(120) }),
  exc(5, { achadoTitulo: 'XSS refletido', estado: 'reprovada', decididaPorNome: 'Carla Mendes', decididaEm: AGORA.toISOString(), motivoDaDecisao: 'Tem correção simples.' }),
  ...Array.from({ length: 12 }, (_, i) => exc(10 + i, { achadoTitulo: `Pendente extra ${i + 1}`, validaAte: dataEm(100 + i) })),
];

const json = (rota: Route, status: number, corpo?: unknown, headers: Record<string, string> = {}) =>
  rota.fulfill({ status, contentType: 'application/json', headers, body: corpo === undefined ? '' : JSON.stringify(corpo) });
const erro = (code: string) => ({ errors: [{ code, message: 'x', type: 'Failure' }] });
const grupoDe = (e: Detalhe): string[] => {
  if (e.estado === 'pendente') return ['pendentes', 'todas'];
  if (e.estado !== 'ativa') return ['encerradas', 'todas'];
  return [e.vencida ? 'vencidas' : e.vencendo ? 'vencendo' : '', e.vencida ? '' : 'ativas', 'todas'].filter(Boolean);
};

interface Cenario {
  excecoes?: Detalhe[];
  falhaNaLista?: boolean;
  permissoes?: Partial<Esquemas['PermissoesAplicacao']>;
  chamadas?: { metodo: string; url: URL; corpo: unknown }[];
}

/** API simulada das Exceções no contrato real: array puro + headers X-*, contagens, detalhe, ações e permissões por Aplicação. */
async function comExcecoes(page: Page, { excecoes = semente(), falhaNaLista = false, permissoes = {}, chamadas = [] }: Cenario = {}) {
  let falha = falhaNaLista;
  await page.route('**/features.json', (r) => json(r, 200, { E2b: true, X1: true }));
  await page.route('**/api/v1/aplicacoes**', (rota) => {
    const url = new URL(rota.request().url());
    if (url.pathname.endsWith('/permissoes')) {
      return json(rota, 200, {
        podeEditar: false, podeEditarCadastro: false, podeEditarPolitica: false, podeGerenciarPapeis: false, podeEditarTetoCusto: false,
        podePedirExcecao: true, podeDecidirExcecao: true, podeAceitarExcecaoEmLote: false, ...permissoes,
      } satisfies Esquemas['PermissoesAplicacao']);
    }
    return json(rota, 200, [VALUTO, PORTAL].map((a) => ({ ...a, sigla: a.nome.slice(0, 3).toUpperCase(), grupo: 'g', quantidadeProjetos: 1, ativa: true })), {
      'X-Total-Count': '2', 'X-Total-Pages': '1', 'X-Page': '1', 'X-Page-Size': '100',
    });
  });
  await page.route('**/api/v1/excecoes**', async (rota) => {
    const req = rota.request();
    const url = new URL(req.url());
    const corpo = req.postData() ? JSON.parse(req.postData()!) : null;
    chamadas.push({ metodo: req.method(), url, corpo });
    const caminho = url.pathname.replace('/api/v1/excecoes', '');
    const q = url.searchParams;
    const doEscopo = () =>
      excecoes
        .filter((e) => e.estado !== 'excluida')
        .filter((e) => !q.get('aplicacaoId') || e.aplicacaoId === q.get('aplicacaoId'))
        .filter((e) => !q.get('busca') || `${e.achadoTitulo} ${e.achadoRegraId}`.toLowerCase().includes(q.get('busca')!.toLowerCase()));

    if (req.method() === 'POST' && caminho === '') {
      const pedido = corpo as Pedido;
      const nova = exc(900 + excecoes.length, { achadoTitulo: `Pedido ${pedido.achado?.chaveDoTipo}`, tipo: pedido.tipo ?? 'falso-positivo', ambientes: pedido.ambientes ?? [], validaAte: pedido.validaAte ?? '', motivo: pedido.motivo ?? '', renovaId: pedido.renovaId, pedidaPorNome: DEV.nome });
      excecoes.unshift(nova);
      return json(rota, 201, nova);
    }
    if (req.method() === 'POST') {
      const [, id, acao] = caminho.split('/');
      const alvo = excecoes.find((e) => e.id === id);
      if (!alvo) return json(rota, 404, erro('excecao.nao-encontrada'));
      const motivo = (corpo as { motivo?: string | null } | null)?.motivo ?? undefined;
      const estado: Record<string, string> = { aprovar: 'ativa', reprovar: 'reprovada', revogar: 'revogada', cancelar: 'cancelada', excluir: 'excluida' };
      Object.assign(alvo, { estado: estado[acao], decididaPorNome: DEV.nome, decididaEm: AGORA.toISOString(), motivoDaDecisao: motivo });
      return json(rota, 200, alvo);
    }
    if (caminho === '/contagens') {
      const itens = doEscopo();
      const n = (g: string) => itens.filter((e) => grupoDe(e).includes(g)).length;
      return json(rota, 200, { pendentes: n('pendentes'), ativas: n('ativas'), vencendo: n('vencendo'), vencidas: n('vencidas'), encerradas: n('encerradas'), todas: itens.length } satisfies Esquemas['ContagensDeExcecaoDto']);
    }
    if (caminho !== '') {
      const achado = excecoes.find((e) => e.id === decodeURIComponent(caminho.slice(1)));
      return achado ? json(rota, 200, achado) : json(rota, 404, erro('excecao.nao-encontrada'));
    }
    if (falha) return json(rota, 500, erro('erro.interno'));
    const doGrupo = doEscopo().filter((e) => grupoDe(e).includes(q.get('grupo') ?? 'todas'));
    const tamanho = Number(req.headers()['x-page-size'] ?? 10);
    const pagina = Number(req.headers()['x-page'] ?? 1);
    return json(rota, 200, doGrupo.slice((pagina - 1) * tamanho, pagina * tamanho), {
      'X-Total-Count': String(doGrupo.length), 'X-Total-Pages': String(Math.ceil(doGrupo.length / tamanho)), 'X-Page': String(pagina), 'X-Page-Size': String(tamanho),
    });
  });
  return { consertar: () => { falha = false; } };
}

const semViolacoes = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
};

test.describe('@E2b Exceções', () => {
  test('lista com abas e contadores, filtro por Aplicação, busca e paginação; axe AA', { tag: '@E2b' }, async ({ page }) => {
    await comSessao(page, DEV);
    await comExcecoes(page);
    await page.goto('/excecoes');

    await expect(page.getByRole('heading', { name: 'Exceções', level: 1 })).toBeVisible();
    await expect(page.getByTestId('aba')).toHaveText([/Aguardando aprovação\s*14/, /Ativas\s*2/, /Vencendo\s*1/, /Vencidas\s*1/, /Encerradas\s*1/, /Todas\s*18/]);
    await expect(page.getByTestId('aba').first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('excecao')).toHaveCount(5);
    await expect(page.getByTestId('estado').first()).toHaveText('Aguardando aprovação');
    await semViolacoes(page);

    await page.getByRole('button', { name: 'Próxima página' }).click();
    await expect(page.getByTestId('excecao')).toHaveCount(5);

    await page.getByTestId('aba').nth(3).click();
    await expect(page).toHaveURL(/aba=vencidas/);
    await expect(page.getByTestId('excecao')).toHaveCount(1);
    await expect(page.getByTestId('estado')).toHaveText('Vencida · bloqueia de novo');
    await expect(page.getByTestId('excecao')).toContainText('venceu há 8 dias');

    await page.getByTestId('aba').nth(5).click();
    await page.getByTestId('filtro-aplicacao').click();
    await page.locator(`[data-testid="opcao-aplicacao"][value="${PORTAL.id}"]`).click();
    await expect(page).toHaveURL(/app=019a0000-0000-7000-8000-000000000002/);
    await expect(page.getByTestId('excecao')).toHaveCount(1);
    await expect(page.getByTestId('aba').last()).toHaveText(/Todas\s*1/);

    await page.getByTestId('filtro-aplicacao').click();
    await page.getByRole('button', { name: 'Limpar seleção' }).click();
    await page.getByTestId('filtro-busca').fill('npgsql');
    await expect(page).toHaveURL(/q=npgsql/);
    await expect(page.getByTestId('excecao')).toHaveCount(1);
    await expect(page.getByTestId('excecao')).toContainText('CVE crítica no Npgsql');
  });

  test('o menu tem "Exceções" atrás do flag E2b', { tag: '@E2b' }, async ({ page }) => {
    await comSessao(page);
    await comExcecoes(page);
    await page.goto('/');

    await page.getByRole('link', { name: 'Exceções' }).click();
    await expect(page).toHaveURL(/\/excecoes$/);
  });

  test('gaveta: Achado, validade, onde aparece e ver na auditoria; título hostil é texto; axe AA; Esc fecha', { tag: '@E2b' }, async ({ page }) => {
    const dialogos: string[] = [];
    page.on('dialog', (d) => { dialogos.push(d.message()); void d.dismiss(); });
    await comSessao(page);
    await comExcecoes(page);
    await page.goto('/excecoes?aba=vencendo');
    await page.getByTestId('excecao').first().click();

    const gaveta = page.getByTestId('gaveta');
    await expect(gaveta).toBeVisible();
    await expect(page).toHaveURL(/\/excecoes\/019a0000-0000-7000-8000-000000000003\?aba=vencendo$/);
    await expect(gaveta.getByTestId('titulo')).toHaveText('SQL montado com <script>alert(1)</script>');
    await expect(gaveta).toContainText('Vence em 4 dias');
    await expect(gaveta).toContainText('autoaprovação');
    await expect(gaveta).toContainText('Único aprovador técnico disponível.');
    await expect(gaveta.getByTestId('onde')).toHaveAttribute('href', `/entregas/${ENTREGA_ID}`);
    await expect(gaveta.getByTestId('ver-auditoria')).toHaveAttribute('href', /^\/auditoria\?.*cat=excecao/);
    await semViolacoes(page);
    expect(dialogos).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(gaveta).toHaveCount(0);
    await expect(page).toHaveURL(/\/excecoes\?aba=vencendo$/);
  });

  test('aprovar na lista: sem motivo, a lista e os contadores se atualizam e a Exceção vira ativa', { tag: '@E2b' }, async ({ page }) => {
    const chamadas: NonNullable<Cenario['chamadas']> = [];
    await comSessao(page);
    await comExcecoes(page, { chamadas });
    await page.goto('/excecoes');
    await page.getByTestId('excecao').first().click();

    const gaveta = page.getByTestId('gaveta');
    await expect(gaveta.getByTestId('acao-aprovar')).toBeVisible();
    await expect(gaveta.getByTestId('acao-cancelar')).toHaveCount(0);
    await gaveta.getByTestId('acao-aprovar').click();

    await expect(gaveta.getByTestId('estado')).toHaveText('Ativa');
    expect(chamadas.find((c) => c.metodo === 'POST' && c.url.pathname.endsWith('/aprovar'))?.corpo).toEqual({ motivo: null });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('aba').first()).toHaveText(/Aguardando aprovação\s*13/);
    await expect(page.getByTestId('aba').nth(1)).toHaveText(/Ativas\s*3/);
  });

  test('reprovar pede motivo (mínimo 10 caracteres) antes de confirmar', { tag: '@E2b' }, async ({ page }) => {
    const chamadas: NonNullable<Cenario['chamadas']> = [];
    await comSessao(page);
    await comExcecoes(page, { chamadas });
    await page.goto('/excecoes');
    await page.getByTestId('excecao').first().click();

    const gaveta = page.getByTestId('gaveta');
    await gaveta.getByTestId('acao-reprovar').click();
    const confirmar = gaveta.getByTestId('motivo-confirmar');
    await expect(confirmar).toBeDisabled();
    await expect(confirmar).toHaveAttribute('title', 'Escreva o motivo (mín. 10 caracteres)');
    await semViolacoes(page);

    await gaveta.getByTestId('motivo-campo').fill('curto');
    await expect(confirmar).toBeDisabled();
    await gaveta.getByTestId('motivo-campo').fill('Tem correção simples: escapar o termo.');
    await confirmar.click();

    await expect(gaveta.getByTestId('estado')).toHaveText('Reprovada');
    await expect(gaveta).toContainText('Tem correção simples: escapar o termo.');
    expect(chamadas.find((c) => c.url.pathname.endsWith('/reprovar'))?.corpo).toEqual({ motivo: 'Tem correção simples: escapar o termo.' });
  });

  test('quem só pode pedir não vê Aprovar, Reprovar nem Revogar; vê Renovar', { tag: '@E2b' }, async ({ page }) => {
    await comSessao(page);
    await comExcecoes(page, { permissoes: { podeDecidirExcecao: false } });
    await page.goto('/excecoes?aba=ativas');
    await page.getByTestId('excecao').first().click();

    const gaveta = page.getByTestId('gaveta');
    await expect(gaveta.getByTestId('acao-renovar')).toBeVisible();
    for (const id of ['acao-aprovar', 'acao-reprovar', 'acao-revogar']) await expect(gaveta.getByTestId(id)).toHaveCount(0);
  });

  test('renovar abre o pedido preenchido; atalhos de prazo, contador e botão que diz o que falta; envia no contrato; axe AA', { tag: '@E2b' }, async ({ page }) => {
    const chamadas: NonNullable<Cenario['chamadas']> = [];
    await comSessao(page);
    await comExcecoes(page, { chamadas });
    await page.goto('/excecoes?aba=vencidas');
    await page.getByTestId('excecao').first().click();
    await page.getByTestId('gaveta').getByTestId('acao-renovar').click();

    const pedido = page.getByTestId('pedido');
    await expect(pedido).toBeVisible();
    await expect(pedido).toContainText('renovação');
    await expect(pedido).toContainText('Deserialização insegura');
    await expect(pedido).toContainText('Até ser aprovada por outra pessoa, o achado continua bloqueando.');
    await expect(pedido.getByTestId('enviar')).toBeDisabled();
    await expect(pedido.getByTestId('enviar')).toHaveAttribute('title', 'Falta: escreva o motivo');
    await semViolacoes(page);

    await pedido.getByTestId('atalho').filter({ hasText: '30 dias' }).click();
    await expect(pedido.getByTestId('validade')).toHaveValue(dataEm(30));
    await expect(pedido.getByTestId('validade-aviso')).toContainText('vence em 30 dias; depois disso o achado volta a bloquear');
    await pedido.getByTestId('motivo').fill('curto');
    await expect(pedido.getByTestId('motivo-contador')).toContainText('15 caracteres a mais, no mínimo');
    await pedido.getByTestId('motivo').fill('A correção sai na próxima versão do pacote.');
    await pedido.getByTestId('enviar').click();

    await expect(pedido).toHaveCount(0);
    await expect(page).toHaveURL(/\/excecoes$/);
    const enviado = chamadas.find((c) => c.metodo === 'POST' && c.url.pathname === '/api/v1/excecoes')?.corpo as Pedido;
    expect(enviado).toMatchObject({
      aplicacaoId: VALUTO.id, achado: { chaveDoTipo: 'opengrep:regra-4' }, tipo: 'falso-positivo', ambientes: ['qa', 'hml'], validaAte: dataEm(30),
      motivo: 'A correção sai na próxima versão do pacote.', renovaId: '019a0000-0000-7000-8000-000000000004',
    });
    await expect(page.getByTestId('excecao').first()).toContainText('Aguardando aprovação');
  });

  test('sem Exceção: estado vazio com ícone e texto; axe AA', { tag: '@E2b' }, async ({ page }) => {
    await comSessao(page);
    await comExcecoes(page, { excecoes: [] });
    await page.goto('/excecoes');

    await expect(page.getByTestId('vazio')).toContainText('Nenhuma exceção aguardando aprovação');
    await semViolacoes(page);
  });

  test('falha de rede na lista: erro com "Tentar de novo", e não o vazio; depois de consertar, a lista volta', { tag: '@E2b' }, async ({ page }) => {
    await comSessao(page);
    const api = await comExcecoes(page, { falhaNaLista: true });
    await page.goto('/excecoes');

    await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível carregar as exceções.' })).toBeVisible();
    await expect(page.getByTestId('vazio')).toHaveCount(0);
    await semViolacoes(page);

    api.consertar();
    await page.getByTestId('tentar-de-novo').click();
    await expect(page.getByTestId('excecao')).toHaveCount(5);
  });

  test('no estreito a lista vira cartão: sem rolagem horizontal, com a cadeia longa quebrada; axe AA', { tag: '@E2b' }, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await comSessao(page);
    await comExcecoes(page, { excecoes: [exc(1, { achadoTitulo: 'x'.repeat(240), pedidaPorNome: 'y'.repeat(120) })] });
    await page.goto('/excecoes');

    await expect(page.getByTestId('excecao')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await semViolacoes(page);
  });

  test('cadeado: travada só lê; destravada seleciona e exclui várias com motivo; axe AA', { tag: '@E2b' }, async ({ page }) => {
    const chamadas: NonNullable<Cenario['chamadas']> = [];
    await comSessao(page, DEV);
    await comExcecoes(page, { chamadas });
    await page.goto('/excecoes');
    await expect(page.getByTestId('excecao')).toHaveCount(5);
    await expect(page.getByTestId('marcar')).toHaveCount(0);
    await expect(page.getByTestId('barra-do-lote')).toHaveCount(0);

    await page.getByTestId('cadeado').click();
    await expect(page.getByTestId('cadeado')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('excluir-selecionadas')).toBeDisabled();
    await page.getByTestId('marcar-todas').check();
    await expect(page.getByTestId('barra-do-lote')).toContainText('5 selecionadas');
    await semViolacoes(page);

    await page.getByTestId('excluir-selecionadas').click();
    await expect(page.getByTestId('lote-confirmar')).toBeDisabled();
    await page.getByTestId('lote-motivo').fill('regra desligada na ferramenta');
    await semViolacoes(page);
    await page.getByTestId('lote-confirmar').click();
    await expect(page.getByTestId('lote-resultado')).toHaveCount(5);
    await page.getByTestId('lote-entendi').click();

    await expect(page.getByTestId('aba').last()).toHaveText(/Todas\s*13/);
    const envios = chamadas.filter((c) => c.metodo === 'POST');
    expect(envios).toHaveLength(5);
    expect(envios.every((c) => c.url.pathname.endsWith('/excluir'))).toBe(true);
    expect(envios[0].corpo).toEqual({ motivo: 'regra desligada na ferramenta' });
  });

  test('Editar abre a gaveta lateral com Renovar ou Revogar; revogar vale para as ativas', { tag: '@E2b' }, async ({ page }) => {
    const chamadas: NonNullable<Cenario['chamadas']> = [];
    await comSessao(page, DEV);
    await comExcecoes(page, { chamadas });
    await page.goto('/excecoes?aba=ativas');
    await page.getByTestId('cadeado').click();
    await page.getByTestId('marcar-todas').check();
    await page.getByTestId('editar-selecionadas').click();
    await expect(page.getByTestId('lote-renovar')).toBeChecked();
    await semViolacoes(page);
    await page.getByTestId('lote-revogar').check();
    await page.getByTestId('lote-motivo').fill('o problema foi corrigido');
    await page.getByTestId('lote-confirmar').click();
    await expect(page.getByTestId('lote-resultado').first()).toContainText('feito');
    expect(chamadas.filter((c) => c.metodo === 'POST').every((c) => c.url.pathname.endsWith('/revogar'))).toBe(true);
  });

  test('sem poder decidir, as caixas ficam desativadas', { tag: '@E2b' }, async ({ page }) => {
    await comSessao(page, DEV);
    await comExcecoes(page, { permissoes: { podeDecidirExcecao: false } });
    await page.goto('/excecoes');
    await page.getByTestId('cadeado').click();
    await expect(page.getByTestId('marcar').first()).toBeDisabled();
    await expect(page.getByTestId('excluir-selecionadas')).toBeDisabled();
  });
});
