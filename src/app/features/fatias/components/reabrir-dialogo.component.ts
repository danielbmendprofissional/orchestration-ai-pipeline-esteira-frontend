import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';

let proximo = 0;

/**
 * Confirmação de Reabrir MR (burro): sem campo de texto (o comentário na MR é fixo, escrito pela API).
 * O erro de negócio não aparece aqui: a página o mostra no aviso da gaveta.
 */
@Component({
  selector: 'est-reabrir-dialogo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmDialogImports, HlmButtonImports],
  template: `
    <hlm-dialog [state]="aberto() ? 'open' : 'closed'" [aria-describedby]="idTexto" (stateChanged)="aoMudarEstado($event)">
      <hlm-dialog-content *hlmDialogPortal="let ctx" [showCloseButton]="false" class="border-line bg-surface-1 shadow-popover sm:max-w-md">
        <hlm-dialog-header>
          <h2 hlmDialogTitle class="text-base font-semibold text-fg">Reabrir a MR de {{ codigo() }}?</h2>
          <p [id]="idTexto" class="text-sm text-fg-muted">A Esteira pede ao bot que reabra a merge request fechada pela reprovação. A Fatia volta a Em revisão quando o GitLab confirmar.</p>
        </hlm-dialog-header>
        <hlm-dialog-footer>
          <button hlmBtn type="button" variant="outline" data-testid="reabrir-cancelar" (click)="cancelar.emit()">Cancelar</button>
          <button hlmBtn type="button" data-testid="reabrir-confirmar" [disabled]="enviando()" (click)="confirmar.emit()">
            {{ enviando() ? 'Reabrindo…' : 'Confirmar' }}
          </button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class ReabrirDialogoComponent {
  readonly aberto = input.required<boolean>();
  readonly codigo = input.required<string>();
  readonly enviando = input(false);
  readonly confirmar = output<void>();
  readonly cancelar = output<void>();

  protected readonly idTexto = `reabrir-texto-${++proximo}`;

  /** Esc e clique no véu fecham pelo diálogo; o estado volta para o pai. */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberto()) this.cancelar.emit();
  }
}
