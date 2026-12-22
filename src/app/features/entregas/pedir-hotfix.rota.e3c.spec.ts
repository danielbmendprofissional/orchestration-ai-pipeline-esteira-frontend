import { routes } from '../../app.routes';
import { featureGuard } from '../../shared/guards/feature.guard';
import type { RotaData } from '../../shared/guards/rota-data';

describe('[E3c] rota /entregas/pedir-hotfix', () => {
  const filhas = routes.find((r) => r.path === '')!.children ?? [];
  const rota = filhas.find((r) => r.path === 'entregas/pedir-hotfix');

  it('existe atrás do featureGuard com Features:E3c (flag ausente = a rota nem casa)', () => {
    expect(rota).toBeDefined();
    expect(rota?.canMatch).toContain(featureGuard);
    expect((rota?.data as RotaData).feature).toBe('E3c');
  });

  it('vem antes de entregas/:id e não tem item de menu', () => {
    expect(filhas.indexOf(rota!)).toBeLessThan(filhas.findIndex((r) => r.path === 'entregas/:id'));
    expect((rota?.data as RotaData).menu).toBeUndefined();
  });
});
