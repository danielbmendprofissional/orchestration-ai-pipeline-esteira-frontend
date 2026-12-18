import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowRight, lucideCircleCheck, lucideLayers, lucideLock, lucideMinus, lucideRocket } from '@ng-icons/lucide';
import { MOTIVO_DA_FATIA_EM_DOIS_FLUXOS, MOTIVO_DO_LIBERAR_DESATIVADO, fatiasDaLiberacao, podeLiberar } from '../liberacao-secao.apresentacao';
import type { Entrega } from '../entregas.tipos';
import type { VisaoDasNotas } from '../notas.tipos';
import { NotasDeEntregaComponent } from './notas-de-entrega.component';

/** Notas de um Fluxo, para a seção (o estado vem de quem monta: a seção não injeta serviço). */
export interface NotasDaSecao {
  fluxoId: string;
  visao: VisaoDasNotas;
}

const BOTAO = 'inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-1 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';
const BOTAO_PRIMARIO = 'inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-2xs font-semibold text-brand-ink shadow-edge hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Seção Liberação da Entrega (E7c), só apresentação: Notas em leitura, Fatias com caixa, ordem API → front e a ação de liberar.
 * A tela só se apoia em `liberacao.estado`, `semFlag`, no estado dos Fluxos e em `permissoes`; a trava de dependência e a ordem
 * real são da API. Texto de pessoa e de pipeline entra só por interpolação (escape).
 */
