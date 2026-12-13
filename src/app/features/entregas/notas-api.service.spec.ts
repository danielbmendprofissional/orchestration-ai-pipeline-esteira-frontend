import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NotasApiService } from './notas-api.service';

const BASE = '/api/v1/entregas/e1/fluxos/f1/notas';

describe('[E5] NotasApiService', () => {
  let api: NotasApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(NotasApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lê as Notas do Fluxo; campo nulo omitido vira null e lista omitida vira vazia', async () => {
    const r = api.obter('e1', 'f1');
    const req = http.expectOne(BASE);
    expect(req.request.method).toBe('GET');
    req.flush({
      estado: 'pronta',
      notas: [{ codigoFatia: 'E5', titulo: 'Notas', texto: 'Texto', origem: 'gerada', versao: 1 }],
      permissoes: { podeEditar: true, podeGerar: false },
    });
    const n = await r;
    expect(n.notas[0].editadaPor).toBeNull();
    expect(n.notas[0].editadaEm).toBeNull();
    expect(n.mudancasTecnicas).toBeNull();
    expect(n.permissoes.podeEditar).toBe(true);
  });

  it('versao numérica em string é normalizada para número', async () => {
    const r = api.obter('e1', 'f1');
    http.expectOne(BASE).flush({
      estado: 'pronta', notas: [{ codigoFatia: 'E5', titulo: 'T', texto: 'x', origem: 'gerada', versao: '3' }], permissoes: { podeEditar: true, podeGerar: false },
    });
    expect((await r).notas[0].versao).toBe(3);
  });

  it('mantém as mudanças técnicas quando vêm', async () => {
    const r = api.obter('e1', 'f1');
    http.expectOne(BASE).flush({
      estado: 'pronta', notas: [], permissoes: { podeEditar: false, podeGerar: false },
      mudancasTecnicas: { endpoints: [{ metodo: 'GET', caminho: '/a', mudanca: 'adicionado' }], rotas: [], screenshots: [], recebidoEm: '2026-12-13T10:00:00Z' },
    });
    const n = await r;
    expect(n.mudancasTecnicas?.endpoints[0].resumo).toBeNull();
  });

  it('gerar faz POST em /gerar sem corpo', async () => {
    const r = api.gerar('e1', 'f1');
    const req = http.expectOne(`${BASE}/gerar`);
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await r;
  });

  it('editar faz PUT com texto e versão; o código da Fatia vai codificado na URL', async () => {
    const r = api.editar('e1', 'f1', 'E5/x', 'novo texto', 2);
    const req = http.expectOne(`${BASE}/E5%2Fx`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ texto: 'novo texto', versao: 2 });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await r;
  });

  it('regenerar faz POST em /regenerar sem corpo', async () => {
    const r = api.regenerar('e1', 'f1', 'E5');
    const req = http.expectOne(`${BASE}/E5/regenerar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(null, { status: 204, statusText: 'No Content' });
    await r;
  });
});
