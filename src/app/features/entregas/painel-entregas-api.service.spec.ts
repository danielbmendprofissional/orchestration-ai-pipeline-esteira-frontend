import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PainelDeEntregasApiService } from './painel-entregas-api.service';

describe('[X2] PainelDeEntregasApiService', () => {
  let api: PainelDeEntregasApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(PainelDeEntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('lê o painel em GET /api/v1/entregas/painel, repetindo aplicacaoId por Aplicação', async () => {
    const resultado = api.obter(['a1', 'a2']);
    resultado.catch(() => undefined);

    const req = http.expectOne((r) => r.url === '/api/v1/entregas/painel');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.getAll('aplicacaoId')).toEqual(['a1', 'a2']);
    req.flush({ marca: 1 });

    expect(await resultado).toEqual({ marca: 1 } as never);
  });

  it('sem Aplicação escolhida não manda aplicacaoId', () => {
    api.obter().catch(() => undefined);
    const req = http.expectOne((r) => r.url === '/api/v1/entregas/painel');
    expect(req.request.params.keys()).toEqual([]);
  });
});
