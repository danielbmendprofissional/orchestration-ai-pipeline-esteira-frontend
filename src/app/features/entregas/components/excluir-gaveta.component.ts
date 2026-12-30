import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTrash2, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';

export const MOTIVO_MINIMO_DO_EXCLUIR = 10;
export const MOTIVO_MAXIMO_DO_EXCLUIR = 2000;

export interface PedidoDeExcluir {
  fatias: string[];
  motivo: string;
}

/** Gaveta "Excluir as Fatias não liberadas" (spec 12). Burra: não chama a API; emite as Fatias marcadas e o motivo. */
@Component({
  selector: 'est-excluir-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports],
  providers: [provideIcons({ lucideTrash2, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="excluir-gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Excluir as Fatias não liberadas</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">A Fatia fica Excluída, o flag segue desligado e a limpeza do código vira uma Fatia. Não dá para desfazer.</p>
            </div>
            <button type="button" class="btn g sm" data-testid="excluir-fechar" aria-label="Fechar" (click)="cancelar.emit()"><ng-icon name="lucideX" class="i" aria-hidden="true" /></button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <fieldset class="flex flex-col gap-2">
              <legend class="mb-2 text-sm font-semibold text-fg">Fatias</legend>
              @for (codigo of fatias(); track codigo) {
                <label class="flex items-center gap-2 text-sm">
                  <input type="checkbox" data-testid="excluir-fatia" [checked]="!desmarcadas().includes(codigo)" (change)="alternar(codigo)" />
                  <span class="mono">{{ codigo }}</span>
                </label>
              }
            </fieldset>
            <label for="excluir-motivo" class="rotc mt-5 block">Motivo (obrigatório)</label>
            <textarea id="excluir-motivo" data-testid="excluir-motivo" rows="4" class="campo2" placeholder="Por que excluir?" [attr.maxlength]="maximo" aria-describedby="excluir-contador" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
            <p id="excluir-contador" class="cont">{{ motivo().length }} / {{ maximo }} (mínimo {{ minimo }})</p>
            @if (erro(); as mensagem) {
              <p data-testid="excluir-erro" role="alert" class="faixa bad mt-4">{{ mensagem }}</p>
            }
            <div class="mt-8 flex flex-wrap justify-between gap-2">
              <button type="button" class="btn g" data-testid="excluir-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button type="button" class="btn d" data-testid="excluir-confirmar" [disabled]="!pode()" [attr.title]="pode() ? null : 'Falta: marcar uma Fatia e escrever o motivo'" (click)="confirmar()">
                <ng-icon name="lucideTrash2" class="i" aria-hidden="true" />{{ enviando() ? 'Excluindo…' : 'Confirmar exclusão' }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ExcluirGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** Fatias que podem ser excluídas (vêm marcadas). */
  readonly fatias = input<string[]>([]);
  readonly enviando = input(false);
  readonly erro = input<string | null>(null);

  readonly confirmado = output<PedidoDeExcluir>();
  readonly cancelar = output<void>();

  protected readonly minimo = MOTIVO_MINIMO_DO_EXCLUIR;
  protected readonly maximo = MOTIVO_MAXIMO_DO_EXCLUIR;
  protected readonly motivo = signal('');
  protected readonly desmarcadas = signal<string[]>([]);
  private readonly marcadas = computed(() => this.fatias().filter((c) => !this.desmarcadas().includes(c)));
  protected readonly pode = computed(() => !this.enviando() && this.marcadas().length > 0 && this.motivo().trim().length >= MOTIVO_MINIMO_DO_EXCLUIR);

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) {
        this.motivo.set('');
        this.desmarcadas.set([]);
      }
    });
  }

  protected alternar(codigo: string): void {
    this.desmarcadas.update((d) => (d.includes(codigo) ? d.filter((c) => c !== codigo) : [...d, codigo]));
  }

  protected confirmar(): void {
    if (this.pode()) this.confirmado.emit({ fatias: this.marcadas(), motivo: this.motivo().trim() });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
