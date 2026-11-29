import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FatiasApiService } from './fatias-api.service';

describe('[P2c] FatiasApiService: reabrir', () => {
  it('é um POST sem corpo em /fatias/{codigo}/reabrir e devolve as ações pedidas', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const api = TestBed.inject(FatiasApiService);
    const http = TestBed.inject(HttpTestingController);

    const resultado = api.reabrir('a1', 'P2c');

    const req = http.expectOne('/api/v1/aplicacoes/a1/fatias/P2c/reabrir');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush({ acoes: [{ id: 'x2', tipo: 'reabrir', estado: 'pedida', repositorio: 'api', mrIid: 7 }] }, { status: 202, statusText: 'Accepted' });
    expect((await resultado).acoes[0].tipo).toBe('reabrir');
    http.verify();
  });
});
