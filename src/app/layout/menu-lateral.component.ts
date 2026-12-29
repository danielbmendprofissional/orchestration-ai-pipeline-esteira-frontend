import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { LogoComponent } from '../shared/ui/logo/logo.component';
import { ICONES_DO_SHELL } from './icones';
import type { ItemMenu } from './menu';

/**
 * Menu lateral (DESIGN.md, Layout): 240 px com texto; abaixo de 1100 px vira coluna de ícones de 64 px;
 * abaixo de 760 px vira barra no topo. Só ícones não é só visual: o rótulo continua no DOM (`sr-only`).
 */
@Component({
  selector: 'est-menu-lateral',
  imports: [RouterLink, NgIcon, LogoComponent],
  providers: [provideIcons(ICONES_DO_SHELL)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <nav aria-label="Principal" class="menu max-md:z-10">
      <a routerLink="/" class="brand rail:justify-start md:justify-center">
        <est-logo />
        <span class="sr-only rail:not-sr-only">Esteira</span>
      </a>
      <ul class="flex min-w-0 gap-1 overflow-x-auto md:w-full md:flex-col md:gap-0 md:overflow-visible">
        @for (item of itens(); track item.caminho) {
          <li>
            <a
              [routerLink]="item.caminho"
              [class.on]="ativo() === item.caminho"
              [attr.aria-current]="ativo() === item.caminho ? 'page' : null"
              [title]="item.rotulo"
              class="ni max-rail:mx-auto"
              [class.filho]="item.filho"
            >
              <ng-icon [name]="item.icone" size="16" aria-hidden="true" />
              <span class="sr-only rail:not-sr-only">{{ item.rotulo }}</span>
              @if (contadores()[item.caminho]; as total) {
                <span data-testid="contador-menu" aria-hidden="true" class="cnt">{{ total }}</span>
                <span class="sr-only">{{ total }} {{ total === 1 ? 'decisão' : 'decisões' }}</span>
              }
            </a>
          </li>
        }
      </ul>
      <ng-content />
    </nav>
  `,
})
export class MenuLateralComponent {
  readonly itens = input.required<ItemMenu[]>();
  /** Número ao lado do item, por caminho (E3b: decisões esperando a pessoa); zero ou ausente não aparece. */
  readonly contadores = input<Record<string, number>>({});

  private readonly router = inject(Router);
  private readonly url = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map((e) => e.urlAfterRedirects)), {
    initialValue: this.router.url,
  });
  /** Um só item marcado: o de caminho mais longo que cobre a tela (em /entregas/abrir, "Abrir Entrega" e não "Entregas"). */
  protected readonly ativo = computed(() => {
    const url = this.url().split(/[?#]/)[0];
    return this.itens()
      .map((i) => i.caminho)
      .filter((c) => url === c || (c !== '/' && url.startsWith(c + '/')))
      .sort((a, b) => b.length - a.length)[0] ?? null;
  });
}
