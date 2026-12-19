import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import { AberturaApiService, AberturaSemLocalizacao } from './abertura-api.service';
import { AberturaService } from './abertura.service';
import type { Abertura } from './abertura.tipos';

const abertura = (aplicacaoId: string): Abertura => ({
  aplicacaoId,
  projetos: [{ id: 'p1', nome: 'api', repositorio: 'api', versaoEmProducao: '1.0.0', dependeDe: [] }],
  fatias: [{ codigo: `F-${aplicacaoId}`, titulo: 't', projetos: ['p1'], flag: false, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null }],
  permissoes: { podeAbrir: true },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
});
const vermelha = () => new HttpErrorResponse({ status: 422, error: { errors: [{ code: 'entrega.main-vermelha', message: 'vermelha', type: 'Failure' }] } });

describe('[E1a] AberturaService (correções de review)', () => {
  const api = { obter: vi.fn(), abrir: vi.fn() };
  let s: AberturaService;

  beforeEach(() => {
    api.obter.mockReset().mockImplementation(async (id: string) => abertura(id));
    api.abrir.mockReset();
    TestBed.configureTestingModule({
      providers: [
        AberturaService,
        { provide: AberturaApiService, useValue: api },
        { provide: AplicacoesApiService, useValue: { listar: vi.fn().mockResolvedValue({ itens: [{ id: 'a1', nome: 'A', ativa: true }], total: 1, totalPaginas: 1, pagina: 1, tamanho: 100 }) } },
      ],
    });
    s = TestBed.inject(AberturaService);
  });

  const recusar = async () => {
    await s.iniciar('a1', []);
    s.definirNome('Entrega');
    api.abrir.mockRejectedValueOnce(vermelha());
    await s.abrir();
    expect(s.bloqueios().length).toBe(1);
  };

  it('mudar o nome limpa a recusa da API e libera o reenvio', async () => {
    await recusar();
    s.definirNome('Entrega 2');
    expect(s.bloqueios()).toEqual([]);
    expect(s.erroDeDominio()).toBeNull();
  });

  it('mudar o tipo (major) limpa a recusa da API', async () => {
    await recusar();
    s.alternarMajor('p1');
    expect(s.bloqueios()).toEqual([]);
    expect(s.erroDeDominio()).toBeNull();
  });

  it('descarta a resposta fora de ordem ao trocar de Aplicação', async () => {
    let soltarA1!: (a: Abertura) => void;
    api.obter.mockImplementation((id: string) => (id === 'a1' ? new Promise<Abertura>((r) => (soltarA1 = r)) : Promise.resolve(abertura(id))));
    const primeira = s.trocarAplicacao('a1');
    await s.trocarAplicacao('a2');
    soltarA1(abertura('a1'));
    await primeira;
    expect(s.abertura()?.aplicacaoId).toBe('a2');
    expect(s.carregando()).toBe(false);
  });

  it('201 sem Location: abriu, sem id, sem erro', async () => {
    await s.iniciar('a1', []);
    s.definirNome('Entrega');
    api.abrir.mockRejectedValueOnce(new AberturaSemLocalizacao());
    expect(await s.abrir()).toBeNull();
    expect(s.abriuSemId()).toBe(true);
    expect(s.erroDeDominio()).toBeNull();
  });
});
