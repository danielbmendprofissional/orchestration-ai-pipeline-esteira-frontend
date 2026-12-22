import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';
import { HotfixesPedidosApiService as Preview } from './hotfixes-pedidos-api.service.preview';

const APP = '019a0000-0000-7000-8000-000000000001';

describe('[E3c] HotfixesPedidosApiService.abrirEntrega', () => {
  let api: HotfixesPedidosApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(HotfixesPedidosApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('abre com POST /api/v1/aplicacoes/{id}/hotfixes/{issue}/entrega, sem corpo, e devolve o id do 201', async () => {
    const p = api.abrirEntrega(APP, 151);
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/151/entrega`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toBeNull();
    r.flush({ id: 'e-novo' }, { status: 201, statusText: 'Created' });
    expect(await p).toBe('e-novo');
  });

  it('o preview devolve um id falso', async () => {
    expect(typeof (await new Preview().abrirEntrega(APP, 151))).toBe('string');
  });
});
