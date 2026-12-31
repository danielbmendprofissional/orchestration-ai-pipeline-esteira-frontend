import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, input, output, signal, untracked } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleCheck, lucideCircleX, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { rotuloDaSeveridade } from '../../entregas/analises.apresentacao';
import { MOTIVO_MINIMO_DA_DECISAO, MOTIVO_MINIMO_DO_PEDIDO, classeDaPilula, dataEmDias } from '../excecoes.apresentacao';
import { POR_QUE_FICA_DE_FORA, elegiveis, prazoMaximoDe, type AcaoEmLote, type OrdemEmLote, type ResultadoDoItem } from '../excecoes.lote';
import type { Excecao } from '../excecoes.tipos';

/**
 * Gaveta das selecionadas: "Editar" escolhe entre renovar e revogar; "Excluir" é direto. Componente burro: recebe as
 * Exceções e emite a ordem. Depois de enviado, mostra o que deu certo e o que falhou.
 */
@Component({
  selector: 'est-excecoes-lote-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/excecoes.css',
  imports: [NgIcon, HlmSheetImports],
  providers: [provideIcons({ lucideCircleCheck, lucideCircleX, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="modo() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gap-0 border-line bg-surface-1 p-0 shadow-drawer data-[side=right]:w-[min(540px,100%)] data-[side=right]:sm:max-w-none">
        <div data-testid="lote" class="gaveta exc-gav">
          <div class="dh">
            <div>
              <h2 hlmSheetTitle>{{ titulo() }}</h2>
              <p hlmSheetDescription class="sr-only">Ação sobre as Exceções selecionadas na lista.</p>
            </div>
            <button type="button" class="x" aria-label="Fechar" (click)="fechar.emit()"><ng-icon class="i" name="lucideX" size="16" aria-hidden="true" /></button>
          </div>

          @if (resultado(); as r) {
            <ul class="ondes">
              @for (x of r; track x.item.id) {
                <li class="onde" data-testid="lote-resultado">
                  <ng-icon class="i" [name]="x.ok ? 'lucideCircleCheck' : 'lucideCircleX'" [style.color]="x.ok ? 'var(--ok-tx)' : 'var(--bad-tx)'" size="16" aria-hidden="true" />
                  <span><b>{{ x.item.achadoTitulo }}</b><span class="sub2">{{ x.item.aplicacaoNome }} · {{ x.ok ? 'feito' : 'não foi feito' }}</span></span>
                </li>
              }
            </ul>
            <div class="acoes dir" style="margin-top:18px"><button type="button" class="btn p" data-testid="lote-entendi" (click)="fechar.emit()">Entendi</button></div>
          } @else {
            <ul class="ondes">
              @for (e of entram(); track e.id) {
                <li class="onde">
                  <span [class]="pilula(e.achadoSeveridade)">{{ rotuloSev(e.achadoSeveridade) }}</span>
                  <span><b>{{ e.achadoTitulo }}</b><span class="sub2">{{ e.aplicacaoNome }}</span></span>
                </li>
              }
            </ul>
            @if (fora(); as n) {
              <p data-testid="lote-fora" class="obs">{{ n }} {{ n === 1 ? 'fica' : 'ficam' }} de fora: {{ porQue() }}.</p>
            }

            @if (modo() === 'editar') {
              <fieldset class="fld" style="margin-top:16px">
                <legend>O que fazer</legend>
                <div class="tipos">
                  <label class="opc"><input type="radio" name="acao-em-lote" data-testid="lote-renovar" [checked]="acao() === 'renovar'" (change)="escolher('renovar')" /><span><strong>Renovar</strong><small>pede um prazo novo</small></span></label>
                  <label class="opc"><input type="radio" name="acao-em-lote" data-testid="lote-revogar" [checked]="acao() === 'revogar'" (change)="escolher('revogar')" /><span><strong>Revogar</strong><small>volta a bloquear já</small></span></label>
                </div>
              </fieldset>
            }
            @if (acao() === 'renovar') {
              <label class="fld">
                <span>Nova validade, em dias (no máximo {{ maximo() }} para esta seleção)</span>
                <input type="number" class="inp" data-testid="lote-dias" min="1" [max]="maximo()" [value]="dias()" (input)="dias.set(+$any($event.target).value)" />
              </label>
            }
            <label class="fld">
              <span>Motivo (vale para todas)</span>
              <textarea class="inp" data-testid="lote-motivo" maxlength="2000" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
              <small>Mínimo de {{ minimo() }} caracteres.</small>
            </label>
            <p class="obs"><ng-icon class="i" name="lucideTriangleAlert" size="14" aria-hidden="true" />{{ efeito() }}</p>

            <div class="acoes dir" style="margin-top:18px">
              <button type="button" class="btn g esq" (click)="fechar.emit()">Voltar</button>
              <button type="button" data-testid="lote-confirmar" [class]="acao() === 'renovar' ? 'btn p' : 'btn d'" [disabled]="!!falta() || enviando()" [attr.title]="falta() || null" (click)="confirmar()">
                {{ acao() === 'renovar' ? 'Pedir renovação' : acao() === 'revogar' ? 'Revogar' : 'Excluir' }}
              </button>
            </div>
          }
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ExcecoesLoteGavetaComponent {
  readonly modo = input<'editar' | 'excluir' | null>(null);
  readonly itens = input<readonly Excecao[]>([]);
  readonly enviando = input(false);
  readonly resultado = input<readonly ResultadoDoItem[] | null>(null);
  readonly executar = output<OrdemEmLote & { itens: Excecao[] }>();
  readonly fechar = output<void>();

  protected readonly acao = signal<AcaoEmLote>('renovar');
  protected readonly motivo = signal('');
  protected readonly dias = signal(30);

  protected readonly entram = computed(() => elegiveis(this.acao(), this.itens()));
  protected readonly fora = computed(() => this.itens().length - this.entram().length);
  protected readonly porQue = computed(() => POR_QUE_FICA_DE_FORA[this.acao()]);
  protected readonly maximo = computed(() => (this.entram().length ? prazoMaximoDe(this.entram()) : 90));
  protected readonly minimo = computed(() => (this.acao() === 'renovar' ? MOTIVO_MINIMO_DO_PEDIDO : MOTIVO_MINIMO_DA_DECISAO));
  protected readonly titulo = computed(() => {
    const verbo = this.modo() === 'excluir' ? 'Excluir' : 'Editar';
    const n = this.itens().length;
    return `${verbo} ${n} ${n === 1 ? 'Exceção' : 'Exceções'}`;
  });
  protected readonly efeito = computed(
    () =>
      ({
        renovar: 'Cada uma vira um pedido novo, que precisa ser aprovado. A atual vale até vencer.',
        revogar: 'Vale na hora: o achado volta a bloquear. Não dá para desfazer.',
        excluir: 'Saem da lista e o achado volta a bloquear. O registro fica na Auditoria. Não dá para desfazer.',
      })[this.acao()],
  );
  protected readonly falta = computed(() => {
    if (!this.entram().length) return 'Nenhuma das selecionadas aceita esta ação';
    if (this.acao() === 'renovar' && !(this.dias() >= 1 && this.dias() <= this.maximo())) return 'Ajuste a validade';
    return this.motivo().trim().length < this.minimo() ? 'Escreva o motivo' : '';
  });

  protected readonly pilula = classeDaPilula;
  protected readonly rotuloSev = rotuloDaSeveridade;

  constructor() {
    // Cada abertura começa limpa.
    effect(() => {
      const modo = this.modo();
      untracked(() => {
        if (modo) this.escolher(modo === 'excluir' ? 'excluir' : 'renovar');
      });
    });
  }

  protected escolher(acao: AcaoEmLote): void {
    this.acao.set(acao);
    this.motivo.set('');
    this.dias.set(Math.min(30, this.maximo()));
  }

  protected confirmar(): void {
    const acao = this.acao();
    this.executar.emit({
      acao,
      motivo: this.motivo().trim(),
      validaAte: acao === 'renovar' ? dataEmDias(this.dias(), new Date()) : undefined,
      itens: this.entram(),
    });
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.modo()) this.fechar.emit();
  }
}
