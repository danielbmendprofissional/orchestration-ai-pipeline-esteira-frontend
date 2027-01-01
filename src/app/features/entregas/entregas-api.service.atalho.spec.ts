import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EntregasApiService } from './entregas-api.service';

describe('[E3] EntregasApiService (Atalho)', () => {
  let api: EntregasApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(EntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('usarAtalho: POST na rota da Entrega com a ordem', async () => {
    const ordem = { ordenadoPor: 'Carla', motivo: 'falha urgente em produção', aceitarBloqueantes: true, validaAte: '2027-01-15', fluxos: [{ fluxoId: 'f1', etapas: ['qa', 'hml'] }] };
    const p = api.usarAtalho('e1', ordem);
    const req = http.expectOne('/api/v1/entregas/e1/atalho');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(ordem);
    req.flush({ etapas: [], excecoesCriadas: 3 });
    expect((await p).excecoesCriadas).toBe(3);
  });
});
