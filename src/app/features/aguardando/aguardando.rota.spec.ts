import { routes } from '../../app.routes';
import { itensDeMenu } from '../../layout/menu';
import { featureGuard } from '../../shared/guards/feature.guard';
import type { RotaData } from '../../shared/guards/rota-data';

describe('[E3b] rota /aguardando', () => {
  const raiz = routes.find((r) => r.path === '')!;
  const aguardando = raiz.children?.find((r) => r.path === 'aguardando');

  it('existe atrás do featureGuard com Features:E3b e tem o item de menu "Aguardando você"', () => {
    expect(aguardando).toBeDefined();
    expect(aguardando?.canMatch).toContain(featureGuard);
    const data = aguardando?.data as RotaData;
    expect(data.feature).toBe('E3b');
    expect(data.menu?.rotulo).toBe('Aguardando você');
  });

  it('flag desligada: o item de menu não existe; ligada: existe', () => {
    const rotulos = (ligadas: string[]) => itensDeMenu(raiz.children ?? [], [], (c) => ligadas.includes(c)).map((i) => i.rotulo);
    expect(rotulos([])).not.toContain('Aguardando você');
    expect(rotulos(['E3b'])).toContain('Aguardando você');
  });
});
