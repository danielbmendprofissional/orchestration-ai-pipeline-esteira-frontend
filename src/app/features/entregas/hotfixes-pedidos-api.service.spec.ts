import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';

const APP = '019a0000-0000-7000-8000-000000000001';

describe('[E3c] HotfixesPedidosApiService', () => {
  let api: HotfixesPedidosApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(HotfixesPedidosApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lista os pedidos em GET /api/v1/hotfixes e o ausente vira null', async () => {
    const p = api.listar();
    const r = http.expectOne('/api/v1/hotfixes');
    expect(r.request.method).toBe('GET');
    r.flush({ itens: [{ aplicacao: { id: APP, nome: 'Valuto' }, issue: 7, motivo: 'm', estado: 'mr-aberta', permissoes: { podeAprovar: true } }], avisos: [] });
    const lista = await p;
    expect(lista.itens[0]).toMatchObject({ linkIssue: null, mr: null, entregaId: null, decisaoEmAndamento: null, projeto: null, executor: null });
    expect(lista.itens[0].permissoes).toEqual({ podeAprovar: true, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: false, autoaprovacao: false });
  });

  it('aprova com POST sem corpo de motivo quando não há motivo', async () => {
    const p = api.aprovar(APP, 7, null);
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/7/aprovar`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({});
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await p;
  });

  it('aprova com o motivo da autoaprovação', async () => {
    const p = api.aprovar(APP, 7, 'urgente');
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/7/aprovar`);
    expect(r.request.body).toEqual({ motivo: 'urgente' });
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await p;
  });

  it('reprova com o comentário', async () => {
    const p = api.reprovar(APP, 7, 'falta teste');
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/7/reprovar`);
    expect(r.request.body).toEqual({ comentario: 'falta teste' });
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await p;
  });

  it('reabre sem corpo', async () => {
    const p = api.reabrir(APP, 7);
    const r = http.expectOne(`/api/v1/aplicacoes/${APP}/hotfixes/7/reabrir`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toBeNull();
    r.flush({ acoes: [] }, { status: 202, statusText: 'Accepted' });
    await p;
  });
});
