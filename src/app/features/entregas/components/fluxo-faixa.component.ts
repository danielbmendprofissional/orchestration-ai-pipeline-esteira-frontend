import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucideSkipForward, lucideBan, lucideFastForward, lucideReplace, lucideFlag } from '@ng-icons/lucide';
import { ambienteDaFila, CLASSES_DO_TOM, ETAPAS_DO_FLUXO, ETAPAS_PENDENTES, MOTIVO_DO_ATALHO_DESATIVADO, MOTIVO_DO_SUBSTITUIR_DESATIVADO, nomeDaEtapa, rotuloDaEtapa } from '../entregas.apresentacao';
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
  providers: [provideIcons({ lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucideSkipForward, lucideBan, lucideFastForward, lucideReplace, lucideFlag })],
  template: `
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 class="text-lg font-semibold text-fg">{{ fluxo().projeto.nome }}</h2>
      <span class="rounded-sm border border-line-strong px-1.5 text-2xs text-fg-2">{{ fluxo().tipoMudanca }}</span>
      @if (fluxo().sha; as sha) {
        <span class="font-mono text-2xs text-fg-muted" title="SHA do Artefato">{{ sha.slice(0, 7) }}</span>
      }
      @if (naFila(); as fila) {
        <span
          data-testid="estado-do-fluxo"
          aria-live="polite"
          class="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-run-line bg-run-soft px-2.5 py-0.5 text-2xs font-semibold text-run-fg shadow-edge"
        >
          <ng-icon name="lucideClock" size="14" aria-hidden="true" />
          <span>{{ fila.titulo }} · posição {{ fila.posicao }}@if (fila.ocupadoPor) { · ocupado por {{ fila.ocupadoPor }} }</span>
        </span>
      }
      @if (superadoPor(); as por) {
        <span
          data-testid="estado-do-fluxo"
          class="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-line-strong bg-surface-2 px-2.5 py-0.5 text-2xs font-semibold text-fg-2 shadow-edge"
        >
          <ng-icon name="lucideBan" size="14" aria-hidden="true" />
          <span class="[overflow-wrap:anywhere]">Superado por {{ por }}</span>
        </span>
      }
      @if (mostraSubstituir()) {
        <button
          type="button"
          data-testid="substituir"
          class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          [class.ml-auto]="!mostraAtalho()"
          [disabled]="!podeSubstituir()"
          [attr.title]="podeSubstituir() ? null : motivoDoSubstituir"
          (click)="substituir.emit()"
        >
          <ng-icon name="lucideReplace" size="14" aria-hidden="true" />Substituir
        </button>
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
    @for (a of avisosDeFlag(); track a) {
      <p data-testid="aviso-flag-no-qa" class="mt-2 inline-flex items-center gap-1.5 text-2xs text-fg-2">
        <ng-icon name="lucideFlag" size="12" aria-hidden="true" /><span><span class="font-mono">{{ a }}</span>: flag ainda ligado no qa até o próximo deploy</span>
      </p>
    }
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
  /** `Features:E4c` ligada: sem ela a faixa é a da E3 (sem fila nem Substituir). */
  readonly orquestracaoHabilitada = input(false);
  readonly substituir = output<void>();

  /** Superado (só com `Features:E4c`): quem o superou, ou `null`. */
  private readonly superado = computed(() => this.orquestracaoHabilitada() && this.fluxo().estado === 'superado');
  protected readonly superadoPor = computed(() => (this.superado() ? (this.fluxo().superadoPor ?? 'um Fluxo mais novo') : null));
  protected readonly avisosDeFlag = computed(() => (this.superado() ? this.fluxo().fatias.filter((f) => f.flagLigadoNoQaAteOProximoDeploy).map((f) => f.codigo) : []));

  protected readonly motivoDoSubstituir = MOTIVO_DO_SUBSTITUIR_DESATIVADO;
  protected readonly podeSubstituir = computed(() => !!this.fluxo().permissoes?.podeSubstituir);
  private readonly emFila = computed(() => this.orquestracaoHabilitada() && this.fluxo().estado === 'em-fila');
  private readonly ambiente = computed(() => (this.emFila() ? ambienteDaFila(this.fluxo().etapas) : null));
  protected readonly naFila = computed(() => {
    if (!this.emFila()) return null;
    const ambiente = this.ambiente();
    const f = this.fluxo();
    return { titulo: ambiente ? 'Em fila no ' + nomeDaEtapa(ambiente) : 'Em fila', posicao: f.posicaoNaFila ?? '?', ocupadoPor: f.ocupadoPor ?? null };
  });
  /** Substituir só existe na fila do `hml`; na produção não há. */
  protected readonly mostraSubstituir = computed(() => this.ambiente() === 'hml');

  protected readonly motivoDoAtalho = MOTIVO_DO_ATALHO_DESATIVADO;
  protected readonly podeAtalho = computed(() => !!this.fluxo().permissoes?.podeUsarAtalho);
  /** O Atalho pula `qa` e `hml`: só faz sentido enquanto as duas ainda podem ser puladas (não decididas nem reprovadas). */
  protected readonly mostraAtalho = computed(() => {
    if (!this.atalhoHabilitado() || this.superado()) return false;
    return ['qa', 'hml'].every((n) => {
      const estado = this.fluxo().etapas.find((x) => x.etapa === n)?.estado;
      return !!estado && PULAVEIS.includes(estado);
    });
  });

  protected readonly etapas = computed(() =>
    ETAPAS_DO_FLUXO.map((nome) => {
      const dados = this.fluxo().etapas.find((x) => x.etapa === nome);
      const estado = dados?.estado ?? 'nao-iniciado';
      const rotulo = rotuloDaEtapa(this.superado() && ETAPAS_PENDENTES.includes(estado) ? 'cancelada' : estado);
      return { etapa: nome, nome: nomeDaEtapa(nome), rotulo, classes: CLASSES_DO_TOM[rotulo.tom], detalhe: detalheDaEtapa(dados) };
    }),
  );
}