@Component({
  selector: 'est-liberacao-secao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, NotasDeEntregaComponent],
  providers: [provideIcons({ lucideArrowRight, lucideCircleCheck, lucideLayers, lucideLock, lucideMinus, lucideRocket })],
  template: `
    <section class="mt-6 rounded-lg border border-line bg-surface-1 p-4 shadow-edge" aria-labelledby="titulo-liberacao" data-testid="liberacao-secao">
      <h3 id="titulo-liberacao" class="flex items-center gap-2 text-sm font-semibold text-fg">
        <ng-icon name="lucideRocket" size="16" aria-hidden="true" />Liberação
        @if (concluida()) {
          <span data-testid="liberacao-concluida" class="inline-flex items-center gap-1.5 rounded-full border border-ok-line bg-ok-soft px-2.5 py-0.5 text-2xs font-semibold text-ok-fg">
            <ng-icon name="lucideCircleCheck" size="14" aria-hidden="true" />Concluída
          </span>
        }
      </h3>

      @for (n of notasVisiveis(); track n.fluxoId) {
        <div data-testid="liberacao-notas">
          <p class="mt-4 text-2xs font-semibold uppercase tracking-wide text-fg-muted">{{ n.projeto }}</p>
          <est-notas-de-entrega [visao]="n.visao" [somenteLeitura]="true" />
        </div>
      }

      <h4 class="mt-5 flex items-center gap-2 text-2xs font-semibold uppercase tracking-wide text-fg-muted">
        <ng-icon name="lucideLayers" size="14" aria-hidden="true" />Fatias desta Entrega
      </h4>
      <ul class="mt-2 flex flex-col gap-2" aria-live="polite">
        @for (f of fatias(); track f.codigo) {
          <li data-testid="fatia-liberacao" class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line bg-surface-2 px-3 py-2">
            <label class="flex min-w-0 items-center gap-2.5 text-sm text-fg">
              <input
                type="checkbox"
                class="size-4 accent-[var(--brand)] disabled:cursor-not-allowed"
                [attr.aria-label]="'Liberar ' + f.codigo"
                [attr.title]="f.situacao === 'espera-fluxos' ? motivoDoisFluxos : null"
                [attr.aria-describedby]="f.situacao === 'espera-fluxos' ? 'espera-' + f.codigo : null"
                [checked]="selecao().includes(f.codigo)"
                [disabled]="f.situacao !== 'marcavel'"
                (change)="alternar.emit(f.codigo)"
              />
              <span class="font-mono text-2xs text-fg-muted [overflow-wrap:anywhere]">{{ f.codigo }}</span>
            </label>
            <span class="flex flex-wrap gap-1.5">
              @for (p of f.projetos; track p) {
                <span class="rounded-sm border border-line-strong px-1.5 text-2xs text-fg-2 [overflow-wrap:anywhere]">{{ p }}</span>
              }
            </span>
            @if (f.situacao === 'sem-flag') {
              <span data-testid="fatia-sem-flag" class="inline-flex items-center gap-1.5 text-2xs text-fg-muted"><ng-icon name="lucideMinus" size="14" aria-hidden="true" />liberada sem flag</span>
            } @else if (f.situacao === 'espera-fluxos') {
              <span [id]="'espera-' + f.codigo" data-testid="fatia-espera" class="inline-flex items-center gap-1.5 text-2xs text-run-fg"><ng-icon name="lucideLock" size="14" aria-hidden="true" />espera os dois Fluxos em produção</span>
            }
          </li>
        }
      </ul>

      <h4 class="mt-5 flex items-center gap-2 text-2xs font-semibold uppercase tracking-wide text-fg-muted">
        <ng-icon name="lucideArrowRight" size="14" aria-hidden="true" />Ordem da Liberação
      </h4>
      <p data-testid="ordem-liberacao" class="mt-2 flex flex-wrap items-center gap-2 text-sm text-fg-2">
        <span class="rounded-sm border border-line-strong px-1.5 text-2xs font-semibold">1 · API</span>
        <ng-icon name="lucideArrowRight" size="14" aria-hidden="true" />
        <span class="rounded-sm border border-line-strong px-1.5 text-2xs font-semibold">2 · Front</span>
      </p>
      <p class="mt-2 text-sm text-fg-2">A Esteira liga a API e depois o front na mesma ação, e recusa ligar o flag de uma Fatia enquanto a Fatia de que ela depende não estiver liberada. Smoke e ZAP passivo rodam uma vez, depois, para o conjunto.</p>
      <p data-testid="texto-nao-marcadas" class="mt-2 text-sm text-fg-2">As Fatias que você não marcar ficam <strong>Aguardando liberação</strong>, em produção com o flag desligado.</p>

      @if (aguardando()) {
        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" data-testid="selecionar-todas" [class]="botao" [disabled]="!temMarcaveis()" (click)="selecionarTodas.emit()">
            <ng-icon name="lucideLayers" size="14" aria-hidden="true" />Selecionar todas
          </button>
          <button
            type="button"
            data-testid="liberar-selecionadas"
            [class]="botaoPrimario"
            [disabled]="!pode()"
            [attr.title]="pode() ? null : motivoDesativado"
            [attr.aria-describedby]="pode() ? null : 'motivo-liberar'"
            (click)="liberar.emit()"
          >
            <ng-icon name="lucideRocket" size="14" aria-hidden="true" />{{ selecao().length ? 'Liberar selecionadas' : 'Concluir sem liberar nada' }}
          </button>
          @if (!pode()) {
            <span id="motivo-liberar" class="sr-only">{{ motivoDesativado }}</span>
          }
        </div>
      }
    </section>
  `,
})
export class LiberacaoSecaoComponent {
  readonly entrega = input.required<Entrega>();
  /** Notas por Fluxo (só leitura aqui). */
  readonly notas = input<NotasDaSecao[]>([]);
  /** Códigos marcados (o estado vive no serviço da tela). */
  readonly selecao = input<string[]>([]);

  readonly alternar = output<string>();
  readonly selecionarTodas = output<void>();
  /** Pede a gaveta de confirmação (lista cheia ou vazia, conforme a seleção). */
  readonly liberar = output<void>();

  protected readonly botao = BOTAO;
  protected readonly botaoPrimario = BOTAO_PRIMARIO;
  protected readonly motivoDesativado = MOTIVO_DO_LIBERAR_DESATIVADO;
  protected readonly motivoDoisFluxos = MOTIVO_DA_FATIA_EM_DOIS_FLUXOS;

  protected readonly fatias = computed(() => fatiasDaLiberacao(this.entrega()));
  protected readonly temMarcaveis = computed(() => this.fatias().some((f) => f.situacao === 'marcavel'));
  protected readonly pode = computed(() => podeLiberar(this.entrega()));
  protected readonly aguardando = computed(() => this.entrega().estado === 'publicada-aguardando-liberacao');
  protected readonly concluida = computed(() => this.entrega().estado === 'concluida');
  protected readonly notasVisiveis = computed(() => {
    const fluxos = this.entrega().fluxos.filter((f) => f.estado !== 'superado');
    return this.notas()
      .map((n) => ({ ...n, projeto: fluxos.find((f) => f.id === n.fluxoId)?.projeto.nome }))
      .filter((n): n is NotasDaSecao & { projeto: string } => !!n.projeto);
  });
}
