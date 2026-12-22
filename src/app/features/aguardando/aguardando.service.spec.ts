import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../core/tempo-real/tempo-real.tipos';
import { AguardandoApiService } from './aguardando-api.service';
import { AguardandoContadorService, INTERVALO_DA_CONTAGEM_MS } from './aguardando-contador.service';
import { AguardandoService } from './aguardando.service';
import type { ItemDaCaixa } from './aguardando.tipos';

const item = (id: string, extra: Partial<ItemDaCaixa> = {}): ItemDaCaixa => ({
  id, secao: 'decisoes', tipo: 'aprovar-etapa', titulo: `Item ${id}`, referencia: 'ref', contexto: 'ctx', evidencias: [],
  aplicacao: { id: 'a1', nome: 'Valuto' }, papel: 'Publicador', haMinutos: 3, link: `/aguardando#item=${id}`, acoes: [], ...extra,
});
const pagina = (itens: ItemDaCaixa[]) => ({ itens, total: itens.length, totalPaginas: 1, pagina: 1, tamanho: 100 });

function montar(estado: 'ao-vivo' | 'consulta' = 'ao-vivo') {
  const fluxo = new Subject<EventoTempoReal>();
  const tempoReal = { eventos: fluxo.asObservable(), estado: () => estado, iniciar: vi.fn() };
  const api = {
    listar: vi.fn(async () => pagina([item('1'), item('2', { aplicacao: { id: 'a2', nome: 'Portal' } }), item('3', { secao: 'para-corrigir', tipo: 'corrigir-gate' })])),
    contagem: vi.fn(async () => ({ total: 3, decisoes: 2 })),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AguardandoApiService, useValue: api }, { provide: TempoRealService, useValue: tempoReal }] });
  return { fluxo, tempoReal, api };
}

describe('[E3b] AguardandoService', () => {
  afterEach(() => vi.useRealTimers());

  it('com mais itens que uma página, carrega as páginas seguintes até o total', async () => {
    const { api } = montar();
    api.listar.mockReset()
      .mockResolvedValueOnce({ itens: [item('1'), item('2')], total: 3, totalPaginas: 2, pagina: 1, tamanho: 2 })
      .mockResolvedValueOnce({ itens: [item('3')], total: 3, totalPaginas: 2, pagina: 2, tamanho: 2 });
    const s = TestBed.inject(AguardandoService);

    await s.carregar();

    expect(api.listar).toHaveBeenCalledTimes(2);
    expect(api.listar).toHaveBeenLastCalledWith({ pagina: 2, tamanho: 100 }, undefined);
    expect(s.decisoes().map((i) => i.id)).toEqual(['1', '2', '3']);
  });

  it('carrega a caixa e separa por seção, com resumo e Aplicações distintas para o seletor', async () => {
    const { api } = montar();
    const s = TestBed.inject(AguardandoService);

    await s.carregar();

    expect(api.listar).toHaveBeenCalledWith({ pagina: 1, tamanho: 100 }, undefined);
    expect(s.decisoes().map((i) => i.id)).toEqual(['1', '2']);
    expect(s.paraCorrigir().map((i) => i.id)).toEqual(['3']);
    expect(s.resumo()).toBe('2 decisões · 1 para corrigir');
    expect(s.aplicacoes()).toEqual([{ id: 'a1', nome: 'Valuto' }, { id: 'a2', nome: 'Portal' }]);
    expect(s.mostrarSeletor()).toBe(true);
    expect(s.vazio()).toBe(false);
  });

  it('seletor some com menos de 2 Aplicações', async () => {
    const { api } = montar();
    api.listar.mockResolvedValue(pagina([item('1')]));
    const s = TestBed.inject(AguardandoService);
    await s.carregar();
    expect(s.mostrarSeletor()).toBe(false);
  });

  it('filtrar por Aplicação consulta a API com o id e mantém as opções do seletor', async () => {
    const { api } = montar();
    const s = TestBed.inject(AguardandoService);
    await s.carregar();
    api.listar.mockResolvedValue(pagina([item('1')]));

    await s.filtrarPorAplicacao('a1');

    expect(api.listar).toHaveBeenLastCalledWith({ pagina: 1, tamanho: 100 }, 'a1');
    expect(s.aplicacaoSelecionada()).toBe('a1');
    expect(s.aplicacoes()).toHaveLength(2);
  });

  it('caixa sem item é o estado vazio; falha da API não é vazio', async () => {
    const { api } = montar();
    api.listar.mockResolvedValue(pagina([]));
    const s = TestBed.inject(AguardandoService);
    await s.carregar();
    expect(s.vazio()).toBe(true);

    api.listar.mockRejectedValue(new Error('x'));
    await s.carregar();
    expect(s.falhou()).toBe(true);
    expect(s.vazio()).toBe(false);
  });

  it('enquanto observa, recarrega uma vez por rajada de entrega.atualizada e fatias.mudaram, e ignora outros eventos', async () => {
    vi.useFakeTimers();
    const { api, fluxo } = montar();
    const s = TestBed.inject(AguardandoService);
    await s.carregar();
    api.listar.mockClear();
    s.observar();

    fluxo.next({ tipo: 'entrega.atualizada', aplicacaoId: 'a1', entregaId: 'e', fluxoId: 'f', etapa: 'qa', estado: 'x' });
    fluxo.next({ tipo: 'fatias.mudaram', aplicacaoId: 'a1' });
    fluxo.next({ tipo: 'pipeline.atualizada', aplicacaoId: 'a1', projetoId: 'p', pipelineId: 1, status: 's', ref: 'r', sha: 'h' });
    await vi.advanceTimersByTimeAsync(1100);

    expect(api.listar).toHaveBeenCalledTimes(1);
    s.parar();
  });
});

