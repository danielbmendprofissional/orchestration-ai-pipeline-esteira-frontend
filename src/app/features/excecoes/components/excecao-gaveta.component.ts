import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideChevronRight, lucideClock, lucideHistory, lucideRefreshCw, lucideServer, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { classeDaSeveridade, rotuloDaSeveridade } from '../../entregas/analises.apresentacao';
import { nomeDaEtapa } from '../../entregas/entregas.apresentacao';
import { dataEHoraDe } from '../../auditoria/auditoria.apresentacao';
import {
  AMBIENTES, MOTIVO_MINIMO_DA_DECISAO, estadoDaExcecao, linkDaAuditoria, linkDaEtapa, rotuloDoTipo, textoDaValidade, type AcoesDaExcecao,
} from '../excecoes.apresentacao';
import type { ExcecaoDetalhe } from '../excecoes.tipos';
import { ExcecaoEstadoComponent } from './excecao-estado.component';

type ModoDeMotivo = 'aprovar' | 'reprovar' | 'revogar';

const MOTIVOS: Record<ModoDeMotivo, { rotulo: string; dica: string; confirmar: string; perigo: boolean }> = {
  aprovar: { rotulo: 'Motivo da autoaprovação', dica: 'ex.: único aprovador técnico disponível', confirmar: 'Confirmar autoaprovação', perigo: false },
  reprovar: { rotulo: 'Motivo da reprovação', dica: 'ex.: tem correção simples; corrigir em vez de aceitar', confirmar: 'Confirmar reprovação', perigo: true },
  revogar: { rotulo: 'Motivo da revogação', dica: 'ex.: corrigido na v4.1.0', confirmar: 'Confirmar revogação', perigo: true },
};

const QUEM_DECIDIU: Record<string, string> = { ativa: 'Aprovada por', reprovada: 'Reprovada por', revogada: 'Revogada por', cancelada: 'Cancelada por' };
const MOTIVO_DA_DECISAO: Record<string, string> = { reprovada: 'Motivo da reprovação', revogada: 'Motivo da revogação' };

/**
 * Gaveta da Exceção: Achado, tipo, Ambientes, validade, quem pediu e quem decidiu, motivo, "onde o achado aparece" e o link
 * para a auditoria. As ações vêm prontas do pai (`acoes`, por papel e estado): o que não vale não é desenhado. Reprovar, revogar
 * e autoaprovar pedem o motivo (≥ 10) aqui dentro antes de confirmar. Todo texto vem de pessoa ou terceiro: só interpolação.
 */
