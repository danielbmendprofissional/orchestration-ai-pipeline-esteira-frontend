import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideShield } from '@ng-icons/lucide';
import { rotuloDaSeveridade } from '../../entregas/analises.apresentacao';
import { dataEHoraDe } from '../../auditoria/auditoria.apresentacao';
import { AMBIENTES, CLASSE_DO_TOM, classeDaPilula, estadoDaExcecao, iniciais, rotuloDoTipo, textoDaValidade } from '../excecoes.apresentacao';
import type { Excecao } from '../excecoes.tipos';
import { OrdenarColuna, sentidoDe, type Ordem } from '../../../shared/ui/ordenar/ordenar';
import { ExcecaoEstadoComponent } from './excecao-estado.component';

const VAZIO: Record<string, string> = {
  pendentes: 'Nenhuma exceção aguardando aprovação',
  ativas: 'Nenhuma exceção ativa',
  vencendo: 'Nenhuma exceção vencendo',
  vencidas: 'Nenhuma exceção vencida',
  encerradas: 'Nenhuma exceção encerrada',
  todas: 'Nenhuma exceção por aqui',
};

/**
 * Lista das Exceções: uma linha por Exceção no largo, cartão de duas linhas no estreito. Só `input()`/`output()`.
 * Todo texto (Achado, regra, nomes) vem de pessoa ou terceiro e entra por interpolação, com quebra de cadeia longa.
 */