describe('[E3b] AguardandoContadorService', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('lê as decisões de /contagem ao iniciar e inicia o tempo real', async () => {
    const { api, tempoReal } = montar();
    const c = TestBed.inject(AguardandoContadorService);

    await c.iniciar();

    expect(api.contagem).toHaveBeenCalledTimes(1);
    expect(c.decisoes()).toBe(2);
    expect(tempoReal.iniciar).toHaveBeenCalled();
    c.parar();
  });

  it('atualiza com entrega.atualizada, fatias.mudaram e recarga (uma consulta por rajada)', async () => {
    vi.useFakeTimers();
    const { api, fluxo } = montar();
    const c = TestBed.inject(AguardandoContadorService);
    await c.iniciar();
    api.contagem.mockClear();
    api.contagem.mockResolvedValue({ total: 5, decisoes: 4 });

    fluxo.next({ tipo: 'entrega.atualizada', aplicacaoId: 'a1', entregaId: 'e', fluxoId: 'f', etapa: 'qa', estado: 'x' });
    fluxo.next({ tipo: 'fatias.mudaram', aplicacaoId: 'a1' });
    fluxo.next({ tipo: 'recarga' });
    await vi.advanceTimersByTimeAsync(1100);

    expect(api.contagem).toHaveBeenCalledTimes(1);
    expect(c.decisoes()).toBe(4);
    c.parar();
  });

  it('com o SSE de pé não consulta por tempo', async () => {
    vi.useFakeTimers();
    const { api } = montar('ao-vivo');
    const c = TestBed.inject(AguardandoContadorService);
    await c.iniciar();
    api.contagem.mockClear();

    await vi.advanceTimersByTimeAsync(INTERVALO_DA_CONTAGEM_MS * 2);

    expect(api.contagem).not.toHaveBeenCalled();
    c.parar();
  });

  it('com o SSE caído consulta a cada 60 s', async () => {
    vi.useFakeTimers();
    const { api } = montar('consulta');
    const c = TestBed.inject(AguardandoContadorService);
    await c.iniciar();
    api.contagem.mockClear();

    expect(INTERVALO_DA_CONTAGEM_MS).toBe(60_000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.contagem).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(api.contagem).toHaveBeenCalledTimes(2);
    c.parar();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(api.contagem).toHaveBeenCalledTimes(2);
  });

  it('falha da contagem mantém o último valor, sem derrubar', async () => {
    const { api } = montar();
    const c = TestBed.inject(AguardandoContadorService);
    await c.iniciar();
    api.contagem.mockRejectedValue(new Error('x'));
    await c.atualizar();
    expect(c.decisoes()).toBe(2);
    c.parar();
  });
});
