import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FatiasApiService } from './fatias-api.service';

describe('[E7b] FatiasApiService liberar depois e excluir', () => {
  let http: HttpTestingController;
  let api: FatiasApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(FatiasApiService);
  });

  it('listar aceita as abas novas', () => {
    void api.listar({ aba: 'aguardando' }, { pagina: 1, tamanho: 20 });
    const req = http.expectOne((r) => r.url === '/api/v1/fatias');
    expect(req.request.params.get('aba')).toBe('aguardando');
    req.flush({});
  });

  it('liberarDepois posta o motivo (ou corpo vazio) na rota da Fatia', async () => {
    const p = api.liberarDepois('a 1', 'X1', 'porque sim');
    const req = http.expectOne('/api/v1/aplicacoes/a 1/fatias/X1/liberar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ motivoAutoaprovacao: 'porque sim' });
    req.flush({ codigoFatia: 'X1', estado: 'liberando' });
    expect((await p).codigoFatia).toBe('X1');

    void api.liberarDepois('a1', 'X1');
    const sem = http.expectOne('/api/v1/aplicacoes/a1/fatias/X1/liberar');
    expect(sem.request.body).toEqual({});
    sem.flush({ codigoFatia: 'X1', estado: 'liberando' });
  });

  it('excluir posta o motivo', async () => {
    const p = api.excluir('a1', 'X1', 'motivo da exclusão');
    const req = http.expectOne('/api/v1/aplicacoes/a1/fatias/X1/excluir');
    expect(req.request.body).toEqual({ motivo: 'motivo da exclusão' });
    req.flush({ codigoFatia: 'X1', estado: 'excluida' });
    expect((await p).estado).toBe('excluida');
  });
});
