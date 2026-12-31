import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';

export type AcaoDoPreview = 'prorrogar' | 'apagar';

const PRAZOS = [
  { dias: 7, rotulo: '1 semana' },
  { dias: 30, rotulo: '30 dias' },
  { dias: 90, rotulo: '90 dias' },
  { dias: 365, rotulo: '1 ano' },
];
const DIA_EM_MS = 86_400_000;

/** Diálogos do preview (burro): prorrogar escolhendo o prazo, ou confirmar que ele sai do ar. */
@Component({
  selector: 'est-preview-dialogo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmDialogImports],
  template: `
    <hlm-dialog [state]="acao() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-dialog-content *hlmDialogPortal="let ctx" [showCloseButton]="false" class="border-line-strong bg-surface-1 shadow-popover sm:max-w-md">
        @if (acao() === 'prorrogar') {
          <hlm-dialog-header>
            <h2 hlmDialogTitle class="text-base font-semibold text-fg">Prorrogar o preview de {{ codigo() }}</h2>
            <p class="txt">O prazo passa a contar de hoje.</p>
          </hlm-dialog-header>
          <fieldset class="flex flex-col gap-1.5">
            <legend class="sr-only">Prazo</legend>
            @for (p of prazos(); track p.dias) {
              <label class="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line-strong px-3 py-2 text-sm text-fg">
                <input type="radio" name="prazo-do-preview" data-testid="preview-prazo" [value]="p.dias" [checked]="dias() === p.dias" (change)="dias.set(p.dias)" />
                <span>{{ p.rotulo }}</span>
                <span class="ml-auto text-fg-muted">até {{ p.ate }}</span>
              </label>
            }
          </fieldset>
          <hlm-dialog-footer>
            <button type="button" class="btn g" data-testid="preview-cancelar" (click)="cancelar.emit()">Cancelar</button>
            <button type="button" class="btn p" data-testid="preview-confirmar" [disabled]="enviando()" (click)="prorrogar.emit(dias())">
              {{ enviando() ? 'Prorrogando…' : 'Prorrogar' }}
            </button>
          </hlm-dialog-footer>
        } @else if (acao() === 'apagar') {
          <hlm-dialog-header>
            <h2 hlmDialogTitle class="text-base font-semibold text-fg">Apagar o preview de {{ codigo() }}?</h2>
            <p class="txt">O endereço sai do ar. A merge request continua aberta, e dá para pedir o preview de novo.</p>
          </hlm-dialog-header>
          <hlm-dialog-footer>
            <button type="button" class="btn g" data-testid="preview-cancelar" (click)="cancelar.emit()">Cancelar</button>
            <button type="button" class="btn d" data-testid="preview-confirmar" [disabled]="enviando()" (click)="apagar.emit()">
              {{ enviando() ? 'Apagando…' : 'Apagar preview' }}
            </button>
          </hlm-dialog-footer>
        }
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class PreviewDialogoComponent {
  readonly acao = input.required<AcaoDoPreview | null>();
  readonly codigo = input.required<string>();
  readonly enviando = input(false);
  readonly prorrogar = output<number>();
  readonly apagar = output<void>();
  readonly cancelar = output<void>();

  protected readonly dias = signal(PRAZOS[0].dias);
  protected readonly prazos = computed(() => {
    this.acao(); // recalcula as datas a cada abertura
    const formato = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return PRAZOS.map((p) => ({ ...p, ate: formato.format(new Date(Date.now() + p.dias * DIA_EM_MS)) }));
  });

  constructor() {
    effect(() => {
      if (!this.acao()) this.dias.set(PRAZOS[0].dias);
    });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.acao()) this.cancelar.emit();
  }
}
