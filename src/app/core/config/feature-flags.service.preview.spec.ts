import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService as Real } from './feature-flags.service';
import { FeatureFlagsService } from './feature-flags.service.preview';

describe('[E7b] FeatureFlagsService do preview', () => {
  it('mantém a superfície pública do serviço real', () => {
    const publicos = (c: { prototype: object }) => Object.getOwnPropertyNames(c.prototype).filter((n) => n !== 'constructor').sort();
    expect(publicos(FeatureFlagsService)).toEqual(publicos(Real));
  });

  it('liga E7b por cima do features.json e mantém as outras flags; sem arquivo, só a do preview', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const servico = TestBed.inject(FeatureFlagsService);
    const http = TestBed.inject(HttpTestingController);
    const pronto = servico.carregar();
    http.expectOne('/features.json').flush({ P1: true, E7b: false, P2: false });
    await pronto;
    expect(servico.isEnabled('E7b')).toBe(true);
    expect(servico.isEnabled('P1')).toBe(true);
    expect(servico.isEnabled('P2')).toBe(false);

    const falhou = servico.carregar();
    http.expectOne('/features.json').error(new ProgressEvent('error'));
    await falhou;
    expect(servico.isEnabled('E7b')).toBe(true);
    expect(servico.isEnabled('P1')).toBe(false);
  });
});
