import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AberturaApiService } from './abertura-api.service';

const APP = 'a1';

describe('[E1a] AberturaApiService', () => {
  let api: AberturaApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AberturaApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lê a Abertura da Aplicação; campo nulo omitido vira null e lista omitida vira vazia', async () => {
    const r = api.obter(APP);
    const req = http.expectOne(`/api/v1/aplicacoes/${APP}/abertura`);
    expect(req.request.method).toBe('GET');
    req.flush({
      aplicacaoId: APP,
      projetos: [{ id: 'p1', nome: 'valuto-api' }],
      fatias: [{ codigo: 'V6', titulo: 'Cartões', projetos: ['p1'], flag: true, emEntrega: false }],
      permissoes: { podeAbrir: true },
      avisos: {},
    });
    const a = await r;
    expect(a.projetos[0]).toMatchObject({ repositorio: null, versaoEmProducao: null, dependeDe: [] });
    expect(a.fatias[0]).toMatchObject({ risco: null, entregaId: null, dependeDe: [] });
    expect(a.avisos).toEqual({ vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [], jaEmProducao: [] });
    expect(a.permissoes.podeAbrir).toBe(true);
  });

  it('abre a Entrega com POST e devolve o id do Location', async () => {
    const pedido = { nome: 'Cartões', fluxos: [{ projetoId: 'p1', tipoMudanca: 'minor', fatias: ['V6'] }] };
    const r = api.abrir(APP, pedido);
    const req = http.expectOne(`/api/v1/aplicacoes/${APP}/entregas`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(pedido);
    req.flush(null, { status: 201, statusText: 'Created', headers: { Location: '/api/v1/entregas/019a-e1' } });
    expect(await r).toBe('019a-e1');
  });

  it('201 sem Location é erro, não navegação para lugar nenhum', async () => {
    const r = api.abrir(APP, { nome: 'x', fluxos: [] });
    http.expectOne(`/api/v1/aplicacoes/${APP}/entregas`).flush(null, { status: 201, statusText: 'Created' });
    await expect(r).rejects.toThrow();
  });

  it('erro de domínio chega como HttpErrorResponse com o corpo da API', async () => {
    const r = api.abrir(APP, { nome: 'x', fluxos: [] });
    http.expectOne(`/api/v1/aplicacoes/${APP}/entregas`).flush(
      { errors: [{ code: 'entrega.main-vermelha', message: 'A main está vermelha.', type: 'Failure' }] },
      { status: 422, statusText: 'Unprocessable' },
    );
    await expect(r).rejects.toBeInstanceOf(HttpErrorResponse);
  });
});
