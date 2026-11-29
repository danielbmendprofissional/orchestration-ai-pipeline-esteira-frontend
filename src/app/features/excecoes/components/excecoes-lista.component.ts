import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideShield } from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { classeDaSeveridade, rotuloDaSeveridade } from '../../entregas/analises.apresentacao';
import { AMBIENTES, estadoDaExcecao, textoDaValidade } from '../excecoes.apresentacao';
import type { Excecao } from '../excecoes.tipos';
import { ExcecaoEstadoComponent } from './excecao-estado.component';

const VAZIO: Record<string, string> = {
  pendentes: 'Nenhuma exceção aguardando aprovação',
  ativas: 'Nenhuma exceção ativa',
  vencendo: 'Nenhuma exceção vencendo',
  vencidas: 'Nenhuma exceção vencida',
  encerradas: 'Nenhuma exceção encerrada',
  todas: 'Nenhuma exceção por aqui',
};

const COLUNAS = 'md:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_5rem_minmax(9rem,auto)_minmax(0,1.2fr)_minmax(0,1fr)_1rem]';

/**
 * Lista das Exceções: uma linha por Exceção no largo, cartão de duas linhas no estreito. Só `input()`/`output()`.
 * Todo texto (Achado, regra, nomes) vem de pessoa ou terceiro e entra por interpolação, com quebra de cadeia longa.
 */
@Component({
  selector: 'est-excecoes-lista',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmButtonImports, ExcecaoEstadoComponent],
  providers: [provideIcons({ lucideChevronRight, lucideShield })],
  template: `
    <div class="overflow-hidden rounded-xl border border-line bg-surface-1 shadow-edge">
      @if (carregando() && !itens().length) {
        <p role="status" class="px-5 py-8 text-center text-sm text-fg-muted">Carregando as exceções…</p>
      } @else if (falhou()) {
        <div role="alert" class="m-4 flex flex-wrap items-center gap-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">
          <span>Não foi possível carregar as exceções.</span>
          <button hlmBtn type="button" variant="outline" size="sm" data-testid="tentar-de-novo" (click)="tentarDeNovo.emit()">Tentar de novo</button>
        </div>
      } @else if (vazio()) {
        <div data-testid="vazio" class="flex flex-col items-center gap-2 px-5 py-12 text-center text-sm text-fg-muted">
          <ng-icon name="lucideShield" size="28" aria-hidden="true" />
          <p class="font-semibold text-fg">{{ comFiltro() ? 'Nenhuma exceção com esses filtros' : textoVazio() }}</p>
          <p>O achado que ainda bloqueia pode receber um pedido de exceção na tela da Entrega.</p>
        </div>
      } @else {
        <div aria-hidden="true" class="hidden gap-x-3 border-b border-line bg-surface-2 px-5 py-2 text-2xs font-semibold text-fg-muted md:grid" [class]="colunas">
          <span>Achado</span><span>Aplicação</span><span>Severidade</span><span>Vale em</span><span>Validade</span><span>Pediu</span><span></span>
        </div>
        <ul [attr.aria-busy]="carregando()">
          @for (e of itens(); track e.id) {
            <li class="border-b border-line last:border-b-0">
              <button
                type="button"
                data-testid="excecao"
                class="grid w-full grid-cols-1 items-center gap-x-3 gap-y-1.5 px-5 py-3 text-left text-sm hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-fg"
                [class]="colunas"
                (click)="abrir.emit(e.id)"
              >
                <span class="flex min-w-0 flex-col gap-1">
                  <span data-testid="titulo" class="font-semibold leading-snug text-fg break-words [overflow-wrap:anywhere]">{{ e.achadoTitulo }}</span>
                  <span class="text-xs text-fg-muted break-words [overflow-wrap:anywhere]">
                    {{ e.achadoFonte }}@if (e.achadoRegraId) { · <span class="font-mono">{{ e.achadoRegraId }}</span> }
                  </span>
                  <est-excecao-estado [estado]="estado(e)" />
                </span>
                <span class="min-w-0 text-fg-2 break-words [overflow-wrap:anywhere]"><span class="sr-only">Aplicação: </span>{{ e.aplicacaoNome }}</span>
                <span class="font-semibold" [class]="classeSev(e.achadoSeveridade)"><span class="sr-only">Severidade: </span>{{ rotuloSev(e.achadoSeveridade) }}</span>
                <span class="flex flex-wrap gap-1"><span class="sr-only">Vale em: </span>
                  @for (a of ambientes; track a.id) {
                    <span
                      data-testid="ambiente"
                      class="rounded-md border px-1.5 py-0.5 text-2xs font-semibold"
                      [class]="cobre(e, a.id) ? 'border-ok-line bg-ok-soft text-ok-fg' : 'border-line bg-surface-2 text-fg-dim line-through'"
                      [attr.title]="a.rotulo + ': ' + (cobre(e, a.id) ? 'não bloqueia' : 'continua bloqueando')"
                    >{{ a.rotulo }}</span>
                  }
                </span>
                <span class="text-xs" [class]="validade(e).tom === 'vermelho' ? 'font-semibold text-bad-fg' : validade(e).tom === 'ambar' ? 'font-semibold text-run-fg' : 'text-fg-muted'">
                  <span class="sr-only">Validade: </span>{{ validade(e).texto }}
                </span>
                <span class="min-w-0 text-xs text-fg-muted break-words [overflow-wrap:anywhere]"><span class="sr-only">Pedida por </span>{{ e.pedidaPorNome }}</span>
                <ng-icon name="lucideChevronRight" size="16" class="hidden text-fg-dim md:block" aria-hidden="true" />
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
  readonly abrir = output<string>();
  readonly tentarDeNovo = output<void>();

  protected readonly colunas = COLUNAS;
  protected readonly ambientes = AMBIENTES;
  protected readonly rotuloSev = rotuloDaSeveridade;
  protected readonly classeSev = classeDaSeveridade;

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
