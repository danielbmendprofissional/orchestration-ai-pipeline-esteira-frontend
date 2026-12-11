import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideReplace, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DO_SUBSTITUIR } from '../entregas.apresentacao';

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Gaveta de Substituir (Fluxo em fila no hml): mostra quem será Superado e pede o motivo, obrigatório. Burra: não chama a API;
 * emite o motivo aparado. O erro da API chega pronto (mensagem), em `role="alert"`, e a gaveta segue aberta.
 */
@Component({
  selector: 'est-substituir-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideReplace, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="substituir-gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Substituir na fila do HML</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">
                Este Fluxo fura a fila e entra no HML; o Fluxo que ocupa o HML vira Superado e a pipeline dele é cancelada.
              </p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="substituir-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div data-testid="substituir-alvo" class="rounded-lg border border-run-line bg-run-soft px-3.5 py-2.5 text-sm text-fg-2">
              <span class="font-semibold">Será Superado:</span>
              <span class="[overflow-wrap:anywhere]"> {{ ocupadoPor() ?? 'o Fluxo que ocupa o HML' }}</span>
            </div>

            <div class="mt-5 flex flex-col gap-1.5">
              <label for="substituir-motivo" class="text-sm font-semibold text-fg">Motivo</label>
              <textarea
                id="substituir-motivo"
                data-testid="substituir-motivo"
                rows="5"
                [attr.maxlength]="motivoMaximo"
                [class]="campo"
                aria-describedby="substituir-contador"
                [value]="motivo()"
                (input)="motivo.set($any($event.target).value)"
              ></textarea>
              <p id="substituir-contador" data-testid="substituir-contador" class="text-xs text-fg-muted">{{ motivo().length }} / {{ motivoMaximo }}</p>
            </div>

            @if (erro(); as mensagem) {
              <p data-testid="substituir-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="substituir-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                hlmBtn
                type="button"
                data-testid="substituir-confirmar"
                [disabled]="enviando() || !motivoAparado()"
                [attr.title]="motivoAparado() ? null : 'Falta: escreva o motivo'"
                (click)="confirmar()"
              >
                <ng-icon name="lucideReplace" size="16" aria-hidden="true" />{{ enviando() ? 'Substituindo…' : 'Substituir' }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class SubstituirGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** Quem ocupa o HML e será Superado (`ocupadoPor` do Fluxo em fila). */
  readonly ocupadoPor = input<string | null>(null);
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);

  readonly enviar = output<string>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DO_SUBSTITUIR;
  protected readonly motivo = signal('');
  protected readonly motivoAparado = computed(() => this.motivo().trim());

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) this.motivo.set('');
    });
  }

  protected confirmar(): void {
    if (this.enviando() || !this.motivoAparado()) return;
    this.enviar.emit(this.motivoAparado());
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
