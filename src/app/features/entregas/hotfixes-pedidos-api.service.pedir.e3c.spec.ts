import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';
import { HotfixesPedidosApiService as Preview } from './hotfixes-pedidos-api.service.preview';

const APP = '019a0000-0000-7000-8000-000000000001';
const PROJ = '019a0000-0000-7000-8000-0000000000a1';

describe('[E3c] HotfixesPedidosApiService.pedir', () => {
  let api: HotfixesPedidosApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(HotfixesPedidosApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('pede com POST /api/v1/aplicacoes/{id}/hotfixes e o corpo projetoId, motivo e executor; link ausente vira null', async () => {
    const p = api.pedir(APP, { projetoId: PROJ, motivo: 'Erro 500 no extrato', executor: 'agente' });
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ projetoId: PROJ, motivo: 'Erro 500 no extrato', executor: 'agente' });
    r.flush({ issue: 154, projetoId: PROJ, motivo: 'Erro 500 no extrato', executor: 'agente' });
    expect(await p).toEqual({ issue: 154, linkIssue: null, projetoId: PROJ, motivo: 'Erro 500 no extrato', executor: 'agente' });
  });

  it('o preview devolve um pedido falso com a mesma forma', async () => {
    const pedido = await new Preview().pedir(APP, { projetoId: PROJ, motivo: 'x', executor: 'humano' });
    expect(pedido).toMatchObject({ projetoId: PROJ, motivo: 'x', executor: 'humano' });
    expect(typeof pedido.issue).toBe('number');
  });
});
