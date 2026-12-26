import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BackupsApiService } from './backups-api.service';

describe('[X4] BackupsApiService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  it('lê os backups da Entrega e trata versão omitida como nula (critério 9)', async () => {
    const api = TestBed.inject(BackupsApiService);
    const http = TestBed.inject(HttpTestingController);
    const lido = api.listar('e/1');
    const req = http.expectOne('/api/v1/entregas/e%2F1/backups');
    expect(req.request.method).toBe('GET');
    req.flush([
      { nome: 'a.dump', projeto: 'valuto-api', versao: '1.2.0', feitoEm: '2026-12-20T10:00:00Z' },
      { nome: 'b.dump', projeto: 'valuto-api', feitoEm: '2026-12-19T10:00:00Z' },
    ]);
    expect((await lido).map((b) => b.versao)).toEqual(['1.2.0', null]);
    http.verify();
  });
});
