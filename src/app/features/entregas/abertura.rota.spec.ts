import { routes } from '../../app.routes';
import { featureGuard } from '../../shared/guards/feature.guard';
import type { RotaData } from '../../shared/guards/rota-data';

describe('[E1a] rota /entregas/abrir', () => {
  const filhas = routes.find((r) => r.path === '')!.children ?? [];
  const abrir = filhas.find((r) => r.path === 'entregas/abrir');

  it('existe atrás do featureGuard com Features:E1a (flag ausente = a rota nem casa)', () => {
    expect(abrir).toBeDefined();
    expect(abrir?.canMatch).toContain(featureGuard);
    expect((abrir?.data as RotaData).feature).toBe('E1a');
  });

  it('tem o item de menu Abrir Entrega, que o menu só mostra com a flag (E1a.6)', () => {
    expect((abrir?.data as RotaData).menu?.rotulo).toBe('Abrir Entrega');
  });

  it('vem antes de entregas/:id, senão "abrir" seria lido como id', () => {
    expect(filhas.indexOf(abrir!)).toBeLessThan(filhas.findIndex((r) => r.path === 'entregas/:id'));
  });
});
