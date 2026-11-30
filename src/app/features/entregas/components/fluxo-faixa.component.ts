import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucideSkipForward, lucideBan, lucideFastForward } from '@ng-icons/lucide';
import { CLASSES_DO_TOM, ETAPAS_DO_FLUXO, MOTIVO_DO_ATALHO_DESATIVADO, nomeDaEtapa, rotuloDaEtapa } from '../entregas.apresentacao';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';

/** Quem decidiu (reprovada) ou ordenou (pulada), e o motivo, na faixa: o texto vem de pessoa, entra só por interpolação. */
function detalheDaEtapa(e: EntregaEtapa | undefined): string | null {
  if (e?.estado === 'reprovada') return `por ${e.decididaPor ?? 'não informado'}${e.motivoDaDecisao ? ' — ' + e.motivoDaDecisao : ''}`;
  if (e?.estado === 'pulada' && e.pulada?.por) return `por ${e.pulada.por}${e.pulada.motivo ? ' — ' + e.pulada.motivo : ''}`;
  return null;
}

const PULAVEIS = ['nao-iniciado', 'executando', 'aguardando-aprovacao', 'bloqueada', 'falhou'];

/**
 * Faixa de um Fluxo: Projeto, tipo da mudança, SHA curto e as Etapas Abertura → QA → HML → PRD (estilo GitHub Actions).
 * Cada Etapa é um botão que só abre o painel dela; ícone + texto, nunca só cor. Em ≤ 760 px vira lista vertical.
 */
@Component({
  selector: 'est-fluxo-faixa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucideSkipForward, lucideBan, lucideFastForward })],
  template: `
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 class="text-lg font-semibold text-fg">{{ fluxo().projeto.nome }}</h2>
      <span class="rounded-sm border border-line-strong px-1.5 text-2xs text-fg-2">{{ fluxo().tipoMudanca }}</span>
      @if (fluxo().sha; as sha) {
        <span class="font-mono text-2xs text-fg-muted" title="SHA do Artefato">{{ sha.slice(0, 7) }}</span>
      }
      @if (mostraAtalho()) {
        <button
          type="button"
          data-testid="usar-atalho"
          class="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          [disabled]="!podeAtalho()"
          [attr.title]="podeAtalho() ? null : motivoDoAtalho"
          (click)="usarAtalho.emit()"
        >
          <ng-icon name="lucideFastForward" size="14" aria-hidden="true" />Usar o Atalho
        </button>
      }
    </div>
    <ol class="mt-3 flex flex-col gap-2 md:flex-row md:items-stretch" [attr.aria-label]="'Etapas de ' + fluxo().projeto.nome">
      @for (e of etapas(); track e.etapa; let ultimo = $last) {
        <li class="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:items-center">
          <button
            type="button"
            data-testid="etapa"
            class="flex min-w-0 flex-1 items-center gap-3 rounded-lg border px-3 py-2.5 text-left shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            [class]="e.classes"
            [attr.data-etapa]="e.etapa"
            [attr.aria-expanded]="aberta() === e.etapa"
            (click)="abrir.emit(e.etapa)"
          >
            <ng-icon [name]="e.rotulo.icone" size="20" aria-hidden="true" class="shrink-0" [class.motion-safe:animate-spin]="e.rotulo.gira" />
            <span class="flex min-w-0 flex-col">
              <span class="text-sm font-semibold text-fg">{{ e.nome }}</span>
              <span class="text-2xs">{{ e.rotulo.texto }}</span>
              @if (e.detalhe; as d) {
                <span data-testid="detalhe-da-etapa" class="text-2xs font-normal [overflow-wrap:anywhere]">{{ d }}</span>
              }
            </span>
          </button>
          @if (!ultimo) {
            <ng-icon name="lucideChevronRight" size="16" aria-hidden="true" class="hidden shrink-0 text-fg-dim md:block" />
          }
        </li>
      }
    </ol>
  `,
})
export class FluxoFaixaComponent {
  readonly fluxo = input.required<EntregaFluxo>();
  /** Etapa deste Fluxo com o painel aberto. */
  readonly aberta = input<string | null>(null);
  readonly abrir = output<string>();
  /** `Features:E3` ligada: sem ela o botão do Atalho não existe. */
  readonly atalhoHabilitado = input(false);
  readonly usarAtalho = output<void>();

  protected readonly motivoDoAtalho = MOTIVO_DO_ATALHO_DESATIVADO;
  protected readonly podeAtalho = computed(() => !!this.fluxo().permissoes?.podeUsarAtalho);
  /** O Atalho pula `qa` e `hml`: só faz sentido enquanto as duas ainda podem ser puladas (não decididas nem reprovadas). */
  protected readonly mostraAtalho = computed(() => {
    if (!this.atalhoHabilitado()) return false;
    return ['qa', 'hml'].every((n) => {
      const estado = this.fluxo().etapas.find((x) => x.etapa === n)?.estado;
      return !!estado && PULAVEIS.includes(estado);
    });
  });

  protected readonly etapas = computed(() =>
    ETAPAS_DO_FLUXO.map((nome) => {
      const dados = this.fluxo().etapas.find((x) => x.etapa === nome);
      const rotulo = rotuloDaEtapa(dados?.estado ?? 'nao-iniciado');
      return { etapa: nome, nome: nomeDaEtapa(nome), rotulo, classes: CLASSES_DO_TOM[rotulo.tom], detalhe: detalheDaEtapa(dados) };
    }),
  );
}
