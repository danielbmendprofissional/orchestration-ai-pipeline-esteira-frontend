import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import type { ProjetoDaAbertura } from '../abertura.tipos';

/**
 * Pop-up da Abertura quando um Projeto da seleção voltou por rollback e nada foi publicado depois: a Entrega só abre com a
 * confirmação de que a causa foi corrigida. Burro: quem monta abre e fecha.
 */
@Component({
  selector: 'est-rollback-dialogo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, HlmDialogImports],
  template: `
    <hlm-dialog [state]="aberto() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-dialog-content *hlmDialogPortal="let ctx" [showCloseButton]="false" class="border-line-strong bg-surface-1 shadow-popover sm:max-w-lg">
        <div data-testid="rollback-dialogo" class="flex max-h-[80vh] flex-col gap-4 overflow-y-auto">
          <hlm-dialog-header>
            <h2 hlmDialogTitle class="text-base font-semibold text-fg">Houve rollback em {{ nomes() }}</h2>
            <p class="txt">A produção voltou para a versão anterior, mas a main ainda contém o que foi revertido. Esta Entrega leva a main inteira.</p>
          </hlm-dialog-header>

          @for (p of projetos(); track p.id) {
            @if (p.rollbackRevertido; as r) {
              <dl class="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-1.5 text-sm" data-testid="rollback-dados">
                @if (projetos().length > 1) { <dt class="text-fg-muted">Projeto</dt><dd>{{ p.nome }}</dd> }
                <dt class="text-fg-muted">Quando voltou</dt><dd>{{ r.em | date: 'dd/MM/yyyy HH:mm' }}</dd>
                <dt class="text-fg-muted">Quem pediu</dt><dd>{{ r.pedidoPor }}</dd>
                <dt class="text-fg-muted">Motivo</dt><dd class="[overflow-wrap:anywhere]">{{ r.motivo }}</dd>
                @if (r.fatias.length) { <dt class="text-fg-muted">Fatias</dt><dd>{{ r.fatias.join(', ') }}</dd> }
                @if (r.versaoRevertida && r.versaoAtual) { <dt class="text-fg-muted">Produção voltou</dt><dd>{{ p.nome }} {{ r.versaoRevertida }} → {{ r.versaoAtual }}</dd> }
              </dl>
            }
          }

          <label class="check !mt-0 font-semibold">
            <input type="checkbox" data-testid="rollback-confirmo" [checked]="confirmado()" (change)="confirmado.set($any($event.target).checked)" />
            Confirmo que o que causou o rollback já foi corrigido na main.
          </label>

          <hlm-dialog-footer>
            <button type="button" class="btn g" data-testid="rollback-voltar" (click)="voltar.emit()">Voltar</button>
            <button type="button" class="btn p" data-testid="rollback-abrir" [disabled]="!confirmado()" (click)="confirmar.emit()">Abrir Entrega</button>
          </hlm-dialog-footer>
        </div>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class RollbackDialogoComponent {
  readonly aberto = input.required<boolean>();
  /** Só os Projetos com `rollbackRevertido`. */
  readonly projetos = input.required<readonly ProjetoDaAbertura[]>();
  readonly voltar = output<void>();
  readonly confirmar = output<void>();

  protected readonly confirmado = signal(false);
  protected readonly nomes = computed(() => this.projetos().map((p) => p.nome).join(' e '));

  constructor() {
    // Cada abertura começa desmarcada.
    effect(() => {
      if (!this.aberto()) this.confirmado.set(false);
    });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberto()) this.voltar.emit();
  }
}
