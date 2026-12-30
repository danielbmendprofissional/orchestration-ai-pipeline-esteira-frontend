import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideRocket, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DA_APROVACAO, MOTIVO_MINIMO_DA_APROVACAO } from '../entregas.apresentacao';

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Gaveta de confirmação da Liberação (E7c): lista o que será ligado, na ordem recebida (API → front é da API), ou, com lista
 * vazia, "Concluir sem liberar nada". Na autoaprovação do MOR pede o motivo (como na E3). Burra: não chama a API; o erro chega
 * pronto e fica dentro da gaveta, que só fecha quando quem monta mandar `aberta` falso.
 */
@Component({
  selector: 'est-liberar-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideRocket, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="liberar" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">{{ vazia() ? 'Concluir sem liberar nada' : 'Liberar selecionadas' }}</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">A decisão fica registrada com o seu nome e não se desfaz por aqui.</p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="liberar-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            @if (vazia()) {
              <p data-testid="liberar-vazia" class="text-sm text-fg-2">Nenhuma Fatia marcada: todas ficam <strong>Aguardando liberação</strong>, em produção com o flag desligado, e a Entrega é concluída.</p>
            } @else {
              <p class="text-sm text-fg-2">O flag destas Fatias será ligado em produção, nesta ordem:</p>
              <ol class="mt-3 flex flex-col gap-2">
                @for (codigo of fatias(); track codigo; let i = $index) {
                  <li data-testid="liberar-item" class="flex items-center gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-fg">
                    <span class="font-mono text-2xs text-fg-muted">{{ i + 1 }}</span>
                    <span class="font-mono text-2xs [overflow-wrap:anywhere]">{{ codigo }}</span>
                    @if (soApi().includes(codigo)) { <span data-testid="liberar-so-api" class="text-2xs text-fg-muted">só a API; o front fica para depois</span> }
                  </li>
                }
              </ol>
              <p class="mt-3 text-2xs text-fg-muted">A Esteira liga a API antes do front. As Fatias não marcadas ficam Aguardando liberação.</p>
            }

            @if (autoaprovacao()) {
              <p data-testid="liberar-aviso-autoaprovacao" class="mt-5 flex items-start gap-2 rounded-lg border border-run-line bg-run-soft px-3.5 py-2.5 text-sm text-fg-2">
                <ng-icon name="lucideTriangleAlert" size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
                <span>Você abriu o Fluxo: a decisão fica marcada como <strong>autoaprovação</strong> e exige motivo.</span>
              </p>
              <div class="mt-4 flex flex-col gap-1.5">
                <label for="liberar-motivo" class="text-sm font-semibold text-fg">Motivo</label>
                <textarea
                  id="liberar-motivo"
                  data-testid="liberar-motivo"
                  rows="4"
                  [attr.maxlength]="motivoMaximo"
                  [class]="campo"
                  aria-describedby="liberar-contador"
                  [value]="motivo()"
                  (input)="motivo.set($any($event.target).value)"
                ></textarea>
                <p id="liberar-contador" data-testid="liberar-contador" class="text-xs text-fg-muted">
                  {{ motivo().length }} / {{ motivoMaximo }}@if (faltamNoMotivo() > 0) { · faltam {{ faltamNoMotivo() }} para o mínimo de {{ motivoMinimo }} }
                </p>
              </div>
            }

            @if (erro(); as mensagem) {
              <p data-testid="liberar-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="liberar-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                hlmBtn
                type="button"
                data-testid="liberar-confirmar"
                [disabled]="enviando() || !motivoOk()"
                [attr.title]="motivoOk() ? null : 'Escreva o motivo (mínimo de ' + motivoMinimo + ' caracteres).'"
                (click)="aoConfirmar()"
              >
                <ng-icon name="lucideRocket" size="16" aria-hidden="true" />{{ enviando() ? 'Enviando…' : vazia() ? 'Concluir sem liberar nada' : 'Liberar selecionadas' }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class LiberarGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** Códigos das Fatias a ligar, já na ordem de apresentação; vazio = concluir sem liberar nada. */
  readonly fatias = input<string[]>([]);
  /** Fatias em que o front fica para depois. */
  readonly soApi = input<string[]>([]);
  /** Decisão do MOR que abriu o Fluxo: pede o motivo. */
  readonly autoaprovacao = input(false);
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);

  /** Motivo aparado (`null` sem autoaprovação). */
  readonly confirmar = output<string | null>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly motivoMinimo = MOTIVO_MINIMO_DA_APROVACAO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DA_APROVACAO;
  protected readonly motivo = signal('');
  protected readonly vazia = computed(() => this.fatias().length === 0);
  protected readonly faltamNoMotivo = computed(() => Math.max(0, MOTIVO_MINIMO_DA_APROVACAO - this.motivo().trim().length));
  protected readonly motivoOk = computed(() => !this.autoaprovacao() || this.faltamNoMotivo() === 0);

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) this.motivo.set('');
    });
  }

  protected aoConfirmar(): void {
    if (this.enviando() || !this.motivoOk()) return;
    this.confirmar.emit(this.autoaprovacao() ? this.motivo().trim() : null);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
