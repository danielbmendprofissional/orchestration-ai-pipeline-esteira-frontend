import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { FatiasApiService } from './fatias-api.service';
import { FatiasService } from './fatias.service';
import type { ExclusaoDaFatia, FatiaDoPainel, PainelLista } from './fatias.tipos';

const exclusao = (parcial: Partial<ExclusaoDaFatia> = {}): ExclusaoDaFatia => ({
  excluidaPor: 'Ana', motivo: 'escopo cancelado', idadeDias: 10, semFlag: false, issueDeLimpeza: { numero: 9, link: '/ws/-/issues/9' }, podePedirLimpeza: false,
  limpezaPendente: true, vencida: false, prazoDias: 30, ...parcial,
});
const fatia = (codigo: string, parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: 'Fatia', estado: 'excluida', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: true, exclusao: exclusao(), ...parcial,
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [], aplicacoes: [], geradoEm: null, desatualizado: false,
});

describe('[E8b] FatiasService: aba Limpeza pendente e filtro Vencidas', () => {
  let api: { listar: ReturnType<typeof vi.fn> };
  let flags: Record<string, boolean>;
  let servico: FatiasService;
  const todas = [
    fatia('L1'),
    fatia('L2', { exclusao: exclusao({ vencida: true, idadeDias: 45 }) }),
    fatia('L3', { exclusao: exclusao({ limpezaPendente: false }) }),
    fatia('L4', { exclusao: null, estado: 'em-execucao' }),
  ];

  beforeEach(() => {
    flags = { E8b: true, E8: true, E7b: true };
    api = { listar: vi.fn(async () => lista(todas)) };
    TestBed.configureTestingModule({
      providers: [
        { provide: FatiasApiService, useValue: api },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => !!flags[c] } },
      ],
    });
    servico = TestBed.inject(FatiasService);
  });

  it('critério 1: a aba Limpeza pendente pede "todas" e lista só exclusao.limpezaPendente', async () => {
    await servico.selecionarAba('limpeza');
    expect(api.listar).toHaveBeenCalledWith({ aba: 'todas' }, { pagina: 1, tamanho: 100 });
    expect(servico.itens().map((f) => f.codigo)).toEqual(['L1', 'L2']);
    expect(servico.total()).toBe(2);
  });

  it('a aba lê todas as páginas: Fatia pendente além da 1ª página (100 itens) aparece e entra no contador', async () => {
    const p1 = { ...lista(Array.from({ length: 100 }, (_, i) => fatia('N' + i, { exclusao: null, estado: 'em-execucao' }))), totalPaginas: 2, total: 101 };
    const p2 = { ...lista([fatia('Z9', { exclusao: exclusao({ vencida: true, idadeDias: 60 }) })]), pagina: 2, totalPaginas: 2, total: 101 };
    api.listar.mockImplementation(async (_f: unknown, pg: { pagina: number }) => (pg.pagina === 1 ? p1 : p2));

    await servico.selecionarAba('limpeza');

    expect(servico.itens().map((f) => f.codigo)).toEqual(['Z9']);
    expect(servico.contagemLimpeza()).toBe(1);
  });

  it('Vencidas em Aguardando liberação olha todas as páginas e zera a paginação', async () => {
    const lib = (c: string, vencida: boolean) => fatia(c, { estado: 'aguardando-liberacao', exclusao: null, liberacao: { estado: 'aguardando', idadeDias: 40, liberadaDepois: false, entregaId: 'e', vencida, prazoDias: 30 } });
    const p1 = { ...lista([lib('G1', false)]), totalPaginas: 2, total: 2 };
    const p2 = { ...lista([lib('G2', true)]), pagina: 2, totalPaginas: 2, total: 2 };
    api.listar.mockImplementation(async (_f: unknown, pg: { pagina: number }) => (pg.pagina === 1 ? p1 : p2));
    await servico.selecionarAba('aguardando');

    await servico.filtrarVencidas(true);

    expect(servico.itens().map((f) => f.codigo)).toEqual(['G2']);
    expect(servico.total()).toBe(1);
  });

  it('critério 2: a Fatia com limpeza concluída (limpezaPendente=false) não aparece na aba', async () => {
    await servico.selecionarAba('limpeza');
    expect(servico.itens().map((f) => f.codigo)).not.toContain('L3');
  });

  it('critério 3: o filtro Vencidas deixa só as vencidas na aba e não vai para a API', async () => {
    await servico.selecionarAba('limpeza');
    await servico.filtrarVencidas(true);
    expect(servico.itens().map((f) => f.codigo)).toEqual(['L2']);
    expect(servico.soVencidas()).toBe(true);
    for (const [filtro] of api.listar.mock.calls) expect(JSON.stringify(filtro)).not.toContain('encida');
  });

  it('critério 3: em Aguardando liberação o filtro usa liberacao.vencida', async () => {
    api.listar.mockResolvedValue(lista([
      fatia('G1', { estado: 'aguardando-liberacao', exclusao: null, liberacao: { estado: 'aguardando', idadeDias: 40, liberadaDepois: false, entregaId: 'e', vencida: true, prazoDias: 30 } }),
      fatia('G2', { estado: 'aguardando-liberacao', exclusao: null, liberacao: { estado: 'aguardando', idadeDias: 3, liberadaDepois: false, entregaId: 'e', vencida: false, prazoDias: 30 } }),
    ]));
    await servico.selecionarAba('aguardando');
    await servico.filtrarVencidas(true);
    expect(servico.itens().map((f) => f.codigo)).toEqual(['G1']);
  });

  it('o contador da aba conta as pendentes', async () => {
    await servico.carregarContagemLimpeza();
    expect(servico.contagemLimpeza()).toBe(2);
  });

  it('critério 11: sem E8b (ou E8, ou E7b) a aba não existe, nada é pedido e o filtro some', async () => {
    for (const desligada of ['E8b', 'E8', 'E7b']) {
      flags = { E8b: true, E8: true, E7b: true, [desligada]: false };
      expect(servico.limpezaLigada()).toBe(false);
      await servico.selecionarAba('limpeza');
      await servico.carregarContagemLimpeza();
      await servico.filtrarVencidas(true);
      expect(servico.aba()).not.toBe('limpeza');
      expect(servico.soVencidas()).toBe(false);
    }
    expect(api.listar).not.toHaveBeenCalledWith({ aba: 'todas' }, { pagina: 1, tamanho: 100 });
  });
});
