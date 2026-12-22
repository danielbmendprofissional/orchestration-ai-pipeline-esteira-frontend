import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AguardandoApiService } from './aguardando-api.service';

const cabecalhos = new HttpHeaders({ 'X-Page': '1', 'X-Page-Size': '100', 'X-Total-Count': '0', 'X-Total-Pages': '0' });

describe('[E3b] AguardandoApiService', () => {
  let api: AguardandoApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AguardandoApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lista pela página nos headers e filtra por Aplicação na query `aplicacao`', async () => {
    const r = api.listar({ pagina: 1, tamanho: 100 }, 'a1');
    const req = http.expectOne((x) => x.url === '/api/v1/aguardando');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('X-Page-Size')).toBe('100');
    expect(req.request.params.get('aplicacao')).toBe('a1');
    req.flush([], { headers: cabecalhos });
    expect((await r).itens).toEqual([]);
  });

  it('sem Aplicação não manda o parâmetro', async () => {
    const r = api.listar({ pagina: 1, tamanho: 100 });
    const req = http.expectOne((x) => x.url === '/api/v1/aguardando');
    expect(req.request.params.has('aplicacao')).toBe(false);
    req.flush([], { headers: cabecalhos });
    await r;
  });

  it('lê a contagem em /aguardando/contagem', async () => {
    const r = api.contagem();
    const req = http.expectOne('/api/v1/aguardando/contagem');
    expect(req.request.method).toBe('GET');
    req.flush({ total: 3, decisoes: 2 });
    expect(await r).toEqual({ total: 3, decisoes: 2 });
  });
});
