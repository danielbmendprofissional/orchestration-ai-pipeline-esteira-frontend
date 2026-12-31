import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AcoesDaExcecao } from '../excecoes.apresentacao';
import type { ExcecaoDetalhe } from '../excecoes.tipos';
import { ExcecaoGavetaComponent } from './excecao-gaveta.component';

const HOJE = new Date(2026, 10, 28, 12, 0, 0);
const NADA: AcoesDaExcecao = { aprovar: false, reprovar: false, cancelar: false, revogar: false, renovar: false, autoaprovacao: false };

const detalhe = (extra: Partial<ExcecaoDetalhe> = {}): ExcecaoDetalhe => ({
  id: 'x1', aplicacaoId: 'a1', aplicacaoNome: 'Valuto', chaveDoTipo: 'opengrep:sqli', achadoTitulo: 'SQL montado', achadoFonte: 'Opengrep',
  achadoRegraId: 'csharp.sqli', achadoSeveridade: 'alta', tipo: 'risco-aceito', ambientes: ['qa', 'hml'], validaAte: '2027-01-20',
  motivo: 'O nome do arquivo é gerado pelo servidor', estado: 'pendente', vencida: false, vencendo: false, origem: 'pedido', pedidaPorNome: 'Carla Mendes',
  pedidaEm: '2026-11-01T13:00:00Z', autoaprovacao: false,
  ondeAparece: [{ entregaId: 'e1', fluxoId: 'f1', etapa: 'qa', recebidaEm: '2026-11-20T10:00:00Z' }], ...extra,
});

