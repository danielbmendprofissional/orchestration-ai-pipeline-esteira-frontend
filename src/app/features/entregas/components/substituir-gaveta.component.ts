import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideReplace, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DO_SUBSTITUIR } from '../entregas.apresentacao';


/**
 * Gaveta de Substituir (Fluxo em fila no hml): mostra quem será Superado e pede o motivo, obrigatório. Burra: não chama a API;
 * emite o motivo aparado. O erro da API chega pronto (mensagem), em `role="alert"`, e a gaveta segue aberta.
 */
@Component({
  selector: 'est-substituir-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports],
  providers: [provideIcons({ lucideReplace, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gaveta en-gaveta">
        <div data-testid="substituir-gaveta" class="flex h-full min-h-0 flex-col">
          <div class="g-corpo">
            <header class="dh">
              <div class="min-w-0">
                <span class="pill run"><ng-icon name="lucideReplace" class="i" aria-hidden="true" />Substituir</span>
                <h2 hlmSheetTitle>Substituir na fila do HML</h2>
              </div>
              <button type="button" class="x" data-testid="substituir-fechar" aria-label="Fechar" (click)="cancelar.emit()">
                <ng-icon name="lucideX" size="16" aria-hidden="true" />
              </button>
            </header>

            <p hlmSheetDescription class="txt">Este Fluxo fura a fila e entra no HML; o Fluxo que ocupa o HML vira Superado e a pipeline dele é cancelada.</p>

            <div data-testid="substituir-alvo" class="faixa run mt-4">
              <div><b>Será Superado</b><p class="[overflow-wrap:anywhere]">{{ ocupadoPor() ?? 'o Fluxo que ocupa o HML' }}</p></div>
            </div>

            <label class="rotc" for="substituir-motivo">Motivo (obrigatório)</label>
            <textarea id="substituir-motivo" data-testid="substituir-motivo" rows="4" class="campo2" [attr.maxlength]="motivoMaximo" aria-describedby="substituir-contador" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
            <p id="substituir-contador" data-testid="substituir-contador" class="cont">{{ motivo().length }} / {{ motivoMaximo }}</p>

            @if (erro(); as mensagem) {
              <p data-testid="substituir-erro" role="alert" class="faixa bad mt-4">{{ mensagem }}</p>
            }
          </div>
          <div class="g-pe">
            <button type="button" class="btn g esq" data-testid="substituir-cancelar" (click)="cancelar.emit()">Cancelar</button>
            <button type="button" class="btn p" data-testid="substituir-confirmar" [disabled]="enviando() || !motivoAparado()" [attr.title]="motivoAparado() ? null : 'Falta: escreva o motivo'" (click)="confirmar()">
              <ng-icon name="lucideReplace" class="i" aria-hidden="true" />{{ enviando() ? 'Substituindo…' : 'Substituir' }}
            </button>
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
