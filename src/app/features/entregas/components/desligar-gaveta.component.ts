import { ChangeDetectionStrategy, Component, computed, effect, input, model, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePower, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DA_APROVACAO, MOTIVO_MINIMO_DA_APROVACAO } from '../entregas.apresentacao';

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Gaveta de Desligar o flag de uma Fatia em produção (E7c): motivo obrigatório. Burra: não chama a API; o erro
 * (`flag.dependente-ligada`, `flag.nao-esta-ligada`...) chega pronto e fica dentro da gaveta, que só fecha quando quem
 * monta mandar `aberta` falso.
 */
@Component({
  selector: 'est-desligar-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucidePower, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="desligar-gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg [overflow-wrap:anywhere]">Desligar {{ fatia() }}</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">O flag desta Fatia é desligado em produção e ela volta a Aguardando liberação.</p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="desligar-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div class="flex flex-col gap-1.5">
              @if (fronts().length) {
                <fieldset class="mb-4 flex flex-col gap-1.5 text-sm text-fg">
                  <legend class="font-semibold">O que desligar</legend>
                  <label><input type="radio" name="desligar-alvo" data-testid="desligar-tudo" [checked]="!projetoId()" (change)="projetoId.set(null)" /> A Fatia inteira</label>
                  @for (f of fronts(); track f.id) {
                    <label><input type="radio" name="desligar-alvo" data-testid="desligar-so-front" [checked]="projetoId() === f.id" (change)="projetoId.set(f.id)" /> Só {{ f.nome }} (a API fica ligada)</label>
                  }
                </fieldset>
              }
              <label for="desligar-motivo" class="text-sm font-semibold text-fg">Motivo</label>
              <textarea
                id="desligar-motivo"
                data-testid="desligar-motivo"
                rows="4"
                [attr.maxlength]="motivoMaximo"
                [class]="campo"
                aria-describedby="desligar-contador"
                [value]="motivo()"
                (input)="motivo.set($any($event.target).value)"
              ></textarea>
              <p id="desligar-contador" data-testid="desligar-contador" class="text-xs text-fg-muted">
                {{ motivo().length }} / {{ motivoMaximo }}@if (faltam() > 0) { · faltam {{ faltam() }} para o mínimo de {{ motivoMinimo }} }
              </p>
            </div>

            @if (erro(); as mensagem) {
              <p data-testid="desligar-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="desligar-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                hlmBtn
                type="button"
                data-testid="desligar-confirmar"
                [disabled]="enviando() || faltam() > 0"
                [attr.title]="faltam() > 0 ? 'Escreva o motivo (mínimo de ' + motivoMinimo + ' caracteres).' : null"
                (click)="aoConfirmar()"
              >
                <ng-icon name="lucidePower" size="16" aria-hidden="true" />{{ enviando() ? 'Desligando…' : 'Desligar ' + fatia() }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class DesligarGavetaComponent {
  readonly aberta = input.required<boolean>();
  readonly fatia = input.required<string>();
  /** Fronts ligados desta Fatia que podem ser desligados sozinhos. */
  readonly fronts = input<{ id: string; nome: string }[]>([]);
  /** `null` = desliga a Fatia inteira. */
  readonly projetoId = model<string | null>(null);
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);

  /** Motivo aparado. */
  readonly confirmar = output<string>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly motivoMinimo = MOTIVO_MINIMO_DA_APROVACAO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DA_APROVACAO;
  protected readonly motivo = signal('');
  protected readonly faltam = computed(() => Math.max(0, MOTIVO_MINIMO_DA_APROVACAO - this.motivo().trim().length));

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) this.motivo.set('');
    });
  }

  protected aoConfirmar(): void {
    if (this.enviando() || this.faltam() > 0) return;
    this.confirmar.emit(this.motivo().trim());
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
