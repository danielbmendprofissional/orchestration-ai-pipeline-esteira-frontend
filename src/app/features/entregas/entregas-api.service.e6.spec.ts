import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EntregasApiService } from './entregas-api.service';

const SEM_CORPO = { status: 202, statusText: 'Accepted' };

describe('[E6] EntregasApiService (cancelamento e rollback)', () => {
  let api: EntregasApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(EntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('obter: API sem a E6 (campos ausentes) vira defaults seguros', async () => {
    const p = api.obter('e1');
    http.expectOne('/api/v1/entregas/e1').flush({
      id: 'e1', estado: 'em-andamento',
      fluxos: [{ id: 'f1', fatias: [{ codigo: 'E1', comFlag: true }], etapas: [], permissoes: { podeAprovar: true } }],
    });
    const f = (await p).fluxos[0];
    expect(f.cancelamento).toBeNull();
    expect(f.rollback).toBeNull();
    expect(f.fatias[0].comContract).toBe(false);
    expect(f.permissoes?.podeCancelar).toBe(false);
    expect(f.permissoes?.podeReverter).toBe(false);
    expect(f.permissoes?.podeVoltarEntrega).toBe(false);
    expect(f.permissoes?.motivoDeNaoPoder).toEqual({});
  });

  it('obter: campos da E6 presentes passam intactos', async () => {
    const p = api.obter('e1');
    http.expectOne('/api/v1/entregas/e1').flush({
      id: 'e1', estado: 'em-rollback',
      fluxos: [{
        id: 'f1', fatias: [{ codigo: 'E1', comFlag: true, comContract: true }], etapas: [],
        cancelamento: { destino: 'absorver', motivo: 'o negócio desistiu', por: 'Ana', em: '2026-12-18T10:00:00Z' },
        rollback: { estado: 'falhou', shaAlvo: 'abc1234', motivo: 'quebrou', por: 'Bia', contractIgnorado: true },
        permissoes: { podeCancelar: true, podeReverter: false, podeVoltarEntrega: true, motivoDeNaoPoder: { reverter: 'rollback.ja-em-rollback' } },
      }],
    });
    const f = (await p).fluxos[0];
    expect(f.fatias[0].comContract).toBe(true);
    expect(f.cancelamento?.destino).toBe('absorver');
    expect(f.rollback?.shaAlvo).toBe('abc1234');
    expect(f.permissoes?.podeCancelar).toBe(true);
    expect(f.permissoes?.motivoDeNaoPoder).toEqual({ reverter: 'rollback.ja-em-rollback' });
  });

  it('cancelarFluxo: POST no Fluxo com destino, motivo e escopo (escopo só quando há)', async () => {
    const a = api.cancelarFluxo('e1', 'f1', { destino: 'reverter', motivo: 'negócio desistiu', escopo: 'desvincular' });
    const r1 = http.expectOne('/api/v1/entregas/e1/fluxos/f1/cancelar');
    expect(r1.request.method).toBe('POST');
    expect(r1.request.body).toEqual({ destino: 'reverter', motivo: 'negócio desistiu', escopo: 'desvincular' });
    r1.flush(null, SEM_CORPO);
    await a;
    const b = api.cancelarFluxo('e1', 'f1', { destino: 'absorver', motivo: 'negócio desistiu', escopo: null });
    const r2 = http.expectOne('/api/v1/entregas/e1/fluxos/f1/cancelar');
    expect(r2.request.body).toEqual({ destino: 'absorver', motivo: 'negócio desistiu' });
    r2.flush(null, SEM_CORPO);
    await b;
  });

  it('cancelarEntrega: POST na Entrega com destino e motivo, sem escopo', async () => {
    const p = api.cancelarEntrega('e1', { destino: 'absorver', motivo: 'negócio desistiu' });
    const r = http.expectOne('/api/v1/entregas/e1/cancelar');
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ destino: 'absorver', motivo: 'negócio desistiu' });
    r.flush(null, SEM_CORPO);
    await p;
  });

  it('pedirRollback: motivo; ignorarContract e motivoContract só quando marcados', async () => {
    const a = api.pedirRollback('e1', 'f1', { motivo: 'produção quebrou', ignorarContract: false, motivoContract: null });
    const r1 = http.expectOne('/api/v1/entregas/e1/fluxos/f1/rollback');
    expect(r1.request.method).toBe('POST');
    expect(r1.request.body).toEqual({ motivo: 'produção quebrou' });
    r1.flush(null, SEM_CORPO);
    await a;
    const b = api.pedirRollback('e1', 'f1', { motivo: 'produção quebrou', ignorarContract: true, motivoContract: 'o MOR assume o risco' });
    const r2 = http.expectOne('/api/v1/entregas/e1/fluxos/f1/rollback');
    expect(r2.request.body).toEqual({ motivo: 'produção quebrou', ignorarContract: true, motivoContract: 'o MOR assume o risco' });
    r2.flush(null, SEM_CORPO);
    await b;
  });

  it('voltarEntrega: POST /entregas/{id}/rollback', async () => {
    const p = api.voltarEntrega('e1', { motivo: 'produção quebrou', ignorarContract: false, motivoContract: null });
    const r = http.expectOne('/api/v1/entregas/e1/rollback');
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual({ motivo: 'produção quebrou' });
    r.flush(null, SEM_CORPO);
    await p;
  });

  it('reexecutarRollback: POST sem corpo na rota do Fluxo', async () => {
    const p = api.reexecutarRollback('e1', 'f1');
    const r = http.expectOne('/api/v1/entregas/e1/fluxos/f1/rollback/reexecutar');
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toBeNull();
    r.flush(null, SEM_CORPO);
    await p;
  });
});
