import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FatiasApiService } from './fatias-api.service';

describe('[E8] FatiasApiService limpeza da Fatia excluída', () => {
  let http: HttpTestingController;
  let api: FatiasApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(FatiasApiService);
  });

  it('pedirLimpeza posta sem corpo na rota /limpeza e devolve a issue', async () => {
    const p = api.pedirLimpeza('a1', 'X 1');
    const req = http.expectOne('/api/v1/aplicacoes/a1/fatias/X%201/limpeza');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush({ codigoFatia: 'X 1', estado: 'excluida', semFlag: true, issueDeLimpeza: { numero: 9, link: '/ws/-/issues/9' } });
    expect((await p).issueDeLimpeza?.numero).toBe(9);
  });
});
