import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ListaDeEntregasApiService } from './lista-entregas-api.service';

describe('[E1c] ListaDeEntregasApiService com busca e Aplicações', () => {
  let api: ListaDeEntregasApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ListaDeEntregasApiService);
    http = TestBed.inject(HttpTestingController);
  });

  it('manda grupo, busca e um aplicacaoId por Aplicação na lista', () => {
    api.listar('todas', { pagina: 1, tamanho: 10, busca: 'pix & 50%', aplicacaoIds: ['a', 'b'] }).catch(() => undefined);

    const req = http.expectOne((r) => r.url === '/api/v1/entregas');
    expect(req.request.params.get('grupo')).toBe('todas');
    expect(req.request.params.get('busca')).toBe('pix & 50%');
    expect(req.request.params.getAll('aplicacaoId')).toEqual(['a', 'b']);
  });

  it('manda a mesma busca e as mesmas Aplicações nas contagens, sem grupo', () => {
    api.contagens({ busca: 'pix', aplicacaoIds: ['a', 'b'] }).catch(() => undefined);

    const req = http.expectOne((r) => r.url === '/api/v1/entregas/contagens');
    expect(req.request.params.get('busca')).toBe('pix');
    expect(req.request.params.getAll('aplicacaoId')).toEqual(['a', 'b']);
    expect(req.request.params.has('grupo')).toBe(false);
  });

  it('sem filtro não manda busca nem aplicacaoId', () => {
    api.listar('abertas', { pagina: 1, tamanho: 10, busca: '', aplicacaoIds: [] }).catch(() => undefined);

    const req = http.expectOne((r) => r.url === '/api/v1/entregas');
    expect(req.request.params.keys()).toEqual(['grupo']);
  });
});
