import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleCheck, lucideCircleHelp, lucideCircleX, lucideClock, lucideTriangleAlert } from '@ng-icons/lucide';
import { CLASSES_DO_TOM } from '../../entregas/entregas.apresentacao';
import type { EstadoApresentado } from '../excecoes.apresentacao';

/** Pílula do estado da Exceção: ícone + texto, a cor só reforça (DESIGN.md). */
@Component({
  selector: 'est-excecao-estado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideCircleCheck, lucideCircleHelp, lucideCircleX, lucideClock, lucideTriangleAlert })],
  template: `
    <span
      data-testid="estado"
      class="inline-flex w-fit max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-semibold shadow-edge"
      [class]="classes()"
    >
      <ng-icon [name]="estado().icone" size="14" aria-hidden="true" class="shrink-0" />
      <span class="break-words">{{ estado().texto }}</span>
    </span>
  `,
})
export class ExcecaoEstadoComponent {
  readonly estado = input.required<EstadoApresentado>();
  protected classes(): string {
    return CLASSES_DO_TOM[this.estado().tom];
  }
}
