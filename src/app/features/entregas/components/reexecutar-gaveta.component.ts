import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideRotateCcw, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { nomeDaEtapa } from '../entregas.apresentacao';

/**
 * Confirmação de Reexecutar a Etapa que falhou (E4c), com a opção "Rodar o fluxo inteiro de novo". Burra: não chama a API; emite
 * `reconstruir` (falso por padrão, e então a API decide entre reaproveitar e reconstruir). A tela não decide papel:
 * se a API recusar (403), a mensagem dela chega em `erro` (`role="alert"`) e a gaveta segue aberta.
 */
@Component({
  selector: 'est-reexecutar-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideRotateCcw, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="reexecutar-gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Reexecutar {{ nome() }}</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">A Etapa que falhou roda de novo, uma vez, com o mesmo Artefato. A imagem não é construída de novo.</p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="reexecutar-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div class="flex items-start gap-2.5">
              <input
                id="reexecutar-reconstruir"
                data-testid="reexecutar-reconstruir"
                type="checkbox"
                class="mt-0.5 size-4 accent-[var(--color-brand)] focus-visible:shadow-focus focus-visible:outline-none"
                aria-describedby="reexecutar-explicacao"
                [checked]="reconstruir()"
                (change)="reconstruir.set($any($event.target).checked)"
              />
              <label for="reexecutar-reconstruir" class="text-sm font-semibold text-fg">Rodar o fluxo inteiro de novo</label>
            </div>
            <p id="reexecutar-explicacao" data-testid="reexecutar-explicacao" class="mt-1.5 pl-6 text-xs text-fg-muted">
              Sem marcar, a Esteira repete só o que a Etapa precisa. Marcado, refaz também os scans. Pode exigir o papel Aprovador técnico (ou MOR);
              se não tiver, a API recusa e a mensagem aparece aqui.
            </p>

            @if (erro(); as mensagem) {
              <p data-testid="reexecutar-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="reexecutar-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button hlmBtn type="button" data-testid="reexecutar-confirmar" [disabled]="enviando()" (click)="confirmar()">
                <ng-icon name="lucideRotateCcw" size="16" aria-hidden="true" />{{ enviando() ? 'Reexecutando…' : 'Reexecutar ' + nome() }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ReexecutarGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** Etapa que será reexecutada. */
  readonly etapa = input<string | null>(null);
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);

  readonly enviar = output<boolean>();
  readonly cancelar = output<void>();

  protected readonly reconstruir = signal(false);
  protected readonly nome = computed(() => nomeDaEtapa(this.etapa() ?? ''));

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) this.reconstruir.set(false);
    });
  }

  protected confirmar(): void {
    if (this.enviando()) return;
    this.enviar.emit(this.reconstruir());
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
