import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EntregasApiService } from './entregas-api.service';

const corpo = { etapa: 'qa', estado: 'concluido', decididaPor: 'Bia', decididaEm: '2026-11-28T10:00:00Z', motivoDaDecisao: null, autoaprovacao: false, confirmadaEm: null, atualizadaEm: '2026-11-28T10:00:00Z' };

describe('[E3] EntregasApiService (aprovações)', () => {
  let api: EntregasApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(EntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('aprovar: POST na rota da Etapa com o motivo', async () => {
    const p = api.aprovar('e1', 'f1', 'qa', 'Único aprovador.');
    const req = http.expectOne('/api/v1/entregas/e1/fluxos/f1/etapas/qa/aprovar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ motivo: 'Único aprovador.' });
    req.flush(corpo);
    expect((await p).estado).toBe('concluido');
  });

  it('aprovar sem motivo manda corpo vazio', async () => {
    const p = api.aprovar('e1', 'f1', 'hml', null);
    const req = http.expectOne('/api/v1/entregas/e1/fluxos/f1/etapas/hml/aprovar');
    expect(req.request.body).toEqual({});
    req.flush(corpo);
    await p;
  });

  it('reprovar: POST com o motivo', async () => {
    const p = api.reprovar('e1', 'f1', 'hml', 'Regressão no extrato.');
    const req = http.expectOne('/api/v1/entregas/e1/fluxos/f1/etapas/hml/reprovar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ motivo: 'Regressão no extrato.' });
    req.flush({ ...corpo, estado: 'reprovada' });
    expect((await p).estado).toBe('reprovada');
  });

  it('confirmar produção: POST na rota prd/confirmar', async () => {
    const p = api.confirmar('e1', 'f1', null);
    const req = http.expectOne('/api/v1/entregas/e1/fluxos/f1/etapas/prd/confirmar');
    expect(req.request.method).toBe('POST');
    req.flush({ ...corpo, etapa: 'prd' });
    expect((await p).etapa).toBe('prd');
  });

  it('obter normaliza os campos novos da Etapa e as permissões do Fluxo (ausente vira nulo/tudo false)', async () => {
    const p = api.obter('e1');
    http.expectOne('/api/v1/entregas/e1').flush({
      id: 'e1', aplicacao: { id: 'a1', nome: 'V' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-11-27T10:00:00Z', estado: 'em-andamento',
      fluxos: [
        { id: 'f1', projeto: { id: 'p1', nome: 'api' }, tipoMudanca: 'feature', sha: null, fatias: [], etapas: [{ etapa: 'qa', estado: 'reprovada', decididaPor: 'Bia', atualizadaEm: 'x' }] },
        { id: 'f2', projeto: { id: 'p2', nome: 'web' }, tipoMudanca: 'feature', sha: null, fatias: [], etapas: [], permissoes: { podeAprovar: true, podeReprovar: true, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: true } },
      ],
    });
    const e = await p;
    const qa = e.fluxos[0].etapas[0];
    expect(qa.decididaPor).toBe('Bia');
    expect(qa.motivoDaDecisao).toBeNull();
    expect(qa.confirmadaEm).toBeNull();
    expect(qa.autoaprovacao).toBe(false);
    expect(e.fluxos[0].permissoes).toEqual({ podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false });
    expect(e.fluxos[1].permissoes?.seraAutoaprovacao).toBe(true);
  });
});
