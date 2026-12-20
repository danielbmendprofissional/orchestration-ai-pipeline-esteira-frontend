import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideTriangleAlert, lucideUndo2, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MAXIMO_DO_ROLLBACK, MOTIVO_MINIMO_DO_ROLLBACK } from '../entregas.apresentacao';
import type { PedidoDeRollback } from '../entregas.tipos';

/** Alvo de um Fluxo no Voltar a Entrega: o Projeto, o SHA e a versão X.Y.Z para onde ele volta. */
export interface AlvoDeProjeto { projeto: string; sha: string; versao: string | null }

export type { PedidoDeRollback };

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Gaveta de Rollback (um Fluxo de produção) e de Voltar a Entrega (um Rollback por Projeto publicado, o front antes da API), E6.
 * Passo 1: o alvo, o aviso do `contract` (bloqueio; o MOR pode "seguir mesmo assim", com motivo próprio) e o motivo.
 * Passo 2: a confirmação destrutiva, em texto. Burra: não chama a API; emite o pedido. Erro de domínio chega pronto em `erro`
 * e leva de volta ao passo 1; a decisão de papel é da API (a tela só esconde o campo do MOR a quem não é).
 */
@Component({
  selector: 'est-rollback-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideTriangleAlert, lucideUndo2, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="rollback-gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">{{ titulo() }}</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">
                @if (modo() === 'entrega') {
                  Cada Projeto publicado nesta Entrega volta ao Artefato anterior, em ordem inversa à dependência (o front antes da API); se uma etapa falha, a cadeia para.
                } @else {
                  A produção de {{ projeto() ?? 'este Projeto' }} volta ao Artefato anterior, sem migrations e sem gate de aprovação.
                }
              </p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="rollback-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            @if (passo() === 1) {
              <div data-testid="rollback-alvo" class="rounded-lg border border-line-strong bg-surface-2 px-3.5 py-2.5 text-sm text-fg-2">
                @if (semAlvo()) {
                  <span data-testid="rollback-sem-alvo" class="font-semibold">{{ motivoSemAlvo() ?? 'Não há Artefato anterior em produção para voltar: o rollback não pode ser confirmado.' }}</span>
                } @else if (modo() === 'entrega' && alvos().length > 0) {
                  <span class="font-semibold">Cada Projeto volta para o Artefato</span>
                  <ul data-testid="rollback-alvos" class="mt-1.5 flex flex-col gap-1">
                    @for (a of alvos(); track a.projeto) {
                      <li><span class="font-semibold">{{ a.projeto }}</span>: <span class="font-mono">{{ a.sha.slice(0, 7) }}</span>@if (a.versao) { · versão <span class="font-mono">{{ a.versao }}</span> }</li>
                    }
                  </ul>
                } @else if (shaAlvo(); as sha) {
                  <span class="font-semibold">Volta para o Artefato</span> <span class="font-mono">{{ sha.slice(0, 7) }}</span>
                  @if (versaoAlvo(); as va) { · versão <span class="font-mono">{{ va }}</span> }
                } @else {
                  <span>A Esteira escolhe o Artefato anterior em produção de cada Projeto.</span>
                }
                @if (modo() === 'entrega' && projetosSemAlvo().length > 0) {
                  <p data-testid="rollback-alvos-ausentes" role="alert" class="mt-2 font-semibold">
                    Sem Artefato anterior para {{ projetosSemAlvo().join(', ') }}: a Entrega não pode voltar enquanto um Projeto publicado não tem para onde voltar.
                  </p>
                }
                @if (versao(); as v) {
                  <span class="block text-xs text-fg-muted">Versão revertida: <span class="font-mono">{{ v }}</span></span>
                }
              </div>

              @if (bloqueadoPorContract()) {
                <div data-testid="rollback-aviso-contract" class="mt-4 flex gap-2.5 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
                  <ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" class="mt-0.5 shrink-0" />
                  <p>
                    @if (fatiasComContract().length > 0) {
                      A migração <span class="font-mono">contract</span> da Fatia
                      <span class="font-mono [overflow-wrap:anywhere]">{{ fatiasComContract().join(', ') }}</span>
                      já foi aplicada: o rollback fica bloqueado.
                    } @else {
                      Uma migração <span class="font-mono">contract</span> já aplicada bloqueia este rollback.
                    }
                    @if (!ehMor()) { O MOR pode seguir mesmo assim, com motivo próprio. }
                  </p>
                </div>
                @if (ehMor()) {
                  <label class="mt-3 flex cursor-pointer items-start gap-3 text-sm text-fg">
                    <input type="checkbox" class="mt-0.5" data-testid="rollback-ignorar-contract" [checked]="ignorarContract()" (change)="ignorarContract.set($any($event.target).checked)" />
                    <span><span class="font-semibold">Seguir mesmo assim</span> (auditado como <span class="font-mono">contract</span> ignorado)</span>
                  </label>
                  @if (ignorarContract()) {
                    <div class="mt-3 flex flex-col gap-1.5">
                      <label for="rollback-motivo-contract" class="text-sm font-semibold text-fg">Motivo para ignorar o contract</label>
                      <textarea
                        id="rollback-motivo-contract"
                        data-testid="rollback-motivo-contract"
                        rows="3"
                        [attr.maxlength]="motivoMaximo"
                        [class]="campo"
                        [value]="motivoContract()"
                        (input)="motivoContract.set($any($event.target).value)"
                      ></textarea>
                    </div>
                  }
                }
              }

              <div class="mt-5 flex flex-col gap-1.5">
                <label for="rollback-motivo" class="text-sm font-semibold text-fg">Motivo</label>
                <textarea
                  id="rollback-motivo"
                  data-testid="rollback-motivo"
                  rows="4"
                  [attr.maxlength]="motivoMaximo"
                  [class]="campo"
                  aria-describedby="rollback-contador"
                  [value]="motivo()"
                  (input)="motivo.set($any($event.target).value)"
                ></textarea>
                <p id="rollback-contador" class="text-xs text-fg-muted">{{ motivoAparado().length }} / {{ motivoMaximo }} (mínimo {{ motivoMinimo }})</p>
              </div>

              @if (erro(); as mensagem) {
                <p data-testid="rollback-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
              }

              <div class="mt-8 flex flex-wrap justify-end gap-2">
                <button hlmBtn type="button" variant="outline" data-testid="rollback-cancelar" (click)="cancelar.emit()">Cancelar</button>
                <button hlmBtn type="button" data-testid="rollback-continuar" [disabled]="!!falta()" [attr.title]="falta()" (click)="passo.set(2)">Continuar</button>
              </div>
            } @else {
              <div data-testid="rollback-passo-confirmacao" class="flex flex-col gap-3">
                <p class="flex items-start gap-2 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg">
                  <ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" class="mt-0.5 shrink-0" />
                  <span><span class="font-semibold">Isto redeploya a produção.</span> O Artefato atual sai do ar e o anterior volta. Não se desfaz com um clique.</span>
                </p>
                <dl class="text-sm text-fg-2">
                  <dt class="font-semibold text-fg">Motivo</dt>
                  <dd class="[overflow-wrap:anywhere]">{{ motivoAparado() }}</dd>
                  @if (ignorarContract()) {
                    <dt class="mt-2 font-semibold text-fg">Seguir mesmo assim (contract)</dt>
                    <dd class="[overflow-wrap:anywhere]">{{ motivoContractAparado() }}</dd>
                  }
                </dl>
              </div>
              <div class="mt-8 flex flex-wrap justify-end gap-2">
                <button hlmBtn type="button" variant="ghost" data-testid="rollback-cancelar" (click)="cancelar.emit()">Cancelar</button>
                <button hlmBtn type="button" variant="outline" data-testid="rollback-voltar-passo" (click)="passo.set(1)">Voltar</button>
                <button hlmBtn type="button" variant="destructive" data-testid="rollback-confirmar" [disabled]="enviando()" (click)="confirmar()">
                  <ng-icon name="lucideUndo2" size="16" aria-hidden="true" />{{ enviando() ? 'Revertendo…' : 'Confirmar rollback em produção' }}
                </button>
              </div>
            }
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class RollbackGavetaComponent {
  readonly aberta = input.required<boolean>();
  readonly modo = input<'fluxo' | 'entrega'>('fluxo');
  readonly projeto = input<string | null>(null);
  /** Versão `X.Y.Z` que está sendo revertida. */
  readonly versao = input<string | null>(null);
  /** SHA do Artefato alvo, quando a leitura já o traz (rollback pedido antes); senão a Esteira escolhe. */
  readonly shaAlvo = input<string | null>(null);
  /** Versão `X.Y.Z` do Artefato alvo (`alvoDoRollback.versao`); nula quando a API não a conhece. */
  readonly versaoAlvo = input<string | null>(null);
  /** Voltar a Entrega: o alvo de cada Fluxo publicado. */
  readonly alvos = input<readonly AlvoDeProjeto[]>([]);
  /** A leitura não traz alvo (`alvoDoRollback` ausente): não há para onde voltar, a confirmação fica bloqueada. */
  readonly semAlvo = input(false);
  /** Texto do motivo de não haver alvo (vem do código da API); nulo = "não há versão anterior". */
  readonly motivoSemAlvo = input<string | null>(null);
  /** Voltar a Entrega: Projetos publicados sem alvo (a API recusa a decisão inteira). */
  readonly projetosSemAlvo = input<readonly string[]>([]);
  /** Códigos das Fatias do Fluxo que rodam migração `contract`. */
  readonly fatiasComContract = input<readonly string[]>([]);
  /** O `contract` bloqueia (Fatia do Fluxo ou recusa `rollback.contract-aplicado` da API). */
  readonly contractAplicado = input(false);
  /** Só mostra "seguir mesmo assim"; a API recusa quem não é MOR. */
  readonly ehMor = input(false);
  readonly enviando = input(false);
  readonly erro = input<string | null>(null);

  readonly enviar = output<PedidoDeRollback>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly motivoMinimo = MOTIVO_MINIMO_DO_ROLLBACK;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DO_ROLLBACK;
  protected readonly passo = signal<1 | 2>(1);
  protected readonly motivo = signal('');
  protected readonly motivoContract = signal('');
  protected readonly ignorarContract = signal(false);
  protected readonly motivoAparado = computed(() => this.motivo().trim());
  protected readonly motivoContractAparado = computed(() => this.motivoContract().trim());

  protected readonly titulo = computed(() => (this.modo() === 'entrega' ? 'Voltar a Entrega' : `Rollback${this.projeto() ? ' de ' + this.projeto() : ''}`));
  protected readonly bloqueadoPorContract = computed(() => this.contractAplicado() || this.fatiasComContract().length > 0);

  private static valido(texto: string): boolean {
    return texto.length >= MOTIVO_MINIMO_DO_ROLLBACK && texto.length <= MOTIVO_MAXIMO_DO_ROLLBACK;
  }

  /** O que ainda falta no passo 1 (vai no `title` do botão desativado); `null` = pode continuar. */
  protected readonly falta = computed<string | null>(() => {
    if (this.semAlvo()) return 'Sem Artefato alvo: não há para onde voltar';
    if (!RollbackGavetaComponent.valido(this.motivoAparado())) return `Falta: motivo de ${this.motivoMinimo} a ${this.motivoMaximo} caracteres`;
    if (this.bloqueadoPorContract()) {
      if (!this.ignorarContract()) return 'O contract aplicado bloqueia o rollback' + (this.ehMor() ? ': marque "seguir mesmo assim"' : '');
      if (!RollbackGavetaComponent.valido(this.motivoContractAparado())) return `Falta: motivo para ignorar o contract (${this.motivoMinimo} a ${this.motivoMaximo} caracteres)`;
    }
    return null;
  });

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (this.aberta()) {
        this.passo.set(1);
        this.motivo.set('');
        this.motivoContract.set('');
        this.ignorarContract.set(false);
      }
    });
    // Recusa da API: de volta ao passo 1, onde a mensagem aparece.
    effect(() => {
      if (this.erro()) this.passo.set(1);
    });
  }

  protected confirmar(): void {
    if (this.enviando() || this.falta()) return;
    const ignorar = this.bloqueadoPorContract() && this.ehMor() && this.ignorarContract();
    this.enviar.emit({ motivo: this.motivoAparado(), ignorarContract: ignorar, motivoContract: ignorar ? this.motivoContractAparado() : null });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
