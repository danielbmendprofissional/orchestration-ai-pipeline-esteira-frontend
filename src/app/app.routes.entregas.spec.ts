import { TestBed } from '@angular/core/testing';
import { Route } from '@angular/router';
import { FeatureFlagsService } from './core/config/feature-flags.service';
import { itensDeMenu } from './layout/menu';
import { ICONES_DO_SHELL } from './layout/icones';
import { featureGuard } from './shared/guards/feature.guard';
import type { RotaData } from './shared/guards/rota-data';
import { routes } from './app.routes';

const filhas = (routes.find((r) => r.path === '')!.children ?? []) as Route[];
const rota = () => filhas.find((r) => r.path === 'entregas');
const ligadas = (...codigos: string[]) => (c: string) => codigos.includes(c);
const rotulos = (...codigos: string[]) => itensDeMenu(routes, ['mor'], ligadas(...codigos)).map((i) => i.rotulo);

function casa(...codigos: string[]): boolean {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: FeatureFlagsService, useValue: { isEnabled: ligadas(...codigos) } }] });
  return TestBed.runInInjectionContext(() => featureGuard(rota()!, [], undefined as never)) as boolean;
}

describe('[E1c] rota /entregas e item de menu', () => {
  it('declara /entregas atrás do featureGuard, com Features:E1c, exigindo a E1b, e item de menu "Entregas"', () => {
    const data = rota()?.data as RotaData | undefined;

    expect(data?.feature).toBe('E1c');
    expect(data?.requer).toBe('E1b');
    expect(data?.menu?.rotulo).toBe('Entregas');
    expect(rota()?.canMatch).toContain(featureGuard);
    expect(Object.keys(ICONES_DO_SHELL)).toContain(data?.menu?.icone);
  });

  it('a rota só casa com E1c e E1b ligadas', () => {
    expect(rota()).toBeDefined();
    expect(casa()).toBe(false);
    expect(casa('E1c')).toBe(false);
    expect(casa('E1b')).toBe(false);
    expect(casa('E1c', 'E1b')).toBe(true);
  });

  it('o menu "Entregas" aponta para /entregas só com as duas flags', () => {
    expect(rotulos()).not.toContain('Entregas');
    expect(rotulos('E1c')).not.toContain('Entregas');
    expect(rotulos('E1b')).not.toContain('Entregas');
    expect(itensDeMenu(routes, [], ligadas('E1c', 'E1b')).filter((i) => i.rotulo === 'Entregas').map((i) => i.caminho)).toEqual(['/entregas']);
  });
});
