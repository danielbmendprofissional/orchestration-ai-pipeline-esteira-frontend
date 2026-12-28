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
  host: { class: 'block' },
  template: `
    <nav
      aria-label="Principal"
      class="bg-rail border-line sticky top-0 z-10 flex items-center gap-1 border-b px-3 py-2 md:h-dvh md:flex-col md:items-stretch md:border-r md:border-b-0 md:px-2.5 md:py-4 rail:px-3"
    >
      <a
        routerLink="/"
        class="mr-auto flex items-center gap-2.5 rounded-md p-0.5 md:mr-0 md:mb-5 md:justify-center rail:justify-start rail:px-2"
      >
        <est-logo />
        <span class="text-fg sr-only text-lg font-bold tracking-tight rail:not-sr-only">Esteira</span>
      </a>
      <ul class="flex min-w-0 gap-1 overflow-x-auto md:flex-col md:overflow-visible">
        @for (item of itens(); track item.caminho) {
          <li>
            <a
              [routerLink]="item.caminho"
              [class.bg-surface-2]="ativo() === item.caminho"
              [class.text-white]="ativo() === item.caminho"
              [class.shadow-edge]="ativo() === item.caminho"
              [attr.aria-current]="ativo() === item.caminho ? 'page' : null"
              [title]="item.rotulo"
              class="text-fg-muted hover:bg-surface-2 hover:text-fg flex h-10 w-11 items-center justify-center gap-2.5 rounded-md rail:w-auto rail:justify-start rail:px-2.5"
            >
              <ng-icon [name]="item.icone" size="16" aria-hidden="true" />
              <span class="sr-only rail:not-sr-only">{{ item.rotulo }}</span>
              @if (contadores()[item.caminho]; as total) {
                <span data-testid="contador-menu" aria-hidden="true" class="bg-brand rounded-full px-1.5 text-xs font-semibold text-white rail:ml-auto">{{ total }}</span>
                <span class="sr-only">{{ total }} {{ total === 1 ? 'decisão' : 'decisões' }}</span>
              }
            </a>
          </li>
        }
      </ul>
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
