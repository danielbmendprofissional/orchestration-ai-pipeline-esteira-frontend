import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideChevronRight, lucideClock, lucideCode, lucideServer, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { rotuloDaSeveridade } from '../../entregas/analises.apresentacao';
import { nomeDaEtapa } from '../../entregas/entregas.apresentacao';
import { dataEHoraDe } from '../../auditoria/auditoria.apresentacao';
import {
  AMBIENTES, CLASSE_DO_TOM, classeDaPilula, iniciais, MOTIVO_MINIMO_DA_DECISAO, dataBr, estadoDaExcecao, linkDaAuditoria, linkDaEtapa, rotuloDoTipo, textoDaValidade, type AcoesDaExcecao,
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
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/excecoes.css',
  imports: [NgIcon, RouterLink, HlmSheetImports, ExcecaoEstadoComponent],
  providers: [provideIcons({ lucideCheck, lucideChevronRight, lucideClock, lucideCode, lucideServer, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="gap-0 border-line bg-surface-1 p-0 shadow-drawer data-[side=right]:w-[min(540px,100%)] data-[side=right]:sm:max-w-none">
        <div data-testid="gaveta" class="gaveta exc-gav">
          <div class="dh">
            <div>
              @if (detalhe(); as d) {
                <est-excecao-estado [estado]="estado()" />
                <h2 hlmSheetTitle data-testid="titulo" class="break-words">{{ d.achadoTitulo }}</h2>
              } @else {
                <h2 hlmSheetTitle>Exceção</h2>
              }
              <p hlmSheetDescription class="sr-only">Achado, prazo, quem pediu e decidiu, motivo e onde o achado aparece.</p>
            </div>
            <button type="button" class="x" data-testid="gaveta-fechar" aria-label="Fechar" (click)="fechar.emit()">
              <ng-icon class="i" name="lucideX" size="16" aria-hidden="true" />
            </button>
          </div>

          @if (carregando()) {
            <p role="status" class="txt">Carregando a exceção…</p>
          } @else if (naoEncontrado()) {
            <p data-testid="nao-encontrada" role="alert" class="faixa cinza">Exceção não encontrada ou sem acesso.</p>
          } @else if (falhou()) {
            <div role="alert" class="faixa bad">
              <span>Não foi possível carregar esta exceção.</span>
              <button type="button" class="btn g sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
            </div>
          } @else if (detalhe(); as d) {
            <dl class="kv">
              <dt>Achado</dt>
              <dd><span [class]="pilula(d.achadoSeveridade)">{{ rotuloSev(d.achadoSeveridade) }}</span><span>{{ d.achadoFonte }}
                @if (d.achadoRegraId) { · <span class="mono">{{ d.achadoRegraId }}</span> }</span>
              </dd>
              <dt>Aplicação</dt>
              <dd>{{ d.aplicacaoNome }}</dd>
              <dt>Tipo</dt>
              <dd>{{ tipo() }}</dd>
              <dt>Vale em</dt>
              <dd><span>
                <span class="ech off" title="Review: a política só avisa">Review</span>
                @for (a of ambientes; track a.id) {
                  <span class="ech" [class.off]="!d.ambientes.includes(a.id)" [attr.title]="a.rotulo + ': ' + (d.ambientes.includes(a.id) ? 'não bloqueia' : 'continua bloqueando')">{{ a.rotulo }}</span>
                }
              </span></dd>
              <dt>Validade</dt>
              <dd><span [class]="'val ' + validade().classe">{{ validade().texto }}</span></dd>
              <dt>Pedida por</dt>
              <dd><span class="av sm" aria-hidden="true">{{ iniciais(d.pedidaPorNome) }}</span>{{ d.pedidaPorNome }} · {{ dia(d.pedidaEm) }}</dd>
              @if (d.decididaPorNome) {
                <dt>{{ quemDecidiu() }}</dt>
                <dd><span class="av sm" aria-hidden="true">{{ iniciais(d.decididaPorNome) }}</span>{{ d.decididaPorNome }}@if (d.decididaEm) { · {{ dia(d.decididaEm) }} }
                  @if (d.autoaprovacao) { <span class="pill run">autoaprovação</span> }
                </dd>
              }
            </dl>

            <h3 class="sub"><ng-icon class="i" name="lucideCode" size="16" aria-hidden="true" />Onde está no código</h3>
            @if (d.locais?.length) {
              <ul class="locais" data-testid="locais">
                @for (l of d.locais; track $index) {
                  <li data-testid="local">
                    <span class="mono">{{ l.arquivo }}{{ l.linha ? ':' + l.linha : '' }}</span>
                    <span class="sub2">{{ l.projeto }}@if (l.descricao) { · {{ l.descricao }} }</span>
                    @if (l.trecho) { <pre class="trecho" tabindex="0" aria-label="Trecho do código">{{ l.trecho }}</pre> }
                  </li>
                }
              </ul>
            } @else {
              <p class="txt">A análise não informou o arquivo deste achado.</p>
            }

            <h3 class="sub">Motivo</h3>
            <p data-testid="motivo" class="motivo-box break-words">{{ d.motivo }}</p>

            @if (d.motivoDaDecisao) {
              <div class="auto">
                <ng-icon class="i" [name]="d.autoaprovacao ? 'lucideTriangleAlert' : 'lucideX'" size="16" aria-hidden="true" />
                <div><strong>{{ rotuloDoMotivoDaDecisao() }}</strong><br />{{ d.motivoDaDecisao }}</div>
              </div>
            }

            <h3 class="sub"><ng-icon class="i" name="lucideServer" size="16" aria-hidden="true" />Onde o achado aparece</h3>
            @if (d.ondeAparece?.length) {
              <ul class="ondes">
                @for (o of d.ondeAparece; track $index) {
                  <li>
                    <a data-testid="onde" class="onde" [routerLink]="linkEtapa(o)">
                      <span style="flex:1;min-width:0">Entrega<span class="sub2">{{ quando(o.recebidaEm ?? '') }}</span></span>
                      <span class="pill">{{ etapa(o.etapa) }}</span>
                      <ng-icon class="i" name="lucideChevronRight" size="16" aria-hidden="true" />
                    </a>
                  </li>
                }
              </ul>
            } @else {
              <p class="txt">Nenhuma ocorrência recente deste achado.</p>
            }

            <a data-testid="ver-auditoria" class="link-aud" [routerLink]="auditoria().rota" [queryParams]="auditoria().query">
              <ng-icon class="i" name="lucideClock" size="16" aria-hidden="true" />Histórico desta exceção: ver na auditoria
              <ng-icon class="i" name="lucideChevronRight" size="16" aria-hidden="true" />
            </a>

            <div class="decisao">
              @if (modo(); as m) {
                <label class="fld">
                  <span>{{ textos[m].rotulo }}</span>
                  <textarea data-testid="motivo-campo" class="inp" [placeholder]="textos[m].dica" [value]="texto()" (input)="texto.set($any($event.target).value)"></textarea>
                </label>
              }
              @if (falhouAcao()) {
                <p role="alert" class="faixa bad">Não foi possível concluir a ação. A exceção pode ter mudado de estado; confira abaixo e tente de novo.</p>
              }
            </div>

            <div class="acoes dir">
              @if (modo(); as m) {
                <button type="button" class="btn g" data-testid="motivo-voltar" (click)="voltar()">Voltar</button>
                <button
                  type="button"
                  data-testid="motivo-confirmar"
                  [class]="textos[m].perigo ? 'btn d' : 'btn p'"
                  [disabled]="!motivoValido() || executando()"
                  [attr.title]="motivoValido() ? null : 'Escreva o motivo (mín. ' + minimo + ' caracteres)'"
                  (click)="confirmar(m)"
                >{{ textos[m].confirmar }}</button>
              } @else {
                @if (acoes().cancelar) {
                  <button type="button" class="btn d esq" data-testid="acao-cancelar" [disabled]="executando()" (click)="cancelar.emit()">
                    <ng-icon class="i" name="lucideX" size="16" aria-hidden="true" />Cancelar pedido
                  </button>
                }
                @if (acoes().revogar) {
                  <button type="button" class="btn d esq" data-testid="acao-revogar" [disabled]="executando()" (click)="modo.set('revogar')">
                    <ng-icon class="i" name="lucideX" size="16" aria-hidden="true" />Revogar
                  </button>
                }
                @if (!acoes().reprovar && !acoes().aprovar) {
                  <button type="button" class="btn g" data-testid="fechar" (click)="fechar.emit()">Fechar</button>
                }
                @if (acoes().reprovar) {
                  <button type="button" class="btn g" data-testid="acao-reprovar" [disabled]="executando()" (click)="modo.set('reprovar')">
                    <ng-icon class="i" name="lucideX" size="16" aria-hidden="true" />Reprovar
                  </button>
                }
                @if (acoes().aprovar) {
                  <button type="button" class="btn p" data-testid="acao-aprovar" [disabled]="executando()" (click)="aprovarClicado()">
                    <ng-icon class="i" name="lucideCheck" size="16" aria-hidden="true" />Aprovar{{ acoes().autoaprovacao ? ' (autoaprovação)' : '' }}
                  </button>
                }
                @if (acoes().renovar) {
                  <button type="button" class="btn p" data-testid="acao-renovar" title="Pedido novo, aprovado de novo" [disabled]="executando()" (click)="renovar.emit()">
                    <ng-icon class="i" name="lucideClock" size="16" aria-hidden="true" />Renovar
                  </button>
                }
              }
            </div>
          }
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
  protected readonly pilula = classeDaPilula;
  protected readonly iniciais = iniciais;
  protected readonly quando = dataEHoraDe;
  protected readonly dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR');
  protected readonly linkEtapa = linkDaEtapa;

  protected readonly estado = computed(() => estadoDaExcecao(this.detalhe()!, this.hoje()));
  /** Encerrada mostra até quando valia (a lista mostra "—"). */
  protected readonly validade = computed(() => {
    const d = this.detalhe()!;
    const { texto, tom } = textoDaValidade(d, this.hoje());
    if (texto === '—') return { texto: `até ${dataBr(d.validaAte)}`, classe: 'mu' };
    return { texto, classe: tom === 'neutro' ? (d.estado === 'ativa' ? '' : 'mu') : CLASSE_DO_TOM[tom] };
  });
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
