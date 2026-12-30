import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideShieldCheck, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { MOTIVO_MINIMO_DO_PEDIDO, dataBr, dataEmDias, diasAte } from '../../excecoes/excecoes.apresentacao';
import type { OrdemDeLote } from '../../excecoes/excecoes.tipos';
import { classeDaSeveridade, rotuloDaSeveridade } from '../analises.apresentacao';
import type { TipoDoLote } from '../excecoes-da-entrega.service';

const AMBIENTES = [
  { id: 'qa', rotulo: 'QA' },
  { id: 'hml', rotulo: 'HML' },
  { id: 'producao', rotulo: 'Produção' },
];

/** O lote vale por, no máximo, 90 dias (risco aceito). */
const PRAZO_MAXIMO = 90;
const ERROS: Record<string, string> = {
  'excecao.lote-sem-bloqueantes': 'Não há mais achado bloqueante sem exceção nesta Etapa. Recarregue a Entrega.',
  'excecao.lote-grande-demais': 'São tipos demais para um lote só. Peça as exceções por tipo.',
  'excecao.sem-permissao': 'Você não pode aceitar o lote nesta Aplicação.',
};

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';

/**
 * Diálogo da Exceção em lote: mostra os tipos de Achado que serão cobertos, pede quem ordenou, o motivo e a validade
 * (até 90 dias) e emite a ordem pronta. Burro: não chama a API. Títulos vêm de terceiro: só interpolação.
 */
