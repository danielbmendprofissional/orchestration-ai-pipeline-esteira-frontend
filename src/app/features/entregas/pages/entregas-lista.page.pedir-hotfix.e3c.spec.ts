import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregasListaPage } from './entregas-lista.page';

@Component({ template: '' })
class Vazia {}

describe('[E3c] EntregasListaPage: botão Pedir hotfix', () => {
  let harness: RouterTestingHarness;
  const botao = () => (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('[data-testid="pedir-hotfix"]');

  async function abrir(flags: string[]) {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'entregas', component: EntregasListaPage }, { path: 'entregas/pedir-hotfix', component: Vazia }]),
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flags.includes(c) } },
      ],
    });
    harness = await RouterTestingHarness.create('/entregas');
    await harness.fixture.whenStable();
  }

  it('com Features:E3c ligada mostra o botão Pedir hotfix, que leva a /entregas/pedir-hotfix', async () => {
    await abrir(['E1b', 'E1c', 'E3c']);
    expect(botao()?.textContent).toContain('Pedir hotfix');
    expect(botao()?.getAttribute('href')).toBe('/entregas/pedir-hotfix');
  });

  it('com Features:E3c desligada não há botão', async () => {
    await abrir(['E1b', 'E1c']);
    expect(botao()).toBeNull();
  });
});