@Component({
  selector: 'est-excecoes-lista',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, ExcecaoEstadoComponent, OrdenarColuna],
  providers: [provideIcons({ lucideChevronRight, lucideShield })],
  template: `
    <div class="lista" [class.aberta]="selecionavel()">
      @if (carregando() && !itens().length) {
        <p role="status" class="empty" style="margin:18px;border:0">Carregando as exceções…</p>
      } @else if (falhou()) {
        <div role="alert" class="empty" style="margin:18px;border:0">
          <span>Não foi possível carregar as exceções.</span>
          <button type="button" class="btn g sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
        </div>
      } @else if (vazio()) {
        <div data-testid="vazio" class="empty" style="margin:18px;border:0">
          <ng-icon class="i lg" name="lucideShield" size="20" aria-hidden="true" />
          <b style="color:var(--tx)">{{ comFiltro() ? 'Nenhuma exceção com esses filtros' : textoVazio() }}</b>
          <span>Exceções nascem de um achado, na tela da Entrega.</span>
        </div>
      } @else {
        <div class="topo-da-lista">
        @if (selecionavel()) {
          <input type="checkbox" data-testid="marcar-todas" aria-label="Selecionar todas desta página" [checked]="todasMarcadas()" [disabled]="!marcaveis().length" (change)="marcarTodas($any($event.target).checked)" />
        }
        <div class="cab">
          <span></span><span><est-ordenar rotulo="Achado" [sentido]="sentido(ordem(), 'achadoTitulo')" (alternar)="ordenar.emit('achadoTitulo')">Achado</est-ordenar></span><span><est-ordenar rotulo="Aplicação" [sentido]="sentido(ordem(), 'aplicacaoNome')" (alternar)="ordenar.emit('aplicacaoNome')">Aplicação</est-ordenar></span><span><est-ordenar rotulo="Severidade" [sentido]="sentido(ordem(), 'gravidade')" (alternar)="ordenar.emit('gravidade')">Severidade</est-ordenar></span><span>Vale em</span><span><est-ordenar rotulo="Validade" [sentido]="sentido(ordem(), 'validaAte')" (alternar)="ordenar.emit('validaAte')">Validade</est-ordenar></span><span><est-ordenar rotulo="Pediu" [sentido]="sentido(ordem(), 'pedidaPorNome')" (alternar)="ordenar.emit('pedidaPorNome')">Pediu</est-ordenar></span><span></span>
        </div>
        </div>
        <ul [attr.aria-busy]="carregando()">
          @for (e of itens(); track e.id) {
            <li>
              @if (selecionavel()) {
                <input type="checkbox" data-testid="marcar" [attr.aria-label]="'Selecionar ' + e.achadoTitulo" [checked]="selecionadas().has(e.id)" [disabled]="!!bloqueio()(e)" [attr.title]="bloqueio()(e) || null" (change)="marcar.emit({ item: e, marcada: $any($event.target).checked })" />
              }
              <button
                type="button"
                data-testid="excecao"
                class="exc-l"
                [class.encerrada]="encerrada(e)"
                [class.novo]="e.id === destaque()"
                [attr.title]="dica(e)"
                (click)="abrir.emit(e.id)"
              >
                <est-excecao-estado [estado]="estado(e)" [compacto]="true" />
                <span>
                  <span data-testid="titulo" class="tit" [attr.title]="e.achadoTitulo">{{ e.achadoTitulo }}</span>
                  <span class="sub2">{{ e.achadoFonte }}@if (e.achadoRegraId) { · <span class="mono">{{ e.achadoRegraId }}</span> }</span>
                </span>
                <span><span class="sr-only">Aplicação: </span>{{ e.aplicacaoNome }}</span>
                <span [class]="pilula(e.achadoSeveridade)"><span class="sr-only">Severidade: </span>{{ rotuloSev(e.achadoSeveridade) }}</span>
                <span><span class="sr-only">Vale em: </span>
                  <span class="ech off" title="Review: a política só avisa">Review</span>
                  @for (a of ambientes; track a.id) {
                    <span data-testid="ambiente" class="ech" [class.off]="!cobre(e, a.id)" [attr.title]="a.rotulo + ': ' + (cobre(e, a.id) ? 'não bloqueia' : 'continua bloqueando')">{{ a.rotulo }}</span>
                  }
                </span>
                <span [class]="'val ' + classeDaValidade(e)"><span class="sr-only">Validade: </span>{{ validade(e).texto }}</span>
                <span class="av sm" [attr.title]="'Pedida por ' + e.pedidaPorNome + ' em ' + quando(e.pedidaEm)">
                  <span aria-hidden="true">{{ iniciais(e.pedidaPorNome) }}</span><span class="sr-only">Pedida por {{ e.pedidaPorNome }}</span>
                </span>
                <ng-icon class="i" name="lucideChevronRight" size="16" aria-hidden="true" />
              </button>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class ExcecoesListaComponent {
  readonly itens = input.required<Excecao[]>();
  readonly grupo = input<string>('pendentes');
  readonly carregando = input(false);
  readonly falhou = input(false);
  readonly vazio = input(false);
  /** Aplicação ou busca no filtro: o vazio fala "com esses filtros". */
  readonly comFiltro = input(false);
  /** "Hoje" da tela (os prazos são de calendário); injetável para teste. */
  readonly hoje = input<Date>(new Date());
  /** Exceção que acabou de mudar (linha realçada). */
  readonly destaque = input<string | null>(null);
  /** Lista destravada: caixa antes de cada linha. */
  readonly selecionavel = input(false);
  readonly selecionadas = input<ReadonlySet<string>>(new Set());
  readonly bloqueio = input<(e: Excecao) => string>(() => '');
  readonly marcar = output<{ item: Excecao; marcada: boolean }>();
  readonly abrir = output<string>();
  readonly tentarDeNovo = output<void>();
  readonly ordem = input<Ordem | null>(null);
  readonly ordenar = output<string>();
  protected readonly sentido = sentidoDe;

  protected readonly marcaveis = computed(() => this.itens().filter((e) => !this.bloqueio()(e)));
  protected readonly todasMarcadas = computed(() => this.marcaveis().length > 0 && this.marcaveis().every((e) => this.selecionadas().has(e.id)));

  protected marcarTodas(marcada: boolean): void {
    for (const item of this.marcaveis()) this.marcar.emit({ item, marcada });
  }

  protected readonly ambientes = AMBIENTES;
  protected readonly rotuloSev = rotuloDaSeveridade;
  protected readonly pilula = classeDaPilula;
  protected readonly iniciais = iniciais;
  protected readonly quando = dataEHoraDe;

  protected encerrada(e: Excecao): boolean {
    return e.estado !== 'pendente' && e.estado !== 'ativa';
  }

  protected dica(e: Excecao): string {
    return `${this.estado(e).texto} · ${rotuloDoTipo(e.tipo)}\n${e.motivo}`;
  }

  protected classeDaValidade(e: Excecao): string {
    const tom = this.validade(e).tom;
    if (tom === 'neutro') return e.estado === 'ativa' ? '' : 'mu';
    return CLASSE_DO_TOM[tom];
  }

  protected textoVazio(): string {
    return VAZIO[this.grupo()] ?? VAZIO['todas'];
  }

  protected estado(e: Excecao) {
    return estadoDaExcecao(e, this.hoje());
  }

  protected validade(e: Excecao) {
    return textoDaValidade(e, this.hoje());
  }

  protected cobre(e: Excecao, ambiente: string): boolean {
    return e.ambientes.includes(ambiente);
  }
}
