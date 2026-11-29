import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideShield, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { classeDaSeveridade, rotuloDaSeveridade } from '../../entregas/analises.apresentacao';
import { AMBIENTES, TIPOS, atalhosDePrazo, avaliarPedido, dataEmDias } from '../excecoes.apresentacao';
import type { AchadoParaPedido, PedidoDeExcecao } from '../excecoes.tipos';

const PRAZO_INICIAL: Record<string, number> = { 'falso-positivo': 90, 'risco-aceito': 30 };
const TODOS = AMBIENTES.map((a) => a.id);
const ERROS: Record<string, string> = {
  'excecao.pedido-pendente-existe': 'Já existe um pedido pendente para este tipo de achado nesta aplicação.',
};

const CAMPO =
  'w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none';
const ATALHO =
  'inline-flex h-8 items-center rounded-full border border-line-strong bg-surface-1 px-3 text-2xs font-semibold text-fg-2 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg';

/**
 * Gaveta "Pedir exceção": reutilizável (a lista a abre ao renovar; a tela da Entrega a abre com o Achado preenchido).
 * Componente burro: recebe o Achado e emite o pedido pronto no formato do contrato; quem chama a API é o serviço.
 * O botão desabilitado diz o que falta. Texto do Achado vem de terceiro: só interpolação.
 */
