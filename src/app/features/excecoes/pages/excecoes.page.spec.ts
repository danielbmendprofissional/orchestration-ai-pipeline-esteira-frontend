import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import type { AcoesDaExcecao } from '../excecoes.apresentacao';
import { ExcecoesService } from '../excecoes.service';
import type { Excecao, ExcecaoDetalhe } from '../excecoes.tipos';
import { ExcecoesPage } from './excecoes.page';

const NADA: AcoesDaExcecao = { aprovar: false, reprovar: false, cancelar: false, revogar: false, renovar: false, autoaprovacao: false };
const exc = (id: string, extra: Partial<Excecao> = {}): Excecao => ({
  id, aplicacaoId: 'a1', aplicacaoNome: 'Valuto', chaveDoTipo: 'k', achadoTitulo: `Achado ${id}`, achadoFonte: 'Opengrep', achadoRegraId: 'r', achadoSeveridade: 'alta',
  tipo: 'falso-positivo', ambientes: ['qa'], validaAte: '2027-01-20', motivo: 'm', estado: 'pendente', vencida: false, vencendo: false, origem: 'pedido',
  pedidaPorNome: 'Carla', pedidaEm: '2026-11-01T10:00:00Z', autoaprovacao: false, ...extra,
});
const detalhe = (id: string, extra: Partial<ExcecaoDetalhe> = {}): ExcecaoDetalhe => ({ ...exc(id), ondeAparece: [], ...extra });

