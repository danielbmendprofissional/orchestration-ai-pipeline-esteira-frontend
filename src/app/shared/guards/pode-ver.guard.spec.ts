import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { AplicacoesService } from '../../features/aplicacoes/aplicacoes.service';
import { podeVerGuard } from './pode-ver.guard';
import type { RotaData } from './rota-data';

@Component({ template: 'tela de aplicações' })
class TelaComponent {}
@Component({ template: 'sem acesso' })
class SemAcessoComponent {}

describe('[A1b] podeVerGuard', () => {
  let ligados: Set<string>;
  let podeVer: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    ligados = new Set(['A1']);
    podeVer = vi.fn(async () => false);
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ligados.has(c) } },
        { provide: AplicacoesService, useValue: { podeVerAplicacoes: podeVer } },
        provideRouter([
          {
            path: 'aplicacoes',
            canActivate: [podeVerGuard],
            data: { feature: 'A1', featurePapel: 'A1b' } satisfies RotaData,
            children: [
              { path: '', component: TelaComponent },
              { path: ':id', component: TelaComponent },
            ],
          },
          { path: 'sem-acesso', component: SemAcessoComponent },
        ]),
      ],
    });
  });

  it('com A1b desligado abre a rota sem nem consultar a permissão', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/aplicacoes');

    expect(harness.routeNativeElement?.textContent).toContain('tela de aplicações');
    expect(podeVer).not.toHaveBeenCalled();
  });

  it.each(['/aplicacoes', '/aplicacoes/abc'])('com A1b ligado e podeVer falso, %s cai em /sem-acesso', async (url) => {
    ligados.add('A1b');
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl(url);

    expect(TestBed.inject(Router).url).toBe('/sem-acesso');
    expect(harness.routeNativeElement?.textContent).toContain('sem acesso');
  });

  it('com A1b ligado e podeVer verdadeiro, abre a rota', async () => {
    ligados.add('A1b');
    podeVer.mockResolvedValue(true);
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/aplicacoes/abc');

    expect(TestBed.inject(Router).url).toBe('/aplicacoes/abc');
    expect(harness.routeNativeElement?.textContent).toContain('tela de aplicações');
  });
});
