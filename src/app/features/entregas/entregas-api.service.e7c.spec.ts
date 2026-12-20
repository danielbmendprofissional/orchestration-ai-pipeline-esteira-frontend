import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EntregasApiService } from './entregas-api.service';

describe('[E7c] EntregasApiService (liberação)', () => {
  let api: EntregasApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(EntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('obter: API sem a E7 (liberacao e flagsDeProducao ausentes) vira null e [], sem erro', async () => {
    const p = api.obter('e1');
    http.expectOne('/api/v1/entregas/e1').flush({
      id: 'e1', estado: 'em-andamento',
      fluxos: [{ id: 'f1', fatias: [{ codigo: 'E1', comFlag: true }], etapas: [], permissoes: { podeAprovar: true } }],
    });
    const f = (await p).fluxos[0];
    expect(f.fatias[0].liberacao).toBeNull();
    expect(f.flagsDeProducao).toEqual([]);
    expect(f.permissoes?.podeLiberar).toBe(false);
    expect(f.permissoes?.podeDesligar).toBe(false);
    expect(f.permissoes?.podeReaplicar).toBe(false);
  });

  it('obter: campos da E7 presentes passam intactos', async () => {
    const liberacao = { estado: 'aguardando', semFlag: false, decididaPor: null, autoaprovacao: false };
    const flag = { fatia: 'E1', ligado: true, estado: 'aplicado', divergente: false };
    const p = api.obter('e1');
    http.expectOne('/api/v1/entregas/e1').flush({
      id: 'e1', estado: 'publicada-aguardando-liberacao',
      fluxos: [{ id: 'f1', fatias: [{ codigo: 'E1', comFlag: true, liberacao }], flagsDeProducao: [flag], etapas: [], permissoes: { podeLiberar: true, podeDesligar: true, podeReaplicar: true } }],
    });
    const f = (await p).fluxos[0];
    expect(f.fatias[0].liberacao).toEqual(liberacao);
    expect(f.flagsDeProducao).toEqual([flag]);
    expect(f.permissoes).toMatchObject({ podeLiberar: true, podeDesligar: true, podeReaplicar: true });
  });

  it('liberar: POST com as Fatias e o motivo', async () => {
    const p = api.liberar('e1', ['E1', 'E2'], 'motivo');
    const req = http.expectOne('/api/v1/entregas/e1/liberacao');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ fatias: ['E1', 'E2'], motivo: 'motivo' });
    req.flush({ entregaId: 'e1', estado: 'liberando', fatias: ['E1', 'E2'] }, { status: 202, statusText: 'Accepted' });
    await p;
  });

  it('liberar: lista vazia vai como [] e sem motivo não manda o campo', async () => {
    const p = api.liberar('e1', []);
    const req = http.expectOne('/api/v1/entregas/e1/liberacao');
    expect(req.request.body).toEqual({ fatias: [] });
    req.flush({ entregaId: 'e1', estado: 'concluida', fatias: [] }, { status: 202, statusText: 'Accepted' });
    await p;
  });

  it('reexecutarLiberacao: POST na rota da Fatia da Entrega', async () => {
    const p = api.reexecutarLiberacao('e1', 'E1');
    const req = http.expectOne('/api/v1/entregas/e1/fatias/E1/liberacao/reexecutar');
    expect(req.request.method).toBe('POST');
    req.flush({ entregaId: 'e1', estado: 'liberando', fatias: ['E1'] }, { status: 202, statusText: 'Accepted' });
    await p;
  });
});
