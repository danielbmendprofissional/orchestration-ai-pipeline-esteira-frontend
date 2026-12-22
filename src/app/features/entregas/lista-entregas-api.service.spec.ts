import { TestBed } from '@angular/core/testing';
import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ListaDeEntregasApiService } from './lista-entregas-api.service';

describe('[E1c] ListaDeEntregasApiService', () => {
  let api: ListaDeEntregasApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ListaDeEntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('lista o grupo pedido, com a página nos headers, e lê a paginação da resposta', async () => {
    const resultado = api.listar('concluidas', { pagina: 2, tamanho: 10 });
    resultado.catch(() => undefined);

    const req = http.expectOne((r) => r.url === '/api/v1/entregas');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('grupo')).toBe('concluidas');
    expect(req.request.headers.get('X-Page')).toBe('2');
    expect(req.request.headers.get('X-Page-Size')).toBe('10');
    req.flush([], { headers: new HttpHeaders({ 'X-Page': '2', 'X-Page-Size': '10', 'X-Total-Count': '13', 'X-Total-Pages': '2' }) });

    expect(await resultado).toEqual({ itens: [], total: 13, totalPaginas: 2, pagina: 2, tamanho: 10 });
  });

  it('lê as contagens das quatro abas', async () => {
    const resultado = api.contagens();
    resultado.catch(() => undefined);

    http.expectOne('/api/v1/entregas/contagens').flush({ abertas: 3, concluidas: 2, canceladas: 1, todas: 6 });

    expect(await resultado).toEqual({ abertas: 3, concluidas: 2, canceladas: 1, todas: 6 });
  });
});