@Component({
  selector: 'est-excecao-lote-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideShieldCheck, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[36rem]">
        <div data-testid="lote" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Aceitar todos os bloqueantes</h2>
              <p hlmSheetDescription class="text-sm text-fg-muted">Cada tipo de achado vira uma exceção individual, com prazo, nome de quem ordenou e motivo.</p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="lote-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <h3 class="text-sm font-semibold text-fg">Tipos que serão cobertos</h3>
            @if (carregando()) {
              <p data-testid="lote-carregando" role="status" class="mt-2 text-sm text-fg-muted">Procurando os achados bloqueantes…</p>
            } @else if (erroDosTipos()) {
              <p data-testid="lote-erro-tipos" role="alert" class="mt-2 flex items-center gap-2 text-sm text-bad-fg">
                <ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" />Não foi possível listar os achados bloqueantes. Feche e tente de novo.
              </p>
            } @else if (tipos().length === 0) {
              <p data-testid="lote-vazio" class="mt-2 text-sm text-fg-muted">Nenhum achado bloqueante sem exceção nesta Etapa.</p>
            } @else {
              <p data-testid="lote-resumo" class="mt-1 text-xs text-fg-muted">{{ tipos().length }} {{ tipos().length === 1 ? 'tipo' : 'tipos' }} de achado</p>
              <ul class="mt-2 flex max-h-56 flex-col divide-y divide-line overflow-y-auto rounded-lg border border-line">
                @for (t of tipos(); track t.chaveDoTipo) {
                  <li data-testid="lote-tipo" class="min-w-0 px-3 py-2 text-sm">
                    <span class="mr-1.5 text-2xs font-semibold uppercase tracking-wide" [class]="classeSev(t.severidade)">{{ rotuloSev(t.severidade) }}</span>
                    <span class="break-words text-fg [overflow-wrap:anywhere]">{{ t.titulo }}</span>
                    @if (t.regraId) { <span class="ml-1 font-mono text-2xs text-fg-muted [overflow-wrap:anywhere]">{{ t.regraId }}</span> }
                  </li>
                }
              </ul>
            }

            <fieldset class="mt-5">
              <legend class="text-sm font-semibold text-fg">Onde vale</legend>
              <div class="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                @for (a of ambientesDoLote; track a.id) {
                  <label class="inline-flex items-center gap-2 text-sm text-fg-2">
                    <input
                      type="checkbox"
                      class="size-4 accent-brand-hover"
                      [attr.data-testid]="'lote-ambiente-' + a.id"
                      [checked]="a.id === daEtapa() || marcados().includes(a.id)"
                      [disabled]="a.id === daEtapa()"
                      (change)="marcar(a.id, $any($event.target).checked)"
                    />
                    {{ a.rotulo }}@if (a.id === daEtapa()) { <span class="text-2xs text-fg-muted">(esta Etapa)</span> }
                  </label>
                }
              </div>
              <p class="mt-1.5 text-xs text-fg-muted">Nos ambientes marcados o achado deixa de bloquear, sem outra aprovação.</p>
            </fieldset>

            <div class="mt-5 flex flex-col gap-1.5">
              <label for="lote-ordenado-por" class="text-sm font-semibold text-fg">Quem ordenou</label>
              <input id="lote-ordenado-por" data-testid="lote-ordenado-por" type="text" maxlength="200" list="lote-pessoas" placeholder="Escolha alguém da aplicação ou digite o nome" [class]="campo" [value]="ordenadoPor()" (input)="ordenadoPor.set($any($event.target).value)" />
              <datalist id="lote-pessoas">@for (p of pessoas(); track p) { <option [value]="p"></option> }</datalist>
            </div>

            <div class="mt-5 flex flex-col gap-1.5">
              <label for="lote-validade" class="text-sm font-semibold text-fg">Válida até</label>
              <input
                id="lote-validade"
                type="date"
                data-testid="lote-validade"
                class="h-9 w-fit rounded-lg border border-line-strong bg-surface-1 px-3 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                [attr.aria-invalid]="erroDaData() ? 'true' : null"
                aria-describedby="lote-validade-msg"
                [value]="validaAte()"
                (input)="validaAte.set($any($event.target).value)"
              />
              <p id="lote-validade-msg" class="text-xs">
                @if (erroDaData()) {
                  <span data-testid="lote-validade-erro" class="text-bad-fg">{{ erroDaData() }}</span>
                } @else {
                  <span class="text-fg-muted">No máximo {{ prazoMaximo }} dias; depois disso os achados voltam a bloquear.</span>
                }
              </p>
            </div>

            <div class="mt-5 flex flex-col gap-1.5">
              <label for="lote-motivo" class="text-sm font-semibold text-fg">Motivo</label>
              <textarea id="lote-motivo" data-testid="lote-motivo" rows="4" [class]="campo" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
              <p class="text-xs text-fg-muted">{{ contador() }}</p>
            </div>

            @if (erro(); as codigo) {
              <p data-testid="lote-erro" role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ textoDoErro(codigo) }}</p>
            }

            <div class="mt-8 flex flex-wrap justify-end gap-2">
              <button hlmBtn type="button" variant="outline" data-testid="lote-cancelar" (click)="cancelar.emit()">Cancelar</button>
              <button
                hlmBtn
                type="button"
                data-testid="lote-confirmar"
                [disabled]="enviando() || faltam().length > 0"
                [attr.title]="faltam().length ? 'Falta: ' + faltam().join('; ') : null"
                (click)="enviar()"
              >
                <ng-icon name="lucideShieldCheck" size="16" aria-hidden="true" />{{ enviando() ? 'Aceitando…' : 'Aceitar o lote' }}
              </button>
            </div>
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ExcecaoLoteDialogComponent {
  readonly aberta = input.required<boolean>();
  readonly tipos = input<readonly TipoDoLote[]>([]);
  /** A Etapa barrada (`qa`, `hml` ou `prd`): o Ambiente dela vem marcado e não sai. */
  readonly etapa = input('qa');
  readonly carregando = input(false);
  readonly erroDosTipos = input(false);
  readonly enviando = input(false);
  /** Código do erro do último envio; ausente = sem erro. */
  readonly erro = input<string | null>(null);
  /** "Hoje" da tela (os prazos são de calendário); injetável para teste. */
  readonly hoje = input<Date>(new Date());

  readonly confirmar = output<OrdemDeLote>();
  readonly cancelar = output<void>();

  protected readonly campo = CAMPO;
  protected readonly prazoMaximo = PRAZO_MAXIMO;
  protected readonly rotuloSev = rotuloDaSeveridade;
  protected readonly classeSev = classeDaSeveridade;

  protected readonly ambientesDoLote = AMBIENTES;
  protected readonly daEtapa = computed(() => (this.etapa() === 'prd' ? 'producao' : this.etapa()));
  protected readonly marcados = signal<string[]>([]);
  /** Nomes das pessoas com papel na aplicação: sugestão, o nome digitado também vale. */
  readonly pessoas = input<string[]>([]);
  protected readonly ordenadoPor = signal('');
  protected readonly motivo = signal('');
  protected readonly validaAte = signal('');

  protected readonly erroDaData = computed(() => {
    const v = this.validaAte();
    if (!v) return 'Escolha a data';
    const dias = diasAte(v, this.hoje());
    if (dias < 1) return 'Precisa ser depois de hoje';
    if (dias > PRAZO_MAXIMO) return `No máximo ${PRAZO_MAXIMO} dias (até ${dataBr(dataEmDias(PRAZO_MAXIMO, this.hoje()))})`;
    return '';
  });
  private readonly faltamNoMotivo = computed(() => Math.max(0, MOTIVO_MINIMO_DO_PEDIDO - this.motivo().trim().length));
  protected readonly contador = computed(() => {
    const f = this.faltamNoMotivo();
    return f > 0 ? `${f} ${f === 1 ? 'caractere' : 'caracteres'} a mais, no mínimo` : `${this.motivo().trim().length} caracteres`;
  });
  /** Para o botão desabilitado dizer o que falta. */
  protected readonly faltam = computed(() =>
    [
      this.tipos().length === 0 && 'não há achado bloqueante a cobrir',
      !this.ordenadoPor().trim() && 'informe quem ordenou',
      this.erroDaData() && 'ajuste a validade',
      this.faltamNoMotivo() > 0 && 'escreva o motivo',
    ].filter((f): f is string => !!f),
  );

  constructor() {
    // Cada abertura é um formulário novo.
    effect(() => {
      if (!this.aberta()) return;
      this.marcados.set([]);
      this.ordenadoPor.set('');
      this.motivo.set('');
      this.validaAte.set('');
    });
  }

  protected textoDoErro(codigo: string): string {
    return ERROS[codigo] ?? 'Não foi possível aceitar o lote. Tente de novo.';
  }

  protected enviar(): void {
    if (this.enviando() || this.faltam().length) return;
    this.confirmar.emit({ ordenadoPor: this.ordenadoPor().trim(), motivo: this.motivo().trim(), validaAte: this.validaAte(),
      ambientes: AMBIENTES.map((a) => a.id).filter((id) => id === this.daEtapa() || this.marcados().includes(id)),
    });
  }

  protected marcar(id: string, sim: boolean): void {
    this.marcados.update((m) => (sim ? [...m, id] : m.filter((x) => x !== id)));
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
