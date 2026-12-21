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
