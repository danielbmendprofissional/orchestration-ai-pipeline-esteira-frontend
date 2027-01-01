import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideFileText, lucideGitPullRequest, lucideHourglass, lucideLoader, lucidePackageCheck, lucideTrash2, lucideTriangleAlert } from '@ng-icons/lucide';
import { rotuloDoEstado, type TomDoBadge } from '../fatias.apresentacao';

const TONS: Record<TomDoBadge, string> = { neutro: 'neutro', azul: 'blue', ambar: 'run', vermelho: 'bad' };

/** Badge de estado da Fatia (DESIGN.md): pílula com ícone e texto, sem barra. A cor só reforça o que o texto já diz. */
@Component({
  selector: 'est-estado-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideFileText, lucideGitPullRequest, lucideHourglass, lucideLoader, lucidePackageCheck, lucideTrash2, lucideTriangleAlert })],
  template: `
    <span data-testid="estado-badge" class="pill" [class]="tom()" [class.riscado]="rotulo().texto === 'Excluída'" [attr.data-tom]="rotulo().tom">
      <ng-icon [name]="rotulo().icone" [class.spin]="rotulo().icone === 'lucideLoader'" aria-hidden="true" />
      <span class="tx">{{ rotulo().texto }}</span>
    </span>
  `,
})
export class EstadoBadgeComponent {
  readonly estado = input.required<string>();
  readonly emCorrecao = input(false);
  /** Estado da `LiberacaoDaFatia` (E7b), quando a linha traz; ele manda sobre `estado`. */
  readonly liberacao = input<string | null>(null);

  protected readonly rotulo = computed(() => rotuloDoEstado(this.estado(), this.emCorrecao(), this.liberacao()));
  protected readonly tom = computed(() => TONS[this.rotulo().tom]);
}
