import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideFastForward, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { dataBr, dataEmDias, diasAte } from '../../excecoes/excecoes.apresentacao';
import { MOTIVO_MAXIMO_DO_ATALHO, MOTIVO_MINIMO_DO_ATALHO, NOME_MAXIMO_DO_ATALHO, PRAZO_MAXIMO_DO_ATALHO } from '../entregas.apresentacao';
import type { OrdemDoAtalho } from '../entregas.tipos';


/**
 * Gaveta do Atalho (pular qa e hml de um Fluxo): quem ordenou, motivo e, se a pessoa quiser, aceitar de antemão os achados
 * bloqueantes (Exceção em lote, com validade de até 90 dias). Burra: não chama a API; emite a ordem pronta. O erro da API chega
 * pronto (mensagem), em `role="alert"`. O Atalho NÃO pula o gate de segurança nem a trava de dependência da Liberação.
 */
@Component({
  selector: 'est-atalho-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports],
  providers: [provideIcons({ lucideFastForward, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gaveta en-gaveta">
        <div data-testid="atalho" class="flex h-full min-h-0 flex-col">
          <div class="g-corpo">
            <header class="dh">
              <div class="min-w-0">
                <span class="pill run"><ng-icon name="lucideFastForward" class="i" aria-hidden="true" />Atalho</span>
                <h2 hlmSheetTitle>{{ alvo() }}</h2>
              </div>
              <button type="button" class="x" data-testid="atalho-fechar" aria-label="Fechar" (click)="cancelar.emit()">
                <ng-icon name="lucideX" size="16" aria-hidden="true" />
              </button>
            </header>

            <div data-testid="atalho-avisos">
              <p hlmSheetDescription class="txt">
                O Atalho faz só o Deploy: ligar o flag é um segundo ato, com o mesmo registro. Ele <b>não pula o gate de segurança</b> sem Exceção e <b>não pula a trava de dependência</b> da Liberação.
              </p>
            </div>

            <label class="rotc" for="atalho-ordenado-por">Quem ordenou (obrigatório)</label>
            <input id="atalho-ordenado-por" data-testid="atalho-ordenado-por" type="text" class="campo2" list="atalho-pessoas" [attr.maxlength]="nomeMaximo" placeholder="Escolha alguém da aplicação ou digite o nome" [value]="ordenadoPor()" (input)="ordenadoPor.set($any($event.target).value)" />
            <datalist id="atalho-pessoas">@for (p of pessoas(); track p) { <option [value]="p"></option> }</datalist>

            <label class="rotc" for="atalho-motivo">Motivo (obrigatório)</label>
            <textarea id="atalho-motivo" data-testid="atalho-motivo" rows="4" class="campo2" [attr.maxlength]="motivoMaximo" aria-describedby="atalho-contador" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
            <p id="atalho-contador" data-testid="atalho-contador" class="cont">
              {{ motivo().length }} / {{ motivoMaximo }}@if (faltamNoMotivo() > 0) { · faltam {{ faltamNoMotivo() }} para o mínimo de {{ motivoMinimo }} }
            </p>

            <label class="check" for="atalho-bloqueantes">
              <input id="atalho-bloqueantes" data-testid="atalho-bloqueantes" type="checkbox" [checked]="aceitar()" (change)="aceitar.set($any($event.target).checked)" />
              <span>Aceitar todos os achados bloqueantes de uma vez (Exceção em lote: cada tipo vira uma Exceção individual, com prazo, nome e motivo)</span>
            </label>

            @if (aceitar()) {
              <label class="rotc" for="atalho-validade">Exceções válidas até</label>
              <input id="atalho-validade" type="date" data-testid="atalho-validade" class="campo2 data" [attr.max]="dataMaxima()" [attr.aria-invalid]="erroDaData() ? 'true' : null" aria-describedby="atalho-validade-msg" [value]="validaAte()" (input)="validaAte.set($any($event.target).value)" />
              <p id="atalho-validade-msg" class="cont">
                @if (erroDaData()) {
                  <span data-testid="atalho-validade-erro" class="ruim">{{ erroDaData() }}</span>
                } @else {
                  No máximo {{ prazoMaximo }} dias; depois disso os achados voltam a bloquear.
                }
              </p>
            }

            <p class="txt">A Esteira posta o motivo e o nome na MR da Fatia.</p>


            @if (erro(); as mensagem) {
              <p data-testid="atalho-erro" role="alert" class="faixa bad mt-4">{{ mensagem }}</p>
            }
          </div>
          <div class="g-pe">
            <button type="button" class="btn g esq" data-testid="atalho-cancelar" (click)="cancelar.emit()">Cancelar</button>
            <button type="button" class="btn p" data-testid="atalho-confirmar" [disabled]="enviando() || faltam().length > 0" [attr.title]="faltam().length ? 'Falta: ' + faltam().join('; ') : null" (click)="confirmar()">
              <ng-icon name="lucideFastForward" class="i" aria-hidden="true" />{{ enviando() ? 'Pulando…' : alvo() }}
            </button>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class AtalhoGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** O Projeto do Fluxo não tem HML: o Atalho pula só o QA. */
  readonly semHml = input(false);
  protected readonly alvo = computed(() => (this.semHml() ? 'Pular QA' : 'Pular QA e HML'));
  readonly enviando = input(false);
  /** Mensagem da API do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);
  /** "Hoje" da tela (os prazos são de calendário); injetável para teste. */
  readonly hoje = input<Date>(new Date());

  readonly enviar = output<OrdemDoAtalho>();
  readonly cancelar = output<void>();

  protected readonly nomeMaximo = NOME_MAXIMO_DO_ATALHO;
  protected readonly motivoMinimo = MOTIVO_MINIMO_DO_ATALHO;
  protected readonly motivoMaximo = MOTIVO_MAXIMO_DO_ATALHO;
  protected readonly prazoMaximo = PRAZO_MAXIMO_DO_ATALHO;

  /** Nomes das pessoas com papel na aplicação: sugestão, o nome digitado também vale. */
  readonly pessoas = input<string[]>([]);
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
