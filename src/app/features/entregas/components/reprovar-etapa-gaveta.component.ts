import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DA_APROVACAO, MOTIVO_MINIMO_DA_APROVACAO, nomeDaEtapa } from '../entregas.apresentacao';

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Gaveta de Reprovar a Etapa (qa ou hml): motivo obrigatório de 10 a 2000 caracteres, com contador. Burra: não chama a API;
 * emite o motivo aparado e o pai fecha quando a API aceitar. O erro da API chega pronto (mensagem), em `role="alert"`.
 */
@Component({
  selector: 'est-reprovar-etapa-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideBan, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="reprovar" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Reprovar {{ nome() }}</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">
                A Etapa fica reprovada e a Entrega bloqueada. A saída é corrigir e abrir uma nova Entrega.
              </p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="reprovar-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <label for="reprovar-motivo" class="text-sm font-semibold text-fg">Motivo</label>
            <textarea
              id="reprovar-motivo"
              data-testid="reprovar-motivo"
              rows="6"
              [attr.maxlength]="maximo"
              [class]="campo"
              class="mt-1.5"
              aria-describedby="reprovar-contador"
              [value]="motivo()"
              (input)="motivo.set($any($event.target).value)"
            ></textarea>
            <p id="reprovar-contador" data-testid="reprovar-contador" class="mt-1 text-xs text-fg-muted">
              {{ motivo().length }} / {{ maximo }}@if (faltam() > 0) { · faltam {{ faltam() }} para o mínimo de {{ minimo }} }
            </p>

            @if (erro(); as mensagem) {
              <p data-testid="reprovar-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="reprovar-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                hlmBtn
                type="button"
                data-testid="reprovar-confirmar"
                [disabled]="enviando() || faltam() > 0"
                [attr.title]="faltam() > 0 ? 'Falta o motivo: mínimo de ' + minimo + ' caracteres' : null"
                (click)="confirmar()"
              >
                <ng-icon name="lucideBan" size="16" aria-hidden="true" />{{ enviando() ? 'Reprovando…' : 'Reprovar ' + nome() }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ReprovarEtapaGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** `qa` ou `hml`. */
  readonly etapa = input<string | null>(null);
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);

  readonly enviar = output<string>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly minimo = MOTIVO_MINIMO_DA_APROVACAO;
  protected readonly maximo = MOTIVO_MAXIMO_DA_APROVACAO;
  protected readonly motivo = signal('');
  protected readonly nome = computed(() => nomeDaEtapa(this.etapa() ?? ''));
  protected readonly faltam = computed(() => Math.max(0, MOTIVO_MINIMO_DA_APROVACAO - this.motivo().trim().length));

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) this.motivo.set('');
    });
  }

  protected confirmar(): void {
    if (this.enviando() || this.faltam() > 0) return;
    this.enviar.emit(this.motivo().trim());
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
