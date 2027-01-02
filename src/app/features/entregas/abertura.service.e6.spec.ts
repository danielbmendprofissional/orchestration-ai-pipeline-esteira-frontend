import { TestBed } from '@angular/core/testing';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import { AberturaApiService } from './abertura-api.service';
import { AberturaService } from './abertura.service';
import type { Abertura, FatiaDaAbertura } from './abertura.tipos';

const API = 'p-api';
const FRONT = 'p-front';
const fatia = (codigo: string, extra: Partial<FatiaDaAbertura> = {}): FatiaDaAbertura => ({
  codigo, titulo: `Fatia ${codigo}`, projetos: [FRONT], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null, ...extra,
});
const abertura = (over: Partial<Abertura> = {}): Abertura => ({
  aplicacaoId: 'a1',
  projetos: [
    { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
    { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [], emRollback: true },
  ],
  fatias: [fatia('V6'), fatia('V7', { projetos: [API, FRONT] }), fatia('V9', { aLimpar: true, contract: true })],
  permissoes: { podeAbrir: true },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
  ...over,
});

describe('[E6] AberturaService: Projeto em rollback e Fatia a limpar', () => {
  const api = { obter: vi.fn(), abrir: vi.fn() };
  const aplicacoes = { listar: vi.fn() };
  let s: AberturaService;

  beforeEach(() => {
    api.obter.mockReset().mockResolvedValue(abertura());
    aplicacoes.listar.mockReset().mockResolvedValue({ itens: [{ id: 'a1', nome: 'Valuto', ativa: true }], total: 1, pagina: 1, tamanhoPagina: 20, totalPaginas: 1 });
    TestBed.configureTestingModule({
      providers: [AberturaService, { provide: AberturaApiService, useValue: api }, { provide: AplicacoesApiService, useValue: aplicacoes }],
    });
    s = TestBed.inject(AberturaService);
  });

  it('Projeto em rollback na seleção bloqueia com o motivo (a correção precisa ser publicada antes)', async () => {
    await s.iniciar('a1', ['V7']);
    s.definirNome('x');

    expect(s.bloqueios().map((b) => b.codigo)).toEqual(['entrega.projeto-em-rollback']);
    expect(s.faltas()).toEqual(['valuto-api está em rollback: espere o rollback terminar (ou reexecute, se falhou)']);
  });

  it('Fatia a limpar na seleção bloqueia com o motivo (cancelada com destino reverter, limpeza ainda devida)', async () => {
    await s.iniciar('a1', ['V9']);
    s.definirNome('x');

    expect(s.bloqueios().map((b) => b.codigo)).toEqual(['entrega.fatia-a-limpar']);
    expect(s.faltas()).toEqual(['a Fatia V9 foi cancelada e a limpeza dela ainda não terminou']);
  });

  it('sem rollback nem Fatia a limpar na seleção nada bloqueia; a Fatia a limpar não é oferecida entre as disponíveis', async () => {
    await s.iniciar('a1', ['V6']);
    s.definirNome('x');

    expect(s.bloqueios()).toEqual([]);
    expect(s.disponiveis().map((f) => f.codigo)).not.toContain('V9');
  });
});
