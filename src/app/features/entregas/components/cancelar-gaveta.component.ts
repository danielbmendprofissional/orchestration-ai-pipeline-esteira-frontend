import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DO_CANCELAMENTO, MOTIVO_MINIMO_DO_CANCELAMENTO } from '../entregas.apresentacao';
import type { DestinoDoCodigo, EscopoDoCancelamento } from '../entregas.tipos';

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';
const OPCAO =
  'flex cursor-pointer items-start gap-3 rounded-lg border border-line-strong bg-surface-1 px-3.5 py-3 text-sm text-fg-2 has-[:checked]:border-brand-hover has-[:checked]:bg-brand-soft has-[:focus-visible]:shadow-focus';

export interface PedidoDeCancelamento {
  destino: DestinoDoCodigo;
  motivo: string;
  /** `null` quando não há o que escolher (Entrega inteira, ou Fluxo sozinho na Entrega). */
  escopo: EscopoDoCancelamento | null;
}

/**
 * Gaveta de Cancelar (Fluxo ou Entrega, E6): destino do código (reverter ou absorver, nunca silencioso), motivo de 10 a
 * 2000 caracteres e, só quando o Fluxo divide a Entrega com outro Fluxo vivo, o escopo (Entrega inteira ou Desvincular).
 * Burra: não chama a API; emite o pedido. O erro de domínio da API chega pronto, em `role="alert"`, e a gaveta segue aberta.
 */