@Component({
  selector: 'est-pedir-excecao-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideShield, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[36rem]">
        <div data-testid="pedido" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              <span class="inline-flex w-fit items-center gap-1.5 rounded-full border border-line-strong bg-surface-2 px-2.5 py-0.5 text-2xs font-semibold text-fg-2">
                <ng-icon name="lucideShield" size="14" aria-hidden="true" />{{ achado()?.renova ? 'renovação' : 'novo pedido' }}
              </span>
              <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Pedir exceção</h2>
              <p hlmSheetDescription class="sr-only">Peça para o achado deixar de bloquear por um prazo, nos ambientes escolhidos.</p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="pedido-fechar" aria-label="Fechar" (click)="cancelar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            @if (achado(); as a) {
              <dl class="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2 text-sm">
                <dt class="text-fg-muted">Achado</dt>
                <dd class="min-w-0 text-fg break-words [overflow-wrap:anywhere]">
                  <span class="mr-1.5 font-semibold" [class]="classeSev(a.severidade)">{{ rotuloSev(a.severidade) }}</span>{{ a.titulo }}
                </dd>
                <dt class="text-fg-muted">Regra</dt>
                <dd class="min-w-0 text-fg break-words [overflow-wrap:anywhere]">{{ a.fonte }}@if (a.regraId) { · <span class="font-mono text-xs">{{ a.regraId }}</span> }</dd>
                <dt class="text-fg-muted">Aplicação</dt>
                <dd class="min-w-0 text-fg break-words [overflow-wrap:anywhere]">{{ a.aplicacaoNome }}</dd>
              </dl>

              <fieldset class="mt-5">
                <legend class="mb-1.5 text-sm font-semibold text-fg">Tipo</legend>
                <div class="grid gap-2 sm:grid-cols-2">
                  @for (t of tipos; track t.id) {
                    <label class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line-strong bg-surface-1 px-3 py-2.5 text-sm has-checked:border-brand-hover has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-fg">
                      <input type="radio" name="tipo-da-excecao" class="mt-1" [attr.data-testid]="'tipo-' + t.id" [value]="t.id" [checked]="tipo() === t.id" (change)="escolherTipo(t.id)" />
                      <span><span class="block font-semibold text-fg">{{ t.rotulo }}</span><span class="text-xs text-fg-muted">até {{ t.maxDias }} dias</span></span>
                    </label>
                  }
                </div>
              </fieldset>

              <fieldset class="mt-5">
                <legend class="mb-1.5 text-sm font-semibold text-fg">Vale em</legend>
                <div class="flex flex-wrap gap-2">
                  @for (amb of ambientes; track amb.id) {
                    <label class="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-surface-1 px-3 py-1.5 text-sm text-fg-2 has-checked:border-brand-hover has-checked:bg-brand-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-fg">
                      <input type="checkbox" data-testid="ambiente" [value]="amb.id" [checked]="marcados().includes(amb.id)" (change)="alternar(amb.id)" />{{ amb.rotulo }}
                    </label>
                  }
                </div>
              </fieldset>

              <div class="mt-5 flex flex-col gap-1.5">
                <label for="validade-da-excecao" class="text-sm font-semibold text-fg">Válida até</label>
                <div class="flex flex-wrap items-center gap-2">
                  <input
                    id="validade-da-excecao"
                    type="date"
                    data-testid="validade"
                    class="h-9 rounded-lg border border-line-strong bg-surface-1 px-3 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                    [attr.aria-invalid]="avaliacao().erroDaData ? 'true' : null"
                    [attr.aria-describedby]="'validade-msg'"
                    [value]="validaAte()"
                    (input)="validaAte.set($any($event.target).value)"
                  />
                  @for (dias of atalhos(); track dias) {
                    <button type="button" data-testid="atalho" [class]="atalhoClasse" (click)="validaAte.set(dataEm(dias))">{{ dias }} dias</button>
                  }
                </div>
                <p id="validade-msg" class="text-xs">
                  @if (avaliacao().erroDaData) {
                    <span data-testid="validade-erro" class="text-bad-fg">{{ avaliacao().erroDaData }}</span>
                  } @else {
                    <span data-testid="validade-aviso" class="text-fg-muted">{{ avaliacao().avisoDaData }}</span>
                  }
                </p>
              </div>

              <div class="mt-5 flex flex-col gap-1.5">
                <label for="motivo-do-pedido" class="text-sm font-semibold text-fg">Motivo</label>
                <textarea
                  id="motivo-do-pedido"
                  data-testid="motivo"
                  rows="4"
                  [class]="campo"
                  [placeholder]="dicaDoMotivo()"
                  [value]="motivo()"
                  (input)="motivo.set($any($event.target).value)"
                ></textarea>
                <p data-testid="motivo-contador" class="text-xs text-fg-muted">{{ contador() }}</p>
              </div>

              <p class="mt-5 flex items-start gap-2 text-sm text-fg-2">
                <ng-icon name="lucideTriangleAlert" size="16" class="mt-0.5 shrink-0 text-run-fg" aria-hidden="true" />
                Até ser aprovada por outra pessoa, o achado continua bloqueando.
              </p>

              @if (erro(); as codigo) {
                <p role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ textoDoErro(codigo) }}</p>
              }

              <div class="mt-8 flex flex-wrap justify-end gap-2">
                <button hlmBtn type="button" variant="outline" data-testid="cancelar" (click)="cancelar.emit()">Cancelar</button>
                <button
                  hlmBtn
                  type="button"
                  data-testid="enviar"
                  [disabled]="enviando() || avaliacao().faltam.length > 0"
                  [attr.title]="avaliacao().faltam.length ? 'Falta: ' + avaliacao().faltam.join('; ') : null"
                  (click)="enviarPedido(a)"
                >
                  <ng-icon name="lucideShield" size="16" aria-hidden="true" />{{ enviando() ? 'Enviando…' : 'Enviar pedido' }}
                </button>
              </div>
            }
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class PedirExcecaoGavetaComponent {
  readonly aberta = input.required<boolean>();
  /** O Achado de onde nasce o pedido (ou a Exceção que se renova); ausente = nada a mostrar. */
  readonly achado = input<AchadoParaPedido | null>(null);
  readonly enviando = input(false);
  /** Código do erro do último envio (`excecao.pedido-pendente-existe`…); ausente = sem erro. */
  readonly erro = input<string | null>(null);
  /** "Hoje" da tela (os prazos são de calendário); injetável para teste. */
  readonly hoje = input<Date>(new Date());

  readonly enviar = output<PedidoDeExcecao>();
  readonly cancelar = output<void>();

  protected readonly tipos = TIPOS;
  protected readonly ambientes = AMBIENTES;
  protected readonly campo = CAMPO;
  protected readonly atalhoClasse = ATALHO;
  protected readonly rotuloSev = rotuloDaSeveridade;
  protected readonly classeSev = classeDaSeveridade;

  protected readonly tipo = signal('falso-positivo');
  protected readonly marcados = signal<string[]>(TODOS);
  protected readonly validaAte = signal('');
  protected readonly motivo = signal('');

  protected readonly avaliacao = computed(() =>
    avaliarPedido({ tipo: this.tipo(), ambientes: this.marcados(), validaAte: this.validaAte(), motivo: this.motivo() }, this.hoje()),
  );
  protected readonly atalhos = computed(() => atalhosDePrazo(this.tipo()));
  protected readonly dicaDoMotivo = computed(() => TIPOS.find((t) => t.id === this.tipo())?.dica ?? '');
  protected readonly contador = computed(() => {
    const faltam = this.avaliacao().faltamNoMotivo;
    if (faltam > 0) return `${faltam} ${faltam === 1 ? 'caractere' : 'caracteres'} a mais, no mínimo`;
    return `${this.motivo().trim().length} caracteres`;
  });

  constructor() {
    // Cada Achado (ou renovação) abre um formulário novo.
    effect(() => {
      const a = this.achado();
      const renova = a?.renova;
      const tipo = TIPOS.find((t) => t.id === renova?.tipo) ?? TIPOS[0];
      this.tipo.set(tipo.id);
      this.marcados.set(renova ? TODOS.filter((id) => renova.ambientes.includes(id)) : TODOS);
      this.validaAte.set(dataEmDias(renova ? Math.min(90, tipo.maxDias) : PRAZO_INICIAL[tipo.id], this.hoje()));
      this.motivo.set('');
    });
  }

  protected dataEm(dias: number): string {
    return dataEmDias(dias, this.hoje());
  }

  /** Trocar o tipo refaz os padrões dele (Ambientes e prazo), como no protótipo. */
  protected escolherTipo(id: string): void {
    this.tipo.set(id);
    this.marcados.set(id === 'falso-positivo' ? TODOS : TODOS.filter((a) => a !== 'producao'));
    this.validaAte.set(dataEmDias(PRAZO_INICIAL[id], this.hoje()));
  }

  protected alternar(ambiente: string): void {
    this.marcados.update((m) => (m.includes(ambiente) ? m.filter((x) => x !== ambiente) : [...m, ambiente]));
  }

  protected textoDoErro(codigo: string): string {
    return ERROS[codigo] ?? 'Não foi possível enviar o pedido. Tente de novo.';
  }

  protected enviarPedido(a: AchadoParaPedido): void {
    if (this.enviando() || this.avaliacao().faltam.length) return;
    this.enviar.emit({
      aplicacaoId: a.aplicacaoId,
      entregaId: a.entregaId ?? null,
      fluxoId: a.fluxoId ?? null,
      achado: { chaveDoTipo: a.chaveDoTipo },
      tipo: this.tipo(),
      ambientes: TODOS.filter((id) => this.marcados().includes(id)),
      validaAte: this.validaAte(),
      motivo: this.motivo().trim(),
      renovaId: a.renova?.id ?? null,
    });
  }

  /** Esc e clique no véu fecham pelo diálogo. */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.cancelar.emit();
  }
}