describe('[E2b] ExcecaoGavetaComponent', () => {
  let fixture: ComponentFixture<ExcecaoGavetaComponent>;
  const saidas = {
    fechar: vi.fn(), tentarDeNovo: vi.fn(), aprovar: vi.fn(), reprovar: vi.fn(), revogar: vi.fn(), cancelar: vi.fn(), renovar: vi.fn(),
  };

  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(ExcecaoGavetaComponent);
    for (const [k, v] of Object.entries({
      aberta: true, detalhe: detalhe(), carregando: false, naoEncontrado: false, falhou: false, acoes: NADA, executando: false, falhouAcao: false, hoje: HOJE, ...entradas,
    })) fixture.componentRef.setInput(k, v);
    for (const [nome, fn] of Object.entries(saidas)) (fixture.componentInstance as unknown as Record<string, { subscribe: (f: (v?: unknown) => void) => void }>)[nome].subscribe((v) => fn(v));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const painel = () => document.querySelector<HTMLElement>('[data-testid="gaveta"]')!;
  const botao = (id: string) => painel().querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
  const digitar = async (texto: string) => {
    const campo = painel().querySelector<HTMLTextAreaElement>('[data-testid="motivo-campo"]')!;
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(() => Object.values(saidas).forEach((f) => f.mockClear()));
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('mostra onde está no código: arquivo, linha, projeto e trecho', async () => {
    await montar({ detalhe: detalhe({ locais: [{ projeto: 'valuto-api', arquivo: 'src/Repo.cs', linha: 42, trecho: 'var sql = "a" + id;', descricao: null }] }) });

    const local = painel().querySelector<HTMLElement>('[data-testid="local"]')!.textContent!;
    expect(local).toContain('src/Repo.cs:42');
    expect(local).toContain('valuto-api');
    expect(local).toContain('var sql = "a" + id;');
  });

  it('é um diálogo com Achado, tipo, Ambientes, validade, quem pediu e o motivo', async () => {
    await montar();

    expect(painel().closest('[role="dialog"]')).not.toBeNull();
    const t = painel().textContent!.replace(/\s+/g, ' ');
    expect(t).toContain('SQL montado');
    expect(t).toContain('Opengrep');
    expect(t).toContain('csharp.sqli');
    expect(t).toContain('Alta');
    expect(t).toContain('Valuto');
    expect(t).toContain('Risco aceito');
    expect(t).toContain('QA');
    expect(t).toContain('pedida até 20/01/2027');
    expect(t).toContain('Carla Mendes');
    expect(t).toContain('O nome do arquivo é gerado pelo servidor');
    expect(t).toContain('Aguardando aprovação');
    expect(painel().querySelector('[data-testid="estado"] ng-icon')).not.toBeNull();
  });

  it('mostra quem decidiu, com o motivo da decisão rotulado pelo estado, e a marca de autoaprovação', async () => {
    await montar({
      detalhe: detalhe({ estado: 'ativa', decididaPorNome: 'Daniel', decididaEm: '2026-11-02T10:00:00Z', autoaprovacao: true, motivoDaDecisao: 'único aprovador disponível' }),
    });
    let t = painel().textContent!.replace(/\s+/g, ' ');
    expect(t).toContain('Aprovada por');
    expect(t).toContain('Daniel');
    expect(t).toContain('autoaprovação');
    expect(t).toContain('Motivo da autoaprovação');
    expect(t).toContain('único aprovador disponível');

    await montar({ detalhe: detalhe({ estado: 'reprovada', decididaPorNome: 'Carla', decididaEm: '2026-11-02T10:00:00Z', motivoDaDecisao: 'tem correção simples' }) });
    t = painel().textContent!.replace(/\s+/g, ' ');
    expect(t).toContain('Reprovada por');
    expect(t).toContain('Motivo da reprovação');

    await montar({ detalhe: detalhe({ estado: 'revogada', decididaPorNome: 'Bruno', decididaEm: '2026-11-02T10:00:00Z', motivoDaDecisao: 'corrigido na v4' }) });
    t = painel().textContent!.replace(/\s+/g, ' ');
    expect(t).toContain('Revogada por');
    expect(t).toContain('Motivo da revogação');
  });

  it('"Onde o achado aparece" liga à Entrega e há o link "ver na auditoria" com a Aplicação e o tipo do Achado', async () => {
    await montar();

    const onde = painel().querySelector<HTMLAnchorElement>('[data-testid="onde"]')!;
    expect(onde.getAttribute('href')).toBe('/entregas/e1');
    expect(onde.textContent).toContain('QA');
    const auditoria = painel().querySelector<HTMLAnchorElement>('[data-testid="ver-auditoria"]')!;
    const url = new URL(auditoria.getAttribute('href')!, 'http://x');
    expect(url.pathname).toBe('/auditoria');
    expect(Object.fromEntries(url.searchParams)).toEqual({ app: 'a1', cat: 'excecao', objeto: 'opengrep:sqli', periodo: 'tudo' });
  });

  it('sem ocorrência conhecida, diz isso em vez de deixar a seção vazia', async () => {
    await montar({ detalhe: detalhe({ ondeAparece: [] }) });

    expect(painel().textContent).toContain('Nenhuma ocorrência recente');
  });

  it('só as ações permitidas aparecem; o resto não existe no DOM', async () => {
    await montar({ acoes: { ...NADA, aprovar: true, reprovar: true } });

    expect(botao('acao-aprovar')).not.toBeNull();
    expect(botao('acao-reprovar')).not.toBeNull();
    for (const id of ['acao-cancelar', 'acao-revogar', 'acao-renovar']) expect(botao(id)).toBeNull();
    expect(painel().textContent).not.toContain('Revogar');

    await montar({ acoes: NADA });
    expect(painel().querySelectorAll('[data-testid^="acao-"]')).toHaveLength(0);
  });

  it('Aprovar de outra pessoa confirma direto, sem pedir motivo', async () => {
    await montar({ acoes: { ...NADA, aprovar: true } });

    botao('acao-aprovar')!.click();

    expect(saidas.aprovar).toHaveBeenCalledWith(undefined);
    expect(painel().querySelector('[data-testid="motivo-campo"]')).toBeNull();
  });

  it('autoaprovação pede o motivo (≥ 10) antes de confirmar', async () => {
    await montar({ acoes: { ...NADA, aprovar: true, autoaprovacao: true } });

    botao('acao-aprovar')!.click();
    fixture.detectChanges();
    expect(saidas.aprovar).not.toHaveBeenCalled();
    expect(painel().textContent).toContain('Motivo da autoaprovação');
    expect(botao('motivo-confirmar')!.disabled).toBe(true);
    expect(botao('motivo-confirmar')!.getAttribute('title')).toBe('Escreva o motivo (mín. 10 caracteres)');

    await digitar('curto');
    expect(botao('motivo-confirmar')!.disabled).toBe(true);
    await digitar('  único aprovador disponível  ');
    expect(botao('motivo-confirmar')!.disabled).toBe(false);

    botao('motivo-confirmar')!.click();
    expect(saidas.aprovar).toHaveBeenCalledWith('único aprovador disponível');
  });

  it.each([
    ['reprovar', 'Motivo da reprovação', 'Confirmar reprovação'],
    ['revogar', 'Motivo da revogação', 'Confirmar revogação'],
  ] as const)('%s pede o motivo, deixa voltar e só confirma com 10 caracteres ou mais', async (acao, rotulo, confirmar) => {
    await montar({ acoes: { ...NADA, [acao]: true } });

    botao(`acao-${acao}`)!.click();
    fixture.detectChanges();
    expect(painel().textContent).toContain(rotulo);
    expect(botao('motivo-confirmar')!.textContent).toContain(confirmar);
    expect(botao(`acao-${acao}`)).toBeNull();

    botao('motivo-voltar')!.click();
    fixture.detectChanges();
    expect(painel().querySelector('[data-testid="motivo-campo"]')).toBeNull();
    expect(botao(`acao-${acao}`)).not.toBeNull();

    botao(`acao-${acao}`)!.click();
    fixture.detectChanges();
    await digitar('123456789');
    expect(botao('motivo-confirmar')!.disabled).toBe(true);
    await digitar('1234567890');
    botao('motivo-confirmar')!.click();
    expect(saidas[acao]).toHaveBeenCalledWith('1234567890');
  });

  it('Cancelar pedido e Renovar emitem direto', async () => {
    await montar({ acoes: { ...NADA, cancelar: true, renovar: true } });

    botao('acao-cancelar')!.click();
    botao('acao-renovar')!.click();

    expect(saidas.cancelar).toHaveBeenCalledTimes(1);
    expect(saidas.renovar).toHaveBeenCalledTimes(1);
  });

  it('com uma ação em andamento os botões ficam desabilitados', async () => {
    await montar({ acoes: { ...NADA, aprovar: true, reprovar: true }, executando: true });

    expect(botao('acao-aprovar')!.disabled).toBe(true);
    expect(botao('acao-reprovar')!.disabled).toBe(true);
  });

  it('falha da ação aparece como alerta dentro da gaveta', async () => {
    await montar({ acoes: { ...NADA, aprovar: true }, falhouAcao: true });

    expect(painel().querySelector('[role="alert"]')!.textContent).toContain('Não foi possível concluir');
  });

  it('texto de terceiro (título, regra, motivos, nomes) aparece como texto, nunca como HTML', async () => {
    const hostil = '<script>alert(1)</script><img src=x onerror=alert(2)>';
    await montar({
      detalhe: detalhe({
        achadoTitulo: hostil, achadoRegraId: '<i>r</i>', motivo: hostil, pedidaPorNome: '<b>Eve</b>', estado: 'reprovada', decididaPorNome: '<u>Zé</u>',
        decididaEm: '2026-11-02T10:00:00Z', motivoDaDecisao: hostil,
      }),
    });

    expect(painel().querySelector('script, img, i, b, u')).toBeNull();
    expect(painel().textContent).toContain(hostil);
    expect(painel().textContent).toContain('<b>Eve</b>');
  });

  it('cadeia longa sem espaço quebra em vez de estourar a gaveta', async () => {
    await montar({ detalhe: detalhe({ achadoTitulo: 'a'.repeat(400), motivo: 'b'.repeat(400) }) });

    expect(painel().querySelector<HTMLElement>('[data-testid="titulo"]')!.className).toMatch(/break-words|wrap-anywhere/);
    expect(painel().querySelector<HTMLElement>('[data-testid="motivo"]')!.className).toMatch(/break-words|wrap-anywhere/);
  });

  it('carregando, não encontrada e falha são estados distintos; a falha oferece tentar de novo', async () => {
    await montar({ detalhe: null, carregando: true });
    expect(painel().querySelector('[role="status"]')!.textContent).toContain('Carregando');

    await montar({ detalhe: null, naoEncontrado: true });
    expect(painel().querySelector('[data-testid="nao-encontrada"]')!.textContent).toContain('não encontrada ou sem acesso');

    await montar({ detalhe: null, falhou: true });
    expect(painel().querySelector('[role="alert"]')!.textContent).toContain('Não foi possível carregar');
    botao('tentar-de-novo')!.click();
    expect(saidas.tentarDeNovo).toHaveBeenCalledTimes(1);
  });

  it('o botão Fechar e o X emitem fechar', async () => {
    await montar();

    botao('gaveta-fechar')!.click();
    botao('fechar')!.click();

    expect(saidas.fechar).toHaveBeenCalledTimes(2);
  });
});
