import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import type { UsuarioLogado } from '../core/auth/auth-api.service';
import { ICONES_DO_SHELL } from './icones';

/** Pé do menu (protótipo, `.me`): ambiente e menu do usuário (nome, e-mail, perfis, Sair). */
@Component({
  selector: 'est-cabecalho',
  imports: [HlmDropdownMenuImports, NgIcon],
  providers: [provideIcons(ICONES_DO_SHELL)],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <header data-testid="conta" class="me max-md:flex max-md:border-t-0 max-md:p-0">
      <button
        type="button"
        class="hover:bg-surface-2 flex w-full items-center gap-2.5 rounded-md p-1 text-left"
        [hlmDropdownMenuTrigger]="menu"
      >
        <span class="av" aria-hidden="true">{{ iniciais() }}</span>
        <span class="sr-only min-w-0 rail:not-sr-only">
          <span class="block truncate">{{ usuario().nome }}</span>
          <small class="text-fg-dim block truncate text-2xs">{{ ambiente() }} · {{ perfis() }}</small>
        </span>
      </button>
    </header>

    <ng-template #menu>
      <div hlmDropdownMenu class="w-64">
        <div hlmDropdownMenuLabel class="flex flex-col gap-0.5">
          <span class="text-fg font-semibold">{{ usuario().nome }}</span>
          <span class="text-fg-muted font-normal">{{ usuario().email }}</span>
          <span class="text-fg-dim font-mono text-2xs font-normal">{{ perfis() }}</span>
        </div>
        <div hlmDropdownMenuSeparator></div>
        <button type="button" hlmDropdownMenuItem (triggered)="sair.emit()">
          <ng-icon name="lucideLogOut" aria-hidden="true" />
          Sair
        </button>
      </div>
    </ng-template>
  `,
})
export class CabecalhoComponent {
  readonly ambiente = input.required<string>();
  readonly usuario = input.required<UsuarioLogado>();
  readonly sair = output<void>();

  protected readonly iniciais = computed(() => this.usuario().nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join(''));
  protected readonly perfis = computed(() => this.usuario().perfis.join(', ') || 'sem perfil');
}