describe('[E2b] ExcecoesPage (URL ↔ filtros, lista, abas, gaveta e pedido)', () => {
  const filtro = signal<Record<string, unknown>>({ grupo: 'pendentes' });
  const detalheAberto = signal<ExcecaoDetalhe | null>(null);
  const acoes = signal<AcoesDaExcecao>(NADA);
  const servico = {
    aplicarUrl: vi.fn(async () => undefined), abrir: vi.fn(async () => undefined), fechar: vi.fn(), filtrar: vi.fn(async () => undefined),
    irParaPagina: vi.fn(async () => undefined), carregar: vi.fn(async () => undefined), aprovar: vi.fn(async () => true), reprovar: vi.fn(async () => true),
    revogar: vi.fn(async () => true), cancelar: vi.fn(async () => true), pedir: vi.fn(async () => detalhe('novo')),
    query: vi.fn(() => ({})),
    filtro, itens: signal([exc('x1'), exc('x2')]), aplicacoes: signal([]), contagens: signal({ pendentes: 2, ativas: 0, vencendo: 0, vencidas: 0, encerradas: 0, todas: 2 }),
    carregando: signal(false), falhouAoCarregar: signal(false), vazio: signal(false), comFiltro: signal(false), ordem: signal(null), ordenarPor: vi.fn(), pagina: signal(1), tamanho: signal(10), mudarTamanho: vi.fn(), total: signal(2), totalPaginas: signal(1),
    detalhe: detalheAberto, carregandoDetalhe: signal(false), detalheNaoEncontrado: signal(false), falhouDetalhe: signal(false), executando: signal(false),
    falhouAcao: signal(false), acoes, pedindo: signal(false), erroDoPedido: signal<string | null>(null),
  };
  const mocks = [servico.aplicarUrl, servico.abrir, servico.fechar, servico.filtrar, servico.irParaPagina, servico.carregar, servico.aprovar, servico.reprovar, servico.revogar, servico.cancelar, servico.pedir];
  let harness: RouterTestingHarness;
  const el = () => harness.routeNativeElement as HTMLElement;

  beforeEach(() => {
    mocks.forEach((f) => f.mockClear());
    filtro.set({ grupo: 'pendentes' });
    detalheAberto.set(null);
    acoes.set(NADA);
    servico.query.mockReturnValue({});
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'excecoes', component: ExcecoesPage }, { path: 'excecoes/:id', component: ExcecoesPage }]),
        { provide: ExcecoesService, useValue: servico },
      ],
    });
  });

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('entra pela URL com ?aba=&app=&q=: repassa os parâmetros ao serviço, sem abrir gaveta', async () => {
    harness = await RouterTestingHarness.create('/excecoes?aba=ativas&app=a1&q=sql');

    expect(servico.aplicarUrl).toHaveBeenCalledWith({ aba: 'ativas', app: 'a1', q: 'sql' });
    expect(servico.abrir).not.toHaveBeenCalled();
    expect(el().querySelector('h1')!.textContent).toContain('Exceções');
  });

  it('mostra as abas com contador e as linhas da lista', async () => {
    harness = await RouterTestingHarness.create('/excecoes');

    expect(el().querySelectorAll('[data-testid="aba"]')).toHaveLength(6);
    expect(Array.from(el().querySelectorAll('[data-testid="titulo"]')).map((t) => t.textContent!.trim())).toEqual(['Achado x1', 'Achado x2']);
  });

  it('trocar de aba filtra e põe a aba na URL (o "voltar" desfaz)', async () => {
    servico.filtrar.mockImplementation(async () => { servico.query.mockReturnValue({ aba: 'vencidas' }); });
    harness = await RouterTestingHarness.create('/excecoes');

    el().querySelectorAll<HTMLButtonElement>('[data-testid="aba"]')[3].click();
    await harness.fixture.whenStable();

    expect(servico.filtrar).toHaveBeenCalledWith({ grupo: 'vencidas' });
    expect(TestBed.inject(Router).url).toBe('/excecoes?aba=vencidas');
  });

  it('clicar numa linha abre /excecoes/:id mantendo os filtros; a URL com :id abre a gaveta e sair dela a fecha', async () => {
    servico.query.mockReturnValue({ aba: 'ativas' });
    harness = await RouterTestingHarness.create('/excecoes?aba=ativas');

    el().querySelector<HTMLButtonElement>('[data-testid="excecao"]')!.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/excecoes/x1?aba=ativas');
    expect(servico.abrir).toHaveBeenCalledWith('x1');

    await harness.navigateByUrl('/excecoes?aba=ativas');
    expect(servico.fechar).toHaveBeenCalled();
  });

  it('paginação: ir para a página 2 pede ao serviço', async () => {
    servico.totalPaginas.set(3);
    servico.total.set(25);
    harness = await RouterTestingHarness.create('/excecoes');

    el().querySelector<HTMLButtonElement>('[aria-label="Próxima página"]')!.click();

    expect(servico.irParaPagina).toHaveBeenCalledWith(2);
    servico.totalPaginas.set(1);
    servico.total.set(2);
  });

  it('as ações da gaveta chamam o serviço; reprovar leva o motivo', async () => {
    detalheAberto.set(detalhe('x1'));
    acoes.set({ ...NADA, aprovar: true, reprovar: true });
    harness = await RouterTestingHarness.create('/excecoes/x1');
    await harness.fixture.whenStable();
    harness.detectChanges();

    document.querySelector<HTMLButtonElement>('[data-testid="acao-aprovar"]')!.click();
    expect(servico.aprovar).toHaveBeenCalledWith(undefined);

    document.querySelector<HTMLButtonElement>('[data-testid="acao-reprovar"]')!.click();
    harness.detectChanges();
    const campo = document.querySelector<HTMLTextAreaElement>('[data-testid="motivo-campo"]')!;
    campo.value = 'tem correção simples';
    campo.dispatchEvent(new Event('input'));
    harness.detectChanges();
    document.querySelector<HTMLButtonElement>('[data-testid="motivo-confirmar"]')!.click();

    expect(servico.reprovar).toHaveBeenCalledWith('tem correção simples');
  });

  it('Renovar troca a gaveta de detalhe pelo pedido já preenchido com o tipo e os Ambientes da Exceção; enviar manda o renovaId', async () => {
    detalheAberto.set(detalhe('x1', { estado: 'ativa', tipo: 'risco-aceito', ambientes: ['hml'] }));
    acoes.set({ ...NADA, renovar: true });
    harness = await RouterTestingHarness.create('/excecoes/x1');
    await harness.fixture.whenStable();
    harness.detectChanges();

    document.querySelector<HTMLButtonElement>('[data-testid="acao-renovar"]')!.click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(document.querySelector('[data-testid="pedido"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="gaveta"]')).toBeNull();
    const campo = document.querySelector<HTMLTextAreaElement>('[data-testid="motivo"]')!;
    campo.value = 'a correção sai na próxima versão do pacote';
    campo.dispatchEvent(new Event('input'));
    harness.detectChanges();
    document.querySelector<HTMLButtonElement>('[data-testid="enviar"]')!.click();
    await harness.fixture.whenStable();

    expect(servico.pedir).toHaveBeenCalledWith(expect.objectContaining({ renovaId: 'x1', tipo: 'risco-aceito', ambientes: ['hml'], aplicacaoId: 'a1' }));
  });

  it('Cancelar o pedido volta à gaveta de detalhe', async () => {
    detalheAberto.set(detalhe('x1', { estado: 'ativa' }));
    acoes.set({ ...NADA, renovar: true });
    harness = await RouterTestingHarness.create('/excecoes/x1');
    await harness.fixture.whenStable();
    harness.detectChanges();
    document.querySelector<HTMLButtonElement>('[data-testid="acao-renovar"]')!.click();
    harness.detectChanges();

    document.querySelector<HTMLButtonElement>('[data-testid="cancelar"]')!.click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(document.querySelector('[data-testid="pedido"]')).toBeNull();
    expect(document.querySelector('[data-testid="gaveta"]')).not.toBeNull();
  });

  it('estados: vazio, erro com tentar de novo e carregando vêm do serviço', async () => {
    servico.itens.set([]);
    servico.vazio.set(true);
    harness = await RouterTestingHarness.create('/excecoes');
    expect(el().querySelector('[data-testid="vazio"]')).not.toBeNull();

    servico.vazio.set(false);
    servico.falhouAoCarregar.set(true);
    harness.detectChanges();
    el().querySelector<HTMLButtonElement>('[data-testid="tentar-de-novo"]')!.click();
    expect(servico.carregar).toHaveBeenCalledTimes(1);

    servico.falhouAoCarregar.set(false);
    servico.carregando.set(true);
    harness.detectChanges();
    expect(el().querySelector('[role="status"]')).not.toBeNull();

    servico.carregando.set(false);
    servico.itens.set([exc('x1'), exc('x2')]);
  });
});
