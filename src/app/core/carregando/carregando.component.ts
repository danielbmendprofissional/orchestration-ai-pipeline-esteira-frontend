import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
} from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CarregandoService } from './carregando.service';

/** Resposta mais rápida que isto não mostra nada: evita a bolinha piscando. */
export const ATRASO_DO_CARREGANDO_MS = 250;

/** Bolinha de carregando no meio da tela. Não bloqueia cliques. */
@Component({
  selector: 'est-carregando',
  template: `@if (visivel()) {
    <div class="est-girando" role="status" aria-label="Carregando"></div>
  }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CarregandoComponent {
  private readonly carregando = inject(CarregandoService);
  protected readonly visivel = signal(false);

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => {
        if (e instanceof NavigationStart) this.carregando.navegacao(true);
        if (
          e instanceof NavigationEnd ||
          e instanceof NavigationCancel ||
          e instanceof NavigationError
        ) {
          this.carregando.navegacao(false);
        }
      });

    effect((limpar) => {
      if (!this.carregando.ocupado()) {
        this.visivel.set(false);
        return;
      }
      const atraso = setTimeout(() => this.visivel.set(true), ATRASO_DO_CARREGANDO_MS);
      limpar(() => clearTimeout(atraso));
    });
  }
}
