import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideFastForward, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { dataBr, dataEmDias, diasAte } from '../../excecoes/excecoes.apresentacao';
import { MOTIVO_MAXIMO_DO_ATALHO, MOTIVO_MINIMO_DO_ATALHO, NOME_MAXIMO_DO_ATALHO, PRAZO_MAXIMO_DO_ATALHO } from '../entregas.apresentacao';
import type { OrdemDoAtalho } from '../entregas.tipos';

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Gaveta do Atalho (pular qa e hml de um Fluxo): quem ordenou, motivo e, se a pessoa quiser, aceitar de antemão os achados
 * bloqueantes (Exceção em lote, com validade de até 90 dias). Burra: não chama a API; emite a ordem pronta. O erro da API chega
 * pronto (mensagem), em `role="alert"`. O Atalho NÃO pula o gate de segurança nem a trava de dependência da Liberação.
 */
@Component({
  selector: 'est-atalho-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideFastForward, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[32rem]">
        <div data-testid="atalho" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Pular QA e HML</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">
                O Atalho leva a produção ao Publicador, com o nome de quem ordenou e o motivo registrados.
              </p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="atalho-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div data-testid="atalho-avisos" class="rounded-lg border border-run-line bg-run-soft px-3.5 py-2.5 text-sm text-fg-2">
              <p>O Atalho <strong>não pula o gate de segurança</strong>: o gate de produção segue valendo, sem Exceção os achados bloqueantes ainda barram.</p>
              <p class="mt-1.5">Também <strong>não pula a trava de dependência</strong> da Liberação.</p>
            </div>

            <div class="mt-5 flex flex-col gap-1.5">
              <label for="atalho-ordenado-por" class="text-sm font-semibold text-fg">Quem ordenou</label>
              <input id="atalho-ordenado-por" data-testid="atalho-ordenado-por" type="text" [attr.maxlength]="nomeMaximo" [class]="campo" placeholder="Nome de quem deu a ordem" [value]="ordenadoPor()" (input)="ordenadoPor.set($any($event.target).value)" />
            </div>

            <div class="mt-5 flex flex-col gap-1.5">
              <label for="atalho-motivo" class="text-sm font-semibold text-fg">Motivo</label>
              <textarea
                id="atalho-motivo"
                data-testid="atalho-motivo"
                rows="5"
                [attr.maxlength]="motivoMaximo"
                [class]="campo"
                aria-describedby="atalho-contador"
                [value]="motivo()"
                (input)="motivo.set($any($event.target).value)"
              ></textarea>
              <p id="atalho-contador" data-testid="atalho-contador" class="text-xs text-fg-muted">
                {{ motivo().length }} / {{ motivoMaximo }}@if (faltamNoMotivo() > 0) { · faltam {{ faltamNoMotivo() }} para o mínimo de {{ motivoMinimo }} }
              </p>
            </div>

            <label class="mt-5 flex items-start gap-2.5 text-sm text-fg-2" for="atalho-bloqueantes">
              <input id="atalho-bloqueantes" data-testid="atalho-bloqueantes" type="checkbox" class="mt-0.5 size-4 accent-[var(--brand)]" [checked]="aceitar()" (change)="aceitar.set($any($event.target).checked)" />
              <span>Aceitar todos os achados bloqueantes de uma vez (Exceção em lote: cada tipo vira uma Exceção individual, com prazo, nome e motivo)</span>
            </label>

            @if (aceitar()) {
              <div class="mt-4 flex flex-col gap-1.5">
                <label for="atalho-validade" class="text-sm font-semibold text-fg">Exceções válidas até</label>
                <input
                  id="atalho-validade"
                  type="date"
                  data-testid="atalho-validade"
                  [attr.max]="dataMaxima()"
                  class="h-9 w-fit rounded-lg border border-line-strong bg-surface-1 px-3 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                  [attr.aria-invalid]="erroDaData() ? 'true' : null"
                  aria-describedby="atalho-validade-msg"
                  [value]="validaAte()"
                  (input)="validaAte.set($any($event.target).value)"
                />
                <p id="atalho-validade-msg" class="text-xs">
                  @if (erroDaData()) {
                    <span data-testid="atalho-validade-erro" class="text-bad-fg">{{ erroDaData() }}</span>
                  } @else {
                    <span class="text-fg-muted">No máximo {{ prazoMaximo }} dias; depois disso os achados voltam a bloquear.</span>
                  }
                </p>
              </div>
            }

            @if (erro(); as mensagem) {
              <p data-testid="atalho-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="atalho-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                hlmBtn
                type="button"
                data-testid="atalho-confirmar"
                [disabled]="enviando() || faltam().length > 0"
                [attr.title]="faltam().length ? 'Falta: ' + faltam().join('; ') : null"
                (click)="confirmar()"
              >
                <ng-icon name="lucideFastForward" size="16" aria-hidden="true" />{{ enviando() ? 'Pulando…' : 'Pular QA e HML' }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class AtalhoGavetaComponent {
  readonly aberta = input.required<boolean>();
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);
  /** "Hoje" da tela (os prazos são de calendário); injetável para teste. */
  readonly hoje = input<Date>(new Date());

  readonly enviar = output<OrdemDoAtalho>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly nomeMaximo = NOME_MAXIMO_DO_ATALHO;
  protected readonly motivoMinimo = MOTIVO_MINIMO_DO_ATALHO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DO_ATALHO;
  protected readonly prazoMaximo = PRAZO_MAXIMO_DO_ATALHO;

  protected readonly ordenadoPor = signal('');
  protected readonly motivo = signal('');
  protected readonly aceitar = signal(false);
  protected readonly validaAte = signal('');

  protected readonly dataMaxima = computed(() => dataEmDias(PRAZO_MAXIMO_DO_ATALHO, this.hoje()));
  protected readonly faltamNoMotivo = computed(() => Math.max(0, MOTIVO_MINIMO_DO_ATALHO - this.motivo().trim().length));
  protected readonly erroDaData = computed(() => {
    if (!this.aceitar()) return '';
    const v = this.validaAte();
    if (!v) return 'Escolha a data';
    const dias = diasAte(v, this.hoje());
    if (dias < 1) return 'Precisa ser depois de hoje';
    if (dias > PRAZO_MAXIMO_DO_ATALHO) return `No máximo ${PRAZO_MAXIMO_DO_ATALHO} dias (até ${dataBr(this.dataMaxima())})`;
    return '';
  });
  /** Para o botão desativado dizer o que falta. */
  protected readonly faltam = computed(() =>
    [
      !this.ordenadoPor().trim() && 'informe quem ordenou',
      this.faltamNoMotivo() > 0 && `escreva o motivo (mínimo de ${MOTIVO_MINIMO_DO_ATALHO} caracteres)`,
      this.erroDaData() && 'ajuste a validade',
    ].filter((f): f is string => !!f),
  );

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (!this.aberta()) return;
      this.ordenadoPor.set('');
      this.motivo.set('');
      this.aceitar.set(false);
      this.validaAte.set('');
    });
  }

  protected confirmar(): void {
    if (this.enviando() || this.faltam().length) return;
    const base = { ordenadoPor: this.ordenadoPor().trim(), motivo: this.motivo().trim(), aceitarBloqueantes: this.aceitar() };
    this.enviar.emit(this.aceitar() ? { ...base, validaAte: this.validaAte() } : base);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
