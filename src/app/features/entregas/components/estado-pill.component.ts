import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoader, lucideLock, lucideSkipForward, lucideBan, lucideTrash2, lucideUndo2 } from '@ng-icons/lucide';
import type { RotuloDeEstado } from '../entregas.apresentacao';

/** Pílula de estado (Entrega ou Etapa): ícone + texto, a cor só reforça (DESIGN.md). */
@Component({
  selector: 'est-estado-pill',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoader, lucideLock, lucideSkipForward, lucideBan, lucideTrash2, lucideUndo2 })],
  template: `
    <span class="pill" [class]="classe()">
      <ng-icon [name]="rotulo().icone" class="i" aria-hidden="true" [class.motion-safe:animate-spin]="rotulo().gira" />
      <span>{{ rotulo().texto }}</span>
    </span>
  `,
})
export class EstadoPillComponent {
  readonly rotulo = input.required<RotuloDeEstado>();
  protected classe(): string {
    return { neutro: '', azul: 'blue', ambar: 'run', verde: 'ok', vermelho: 'bad' }[this.rotulo().tom];
  }
}
