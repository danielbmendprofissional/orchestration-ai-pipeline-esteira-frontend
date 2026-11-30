import { Route } from '@angular/router';
import { itensDeMenu } from './layout/menu';
import { ICONES_DO_SHELL } from './layout/icones';
import { featureGuard } from './shared/guards/feature.guard';
import type { RotaData } from './shared/guards/rota-data';
import { routes } from './app.routes';

const filhasDoShell = (routes.find((r) => r.path === '')!.children ?? []) as Route[];

describe('[E2b] rota das Exceções', () => {
  const rota = filhasDoShell.find((r) => r.path === 'excecoes');

  it('declara /excecoes atrás do flag E2b (canMatch), com item de menu "Exceções"', () => {
    const data = rota?.data as RotaData;

    expect(data.feature).toBe('E2b');
    expect(data.menu?.rotulo).toBe('Exceções');
    expect(rota?.canMatch).toContain(featureGuard);
  });

  it('a gaveta mora na URL: /excecoes/:id', () => {
    expect(rota?.children?.map((r) => r.path)).toEqual(['', ':id']);
  });

  it('sem o flag E2b o item some do menu; ligado, aponta para /excecoes; a API escopa por papel, então o menu não exige perfil', () => {
    expect(itensDeMenu(routes, ['mor'], () => false).map((i) => i.rotulo)).not.toContain('Exceções');
    expect(itensDeMenu(routes, [], (c) => c === 'E2b').filter((i) => i.rotulo === 'Exceções').map((i) => i.caminho)).toEqual(['/excecoes']);
    expect((rota?.data as RotaData).perfis).toBeUndefined();
  });

  it('o ícone do menu existe no shell', () => {
    expect(Object.keys(ICONES_DO_SHELL)).toContain((rota?.data as RotaData).menu?.icone);
  });
});
