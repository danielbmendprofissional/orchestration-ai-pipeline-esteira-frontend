import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EntregasApiService } from './entregas-api.service';

describe('[E4c] EntregasApiService (orquestração)', () => {
  let api: EntregasApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(EntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('obter: API sem a E4 (campos ausentes) vira defaults seguros, sem erro', async () => {
    const p = api.obter('e1');
    http.expectOne('/api/v1/entregas/e1').flush({
      id: 'e1', aplicacao: { id: 'a', nome: 'A' }, abertaPor: { nome: 'B' }, abertaEm: '2026-11-27T10:00:00Z', estado: 'em-andamento',
      fluxos: [{ id: 'f1', projeto: { id: 'p', nome: 'P' }, tipoMudanca: 'feature', fatias: [{ codigo: 'E1', comFlag: true }], etapas: [{ etapa: 'qa', estado: 'executando', atualizadaEm: '2026-11-27T10:00:00Z' }] }],
    });
    const f = (await p).fluxos[0];
    expect(f.estado).toBe('em-andamento');
    expect(f.posicaoNaFila).toBeNull();
    expect(f.ocupadoPor).toBeNull();
    expect(f.superadoPor).toBeNull();
    expect(f.permissoes?.podeSubstituir).toBeFalsy();
    expect(f.permissoes?.podeReexecutar).toBeFalsy();
    expect(f.fatias[0].flagLigadoNoQaAteOProximoDeploy).toBe(false);
    expect(f.etapas[0].deploys).toEqual([]);
    expect(f.etapas[0].podeReexecutar).toBe(false);
    expect(f.etapas[0].tentativas).toBe(0);
  });

  it('obter: campos novos presentes passam intactos', async () => {
    const p = api.obter('e1');
    http.expectOne('/api/v1/entregas/e1').flush({
      id: 'e1', estado: 'em-andamento',
      fluxos: [{ id: 'f1', estado: 'em-fila', posicaoNaFila: 2, ocupadoPor: 'f0', superadoPor: null, permissoes: { podeSubstituir: true },
        fatias: [{ codigo: 'E1', comFlag: true, flagLigadoNoQaAteOProximoDeploy: true }],
        etapas: [{ etapa: 'hml', estado: 'falhou', podeReexecutar: true, tentativas: 2, deploys: [{ destino: 'k8s', estado: 'falhou' }] }] }],
    });
    const f = (await p).fluxos[0];
    expect(f.estado).toBe('em-fila');
    expect(f.posicaoNaFila).toBe(2);
    expect(f.ocupadoPor).toBe('f0');
    expect(f.permissoes?.podeSubstituir).toBe(true);
    expect(f.fatias[0].flagLigadoNoQaAteOProximoDeploy).toBe(true);
    expect(f.etapas[0].deploys).toEqual([{ destino: 'k8s', estado: 'falhou' }]);
    expect(f.etapas[0].podeReexecutar).toBe(true);
  });

  it('substituir: POST na rota do Fluxo com o motivo', async () => {
    const p = api.substituir('e1', 'f1', 'urgência de produção');
    const req = http.expectOne('/api/v1/entregas/e1/fluxos/f1/substituir');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ motivo: 'urgência de produção' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await p;
  });

  it('reexecutar: POST na rota da Etapa; reconstruir só vai quando marcado', async () => {
    const a = api.reexecutar('e1', 'f1', 'hml', false);
    const r1 = http.expectOne('/api/v1/entregas/e1/fluxos/f1/etapas/hml/reexecutar');
    expect(r1.request.method).toBe('POST');
    expect(r1.request.body).toEqual({});
    r1.flush(null, { status: 204, statusText: 'No Content' });
    await a;
    const b = api.reexecutar('e1', 'f1', 'hml', true);
    const r2 = http.expectOne('/api/v1/entregas/e1/fluxos/f1/etapas/hml/reexecutar');
    expect(r2.request.body).toEqual({ reconstruir: true });
    r2.flush(null, { status: 204, statusText: 'No Content' });
    await b;
  });
});