@Component({
  selector: 'est-excecao-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, RouterLink, HlmSheetImports, HlmButtonImports, ExcecaoEstadoComponent],
  providers: [provideIcons({ lucideCheck, lucideChevronRight, lucideClock, lucideHistory, lucideRefreshCw, lucideServer, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[36rem]">
        <div data-testid="gaveta" class="flex h-full min-h-0 flex-col">
          <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div class="flex min-w-0 flex-col gap-2">
              @if (detalhe(); as d) {
                <est-excecao-estado [estado]="estado()" />
                <h2 hlmSheetTitle data-testid="titulo" class="text-xl leading-snug font-semibold text-fg break-words [overflow-wrap:anywhere]">{{ d.achadoTitulo }}</h2>
              } @else {
                <h2 hlmSheetTitle class="text-xl font-semibold text-fg">Exceção</h2>
              }
              <p hlmSheetDescription class="sr-only">Achado, prazo, quem pediu e decidiu, motivo e onde o achado aparece.</p>
            </div>
            <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="gaveta-fechar" aria-label="Fechar" (click)="fechar.emit()">
              <ng-icon name="lucideX" size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            @if (carregando()) {
              <p role="status" class="text-sm text-fg-muted">Carregando a exceção…</p>
            } @else if (naoEncontrado()) {
              <p data-testid="nao-encontrada" role="alert" class="rounded-lg border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-fg-2">
                Exceção não encontrada ou sem acesso.
              </p>
            } @else if (falhou()) {
              <div role="alert" class="flex flex-wrap items-center gap-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
                <span>Não foi possível carregar esta exceção.</span>
                <button hlmBtn type="button" variant="outline" size="sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
              </div>
            } @else if (detalhe(); as d) {
              <dl class="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2 text-sm">
                <dt class="text-fg-muted">Achado</dt>
                <dd class="min-w-0 text-fg break-words [overflow-wrap:anywhere]">
                  <span class="mr-1.5 font-semibold" [class]="classeSev(d.achadoSeveridade)">{{ rotuloSev(d.achadoSeveridade) }}</span>{{ d.achadoFonte }}
                  @if (d.achadoRegraId) { · <span class="font-mono text-xs">{{ d.achadoRegraId }}</span> }
                </dd>
                <dt class="text-fg-muted">Aplicação</dt>
                <dd class="min-w-0 text-fg break-words [overflow-wrap:anywhere]">{{ d.aplicacaoNome }}</dd>
                <dt class="text-fg-muted">Tipo</dt>
                <dd class="text-fg">{{ tipo() }}</dd>
                <dt class="text-fg-muted">Vale em</dt>
                <dd class="flex flex-wrap gap-1">
                  @for (a of ambientes; track a.id) {
                    <span
                      class="rounded-md border px-1.5 py-0.5 text-2xs font-semibold"
                      [class]="d.ambientes.includes(a.id) ? 'border-ok-line bg-ok-soft text-ok-fg' : 'border-line bg-surface-2 text-fg-dim line-through'"
                      [attr.title]="a.rotulo + ': ' + (d.ambientes.includes(a.id) ? 'não bloqueia' : 'continua bloqueando')"
                    >{{ a.rotulo }}</span>
                  }
                </dd>
                <dt class="text-fg-muted">Validade</dt>
                <dd class="text-fg">{{ validade() }}</dd>
                <dt class="text-fg-muted">Pedida por</dt>
                <dd class="min-w-0 text-fg break-words [overflow-wrap:anywhere]">{{ d.pedidaPorNome }} · {{ quando(d.pedidaEm) }}</dd>
                @if (d.decididaPorNome) {
                  <dt class="text-fg-muted">{{ quemDecidiu() }}</dt>
                  <dd class="flex min-w-0 flex-wrap items-center gap-1.5 text-fg break-words [overflow-wrap:anywhere]">
                    {{ d.decididaPorNome }}@if (d.decididaEm) { · {{ quando(d.decididaEm) }} }
                    @if (d.autoaprovacao) {
                      <span class="rounded-full border border-run-line bg-run-soft px-2 py-0.5 text-2xs font-semibold text-run-fg">autoaprovação</span>
                    }
                  </dd>
                }
              </dl>

              <h3 class="mt-6 mb-2 text-2xs font-semibold text-fg-muted">Motivo</h3>
              <p data-testid="motivo" class="border-l-2 border-line-strong py-0.5 pl-3.5 text-sm leading-relaxed whitespace-pre-wrap text-fg-2 break-words [overflow-wrap:anywhere]">{{ d.motivo }}</p>

              @if (d.motivoDaDecisao) {
                <div class="mt-4 flex gap-2.5 rounded-lg border border-run-line bg-run-soft px-3.5 py-2.5 text-sm text-fg-2">
                  <ng-icon name="lucideTriangleAlert" size="16" class="mt-0.5 shrink-0 text-run-fg" aria-hidden="true" />
                  <div class="min-w-0">
                    <span class="block font-semibold text-fg">{{ rotuloDoMotivoDaDecisao() }}</span>
                    <p class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{{ d.motivoDaDecisao }}</p>
                  </div>
                </div>
              }

              <h3 class="mt-6 mb-2 flex items-center gap-1.5 text-2xs font-semibold text-fg-muted">
                <ng-icon name="lucideServer" size="14" aria-hidden="true" />Onde o achado aparece
              </h3>
              @if (d.ondeAparece?.length) {
                <ul class="flex flex-col gap-1.5">
                  @for (o of d.ondeAparece; track $index) {
                    <li>
                      <a
                        data-testid="onde"
                        class="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-fg-2 hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg"
                        [routerLink]="linkEtapa(o)"
                      >
                        <span class="min-w-0">Etapa <span class="font-semibold text-fg">{{ etapa(o.etapa) }}</span> · {{ quando(o.recebidaEm ?? '') }}</span>
                        <ng-icon name="lucideChevronRight" size="16" class="shrink-0 text-fg-dim" aria-hidden="true" />
                      </a>
                    </li>
                  }
                </ul>
              } @else {
                <p class="text-sm text-fg-muted">Nenhuma ocorrência recente deste achado.</p>
              }

              <a
                data-testid="ver-auditoria"
                class="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg"
                [routerLink]="auditoria().rota"
                [queryParams]="auditoria().query"
              ><ng-icon name="lucideHistory" size="14" aria-hidden="true" />Histórico desta exceção: ver na auditoria</a>

              @if (modo(); as m) {
                <label class="mt-6 flex flex-col gap-1.5 text-sm">
                  <span class="font-semibold text-fg">{{ textos[m].rotulo }}</span>
                  <textarea
                    data-testid="motivo-campo"
                    rows="3"
                    class="w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
                    [placeholder]="textos[m].dica"
                    [value]="texto()"
                    (input)="texto.set($any($event.target).value)"
                  ></textarea>
                </label>
              }

              @if (falhouAcao()) {
                <p role="alert" class="mt-4 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
                  Não foi possível concluir a ação. A exceção pode ter mudado de estado; confira abaixo e tente de novo.
                </p>
              }

              <div class="mt-8 flex flex-wrap justify-end gap-2">
                @if (modo(); as m) {
                  <button hlmBtn type="button" variant="outline" data-testid="motivo-voltar" (click)="voltar()">Voltar</button>
                  <button
                    hlmBtn
                    type="button"
                    data-testid="motivo-confirmar"
                    [variant]="textos[m].perigo ? 'destructive' : 'default'"
                    [disabled]="!motivoValido() || executando()"
                    [attr.title]="motivoValido() ? null : 'Escreva o motivo (mín. ' + minimo + ' caracteres)'"
                    (click)="confirmar(m)"
                  >{{ textos[m].confirmar }}</button>
                } @else {
                  @if (acoes().cancelar) {
                    <button hlmBtn type="button" variant="outline" data-testid="acao-cancelar" class="mr-auto" [disabled]="executando()" (click)="cancelar.emit()">
                      <ng-icon name="lucideX" size="16" aria-hidden="true" />Cancelar pedido
                    </button>
                  }
                  @if (acoes().revogar) {
                    <button hlmBtn type="button" variant="outline" data-testid="acao-revogar" class="mr-auto" [disabled]="executando()" (click)="modo.set('revogar')">
                      <ng-icon name="lucideX" size="16" aria-hidden="true" />Revogar
                    </button>
                  }
                  <button hlmBtn type="button" variant="outline" data-testid="fechar" (click)="fechar.emit()">Fechar</button>
                  @if (acoes().reprovar) {
                    <button hlmBtn type="button" variant="outline" data-testid="acao-reprovar" [disabled]="executando()" (click)="modo.set('reprovar')">
                      <ng-icon name="lucideX" size="16" aria-hidden="true" />Reprovar
                    </button>
                  }
                  @if (acoes().aprovar) {
                    <button hlmBtn type="button" data-testid="acao-aprovar" [disabled]="executando()" (click)="aprovarClicado()">
                      <ng-icon name="lucideCheck" size="16" aria-hidden="true" />Aprovar
                    </button>
                  }
                  @if (acoes().renovar) {
                    <button hlmBtn type="button" data-testid="acao-renovar" [disabled]="executando()" (click)="renovar.emit()">
                      <ng-icon name="lucideRefreshCw" size="16" aria-hidden="true" />Renovar
                    </button>
                  }
                }
              </div>
            }
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ExcecaoGavetaComponent {
  readonly aberta = input.required<boolean>();
  readonly detalhe = input<ExcecaoDetalhe | null>(null);
  readonly carregando = input(false);
  /** 404: inexistente ou fora do escopo (a API não distingue). */
  readonly naoEncontrado = input(false);
  readonly falhou = input(false);
  /** Só o que o papel pode no estado atual; calculado pelo serviço de domínio. */
  readonly acoes = input.required<AcoesDaExcecao>();
  readonly executando = input(false);
  readonly falhouAcao = input(false);
  readonly hoje = input<Date>(new Date());

  readonly fechar = output<void>();
  readonly tentarDeNovo = output<void>();
  /** Motivo só existe na autoaprovação. */
  readonly aprovar = output<string | undefined>();
  readonly reprovar = output<string>();
  readonly revogar = output<string>();
  readonly cancelar = output<void>();
  readonly renovar = output<void>();

  protected readonly modo = signal<ModoDeMotivo | null>(null);
  protected readonly texto = signal('');
  protected readonly textos = MOTIVOS;
  protected readonly minimo = MOTIVO_MINIMO_DA_DECISAO;
  protected readonly ambientes = AMBIENTES;
  protected readonly rotuloSev = rotuloDaSeveridade;
  protected readonly classeSev = classeDaSeveridade;
  protected readonly quando = dataEHoraDe;
  protected readonly linkEtapa = linkDaEtapa;

  protected readonly estado = computed(() => estadoDaExcecao(this.detalhe()!, this.hoje()));
  protected readonly validade = computed(() => textoDaValidade(this.detalhe()!, this.hoje()).texto);
  protected readonly tipo = computed(() => rotuloDoTipo(this.detalhe()?.tipo ?? ''));
  protected readonly auditoria = computed(() => linkDaAuditoria(this.detalhe()!));
  protected readonly quemDecidiu = computed(() => QUEM_DECIDIU[this.detalhe()?.estado ?? ''] ?? 'Decidida por');
  protected readonly rotuloDoMotivoDaDecisao = computed(() => {
    const d = this.detalhe();
    return d?.autoaprovacao ? 'Motivo da autoaprovação' : (MOTIVO_DA_DECISAO[d?.estado ?? ''] ?? 'Motivo da decisão');
  });
  protected readonly motivoValido = computed(() => this.texto().trim().length >= MOTIVO_MINIMO_DA_DECISAO);

  constructor() {
    // Outra Exceção, ou a mesma já atualizada: volta ao estado de botões.
    effect(() => {
      this.detalhe();
      this.modo.set(null);
      this.texto.set('');
    });
  }

  protected etapa(etapa: string | undefined): string {
    return nomeDaEtapa(etapa ?? '');
  }

  protected aprovarClicado(): void {
    if (this.acoes().autoaprovacao) this.modo.set('aprovar');
    else this.aprovar.emit(undefined);
  }

  protected voltar(): void {
    this.modo.set(null);
    this.texto.set('');
  }

  protected confirmar(modo: ModoDeMotivo): void {
    if (!this.motivoValido()) return;
    const motivo = this.texto().trim();
    if (modo === 'aprovar') this.aprovar.emit(motivo);
    else if (modo === 'reprovar') this.reprovar.emit(motivo);
    else this.revogar.emit(motivo);
  }

  /** Esc e clique no véu fecham pelo diálogo; o estado volta para o pai (URL). */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.fechar.emit();
  }
}
