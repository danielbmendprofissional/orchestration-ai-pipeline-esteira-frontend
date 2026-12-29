import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleCheck, lucideCircleHelp, lucideCircleX, lucideClock, lucideTriangleAlert } from '@ng-icons/lucide';
import { CLASSE_DO_TOM, type EstadoApresentado } from '../excecoes.apresentacao';

/** Estado da Exceção: pílula (gaveta) ou só o ícone (linha da lista, com o texto para leitor de tela). */
@Component({
  selector: 'est-excecao-estado',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideCircleCheck, lucideCircleHelp, lucideCircleX, lucideClock, lucideTriangleAlert })],
  template: `
    <span data-testid="estado" [class]="(compacto() ? 'stat ' : 'pill ') + classe()" [attr.title]="compacto() ? estado().texto : null">
      <ng-icon class="i" [name]="estado().icone" [size]="compacto() ? '16' : '13'" aria-hidden="true" />
      <span [class.sr-only]="compacto()">{{ estado().texto }}</span>
    </span>
  `,
})
export class ExcecaoEstadoComponent {
  readonly estado = input.required<EstadoApresentado>();
  readonly compacto = input(false);
  protected classe(): string {
    return CLASSE_DO_TOM[this.estado().tom];
  }
}
