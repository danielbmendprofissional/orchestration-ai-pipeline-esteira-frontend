import { TestBed } from '@angular/core/testing';
import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ExcecoesApiService } from './excecoes-api.service';
import type { PedidoDeExcecao } from './excecoes.tipos';

const cabecalhos = (pagina: number, total: number, paginas: number) =>
  new HttpHeaders({ 'X-Page': String(pagina), 'X-Page-Size': '10', 'X-Total-Count': String(total), 'X-Total-Pages': String(paginas) });

describe('[E2b] ExcecoesApiService', () => {
  let api: ExcecoesApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ExcecoesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista com grupo, Aplicação e busca na query, a página nos headers e lê a paginação da resposta', async () => {
    const resultado = api.listar({ grupo: 'vencendo', aplicacaoId: 'a1', busca: 'sql' }, { pagina: 2, tamanho: 10 });

    const req = http.expectOne((r) => r.url === '/api/v1/excecoes');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('X-Page')).toBe('2');
    expect(req.request.headers.get('X-Page-Size')).toBe('10');
    expect(req.request.params.get('grupo')).toBe('vencendo');
    expect(req.request.params.get('aplicacaoId')).toBe('a1');
    expect(req.request.params.get('busca')).toBe('sql');
    req.flush([], { headers: cabecalhos(2, 13, 2) });

    expect(await resultado).toEqual({ itens: [], total: 13, totalPaginas: 2, pagina: 2, tamanho: 10 });
  });

  it('filtro vazio só manda o grupo; header de paginação ausente é erro, não lista vazia', async () => {
    const resultado = api.listar({ grupo: 'todas', busca: '' }, { pagina: 1, tamanho: 10 });

    const req = http.expectOne((r) => r.url === '/api/v1/excecoes');
    expect(req.request.params.keys()).toEqual(['grupo']);
    req.flush([]);

    await expect(resultado).rejects.toThrow(/paginação/);
  });

  it('as contagens usam a Aplicação e a busca, mas não o grupo', async () => {
    const resultado = api.contagens({ grupo: 'ativas', aplicacaoId: 'a1', busca: 'x' });

    const req = http.expectOne((r) => r.url === '/api/v1/excecoes/contagens');
    expect(req.request.params.get('aplicacaoId')).toBe('a1');
    expect(req.request.params.get('busca')).toBe('x');
    expect(req.request.params.has('grupo')).toBe(false);
    req.flush({ pendentes: 1, ativas: 2, vencendo: 0, vencidas: 0, encerradas: 3, todas: 6 });

    expect((await resultado).todas).toBe(6);
  });

  it('detalhe, permissões da Aplicação e pedido vão cada um à sua rota', async () => {
    const detalhe = api.detalhe('x/1');
    const reqDetalhe = http.expectOne('/api/v1/excecoes/x%2F1');
    expect(reqDetalhe.request.method).toBe('GET');
    reqDetalhe.flush({ id: 'x/1', ondeAparece: [] });
    expect((await detalhe).id).toBe('x/1');

    const permissoes = api.permissoes('a1');
    http.expectOne('/api/v1/aplicacoes/a1/permissoes').flush({ podePedirExcecao: true });
    expect((await permissoes).podePedirExcecao).toBe(true);

    const pedido: PedidoDeExcecao = {
      aplicacaoId: 'a1', entregaId: null, fluxoId: null, achado: { chaveDoTipo: 'k' }, tipo: 'falso-positivo', ambientes: ['qa'],
      validaAte: '2026-12-28', motivo: 'motivo com mais de vinte caracteres', renovaId: null,
    };
    const criada = api.pedir(pedido);
    const reqPedido = http.expectOne('/api/v1/excecoes');
    expect(reqPedido.request.method).toBe('POST');
    expect(reqPedido.request.body).toEqual(pedido);
    reqPedido.flush({ id: 'novo' });
    expect((await criada).id).toBe('novo');
  });

  it.each(['aprovar', 'reprovar', 'revogar', 'cancelar'] as const)('%s é um POST em /{id}/%s com o motivo no corpo', async (acao) => {
    const resultado = api[acao]('x1', 'porque sim, com mais de dez');

    const req = http.expectOne(`/api/v1/excecoes/x1/${acao}`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ motivo: 'porque sim, com mais de dez' });
    req.flush({ id: 'x1' });
    expect((await resultado).id).toBe('x1');
  });

  it('aprovar sem motivo manda corpo vazio de motivo nulo', async () => {
    const resultado = api.aprovar('x1');

    const req = http.expectOne('/api/v1/excecoes/x1/aprovar');
    expect(req.request.body).toEqual({ motivo: null });
    req.flush({ id: 'x1' });
    await resultado;
  });
});
