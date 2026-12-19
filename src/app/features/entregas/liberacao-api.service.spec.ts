import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LiberacaoApiService } from './liberacao-api.service';

describe('[E7c] LiberacaoApiService (flag por Aplicação)', () => {
  let api: LiberacaoApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(LiberacaoApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('desligarFlag: POST com o motivo na rota da Aplicação e da Fatia', async () => {
    const p = api.desligarFlag('a1', 'E1', 'causou erro em produção');
    const req = http.expectOne('/api/v1/aplicacoes/a1/fatias/E1/flag/desligar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ motivo: 'causou erro em produção' });
    req.flush({}, { status: 202, statusText: 'Accepted' });
    await p;
  });

  it('reaplicarFlag: POST na rota da Aplicação e da Fatia', async () => {
    const p = api.reaplicarFlag('a1', 'E1');
    const req = http.expectOne('/api/v1/aplicacoes/a1/fatias/E1/flag/reaplicar');
    expect(req.request.method).toBe('POST');
    req.flush({}, { status: 202, statusText: 'Accepted' });
    await p;
  });
});