@Component({
  selector: 'est-cancelar-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideBan, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="cancelar-gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">{{ titulo() }}</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">
                A pipeline em curso é cancelada e a vaga na fila é liberada. Nada em produção muda: a versão ainda não chegou lá.
              </p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="cancelar-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <fieldset class="flex flex-col gap-2">
              <legend class="mb-1.5 text-sm font-semibold text-fg">O que acontece com o código</legend>
              <label [class]="opcao">
                <input type="radio" name="cancelar-destino" class="mt-0.5" data-testid="cancelar-destino-reverter" [checked]="destino() === 'reverter'" (change)="destino.set('reverter')" />
                <span><span class="font-semibold text-fg">Reverter.</span> A Esteira registra a Fatia como "a limpar" e ela sai da seleção de Entrega nova; o código sai da <span class="font-mono">main</span> por uma limpeza posterior.</span>
              </label>
              <label [class]="opcao">
                <input type="radio" name="cancelar-destino" class="mt-0.5" data-testid="cancelar-destino-absorver" [checked]="destino() === 'absorver'" (change)="destino.set('absorver')" />
                <span><span class="font-semibold text-fg">Absorver.</span> O código e o flag seguem na <span class="font-mono">main</span>; as Fatias voltam a Prontas para Entrega e entram na próxima Entrega.</span>
              </label>
            </fieldset>

            @if (pedeEscopo()) {
              @if (podeDesvincular()) {
                <fieldset class="mt-5 flex flex-col gap-2">
                  <legend class="mb-1.5 text-sm font-semibold text-fg">Esta Entrega tem outro Fluxo vivo</legend>
                  <label [class]="opcao">
                    <input type="radio" name="cancelar-escopo" class="mt-0.5" data-testid="cancelar-escopo-entrega" [checked]="escopo() === 'entrega-inteira'" (change)="escopo.set('entrega-inteira')" />
                    <span><span class="font-semibold text-fg">Cancelar a Entrega inteira.</span> Todos os Fluxos vivos são cancelados, com o mesmo destino e motivo.</span>
                  </label>
                  <label [class]="opcao">
                    <input type="radio" name="cancelar-escopo" class="mt-0.5" data-testid="cancelar-escopo-desvincular" [checked]="escopo() === 'desvincular'" (change)="escopo.set('desvincular')" />
                    <span><span class="font-semibold text-fg">Desvincular o outro Fluxo.</span> Só este Fluxo é cancelado; o outro passa para uma Entrega própria.</span>
                  </label>
                </fieldset>
              } @else {
                <p data-testid="cancelar-escopo-dependente" class="mt-5 rounded-lg border border-run-line bg-run-soft px-3.5 py-2.5 text-sm text-fg-2">
                  {{ motivoDeNaoDesvincular() ?? 'O outro Fluxo da Entrega depende deste: a Entrega inteira será cancelada, com o mesmo destino e motivo.' }}
                </p>
              }
            }

            <div class="mt-5 flex flex-col gap-1.5">
              <label for="cancelar-motivo" class="text-sm font-semibold text-fg">Motivo</label>
              <textarea
                id="cancelar-motivo"
                data-testid="cancelar-motivo"
                rows="4"
                [attr.maxlength]="motivoMaximo"
                [class]="campo"
                aria-describedby="cancelar-contador"
                [value]="motivo()"
                (input)="motivo.set($any($event.target).value)"
              ></textarea>
              <p id="cancelar-contador" data-testid="cancelar-contador" class="text-xs text-fg-muted">{{ motivoAparado().length }} / {{ motivoMaximo }} (mínimo {{ motivoMinimo }})</p>
            </div>

            @if (erro(); as mensagem) {
              <p data-testid="cancelar-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="cancelar-voltar" (click)="cancelar.emit()">Voltar</button>
              <button
                hlmBtn
                type="button"
                data-testid="cancelar-confirmar"
                [disabled]="enviando() || !!falta()"
                [attr.title]="falta()"
                (click)="confirmar()"
              >
                <ng-icon name="lucideBan" size="16" aria-hidden="true" />{{ enviando() ? 'Cancelando…' : 'Cancelar ' + (alvo() === 'entrega' ? 'a Entrega' : 'o Fluxo') }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class CancelarGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** O que se cancela: um Fluxo (com escopo, se há outro vivo) ou a Entrega inteira. */
  readonly alvo = input<'fluxo' | 'entrega'>('fluxo');
  readonly nomeDoFluxo = input<string | null>(null);
  /** A Entrega tem outro Fluxo vivo além do cancelado (só importa para `alvo = 'fluxo'`). */
  readonly temOutroFluxoVivo = input(false);
  /** A leitura diz que o Fluxo que fica não depende do cancelado; `false` esconde Desvincular. */
  readonly podeDesvincular = input(true);
  /** Motivo (já em texto) de Desvincular estar indisponível; vem de `permissoes.motivoDeNaoPoder.desvincular`. */
  readonly motivoDeNaoDesvincular = input<string | null>(null);
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);

  readonly enviar = output<PedidoDeCancelamento>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly opcao = OPCAO;
  protected readonly motivoMinimo = MOTIVO_MINIMO_DO_CANCELAMENTO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DO_CANCELAMENTO;
  protected readonly destino = signal<DestinoDoCodigo | null>(null);
  protected readonly escopo = signal<EscopoDoCancelamento | null>(null);
  protected readonly motivo = signal('');
  protected readonly motivoAparado = computed(() => this.motivo().trim());

  protected readonly titulo = computed(() => (this.alvo() === 'entrega' ? 'Cancelar a Entrega' : `Cancelar o Fluxo${this.nomeDoFluxo() ? ' de ' + this.nomeDoFluxo() : ''}`));
  protected readonly pedeEscopo = computed(() => this.alvo() === 'fluxo' && this.temOutroFluxoVivo());
  /** Sem Desvincular possível, o escopo é um só: Entrega inteira. */
  private readonly escopoEfetivo = computed<EscopoDoCancelamento | null>(() => (!this.pedeEscopo() ? null : this.podeDesvincular() ? this.escopo() : 'entrega-inteira'));

  /** O que ainda falta para confirmar (vai no `title` do botão desativado); `null` = pode enviar. */
  protected readonly falta = computed<string | null>(() => {
    if (!this.destino()) return 'Falta: escolha o destino do código';
    if (this.pedeEscopo() && !this.escopoEfetivo()) return 'Falta: escolha o escopo (Entrega inteira ou Desvincular)';
    const n = this.motivoAparado().length;
    if (n < this.motivoMinimo || n > this.motivoMaximo) return `Falta: motivo de ${this.motivoMinimo} a ${this.motivoMaximo} caracteres`;
    return null;
  });

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) {
        this.destino.set(null);
        this.escopo.set(null);
        this.motivo.set('');
      }
    });
  }

  protected confirmar(): void {
    const destino = this.destino();
    if (this.enviando() || this.falta() || !destino) return;
    this.enviar.emit({ destino, motivo: this.motivoAparado(), escopo: this.escopoEfetivo() });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
