import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideFilePlus, lucideFlaskConical, lucideMonitor, lucideRocket, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucideSkipForward, lucideBan, lucideFastForward, lucideReplace, lucideFlag, lucideRotateCcw, lucideTriangleAlert, lucideUndo2 } from '@ng-icons/lucide';
import { ambienteDaFila, CLASSES_DO_TOM, ETAPAS_DO_FLUXO, ETAPAS_PENDENTES, ICONE_DA_ETAPA, MOTIVO_DO_ATALHO_DESATIVADO, MOTIVO_DO_CANCELAR_DESATIVADO, MOTIVO_DO_ROLLBACK_DESATIVADO, MOTIVO_DO_SUBSTITUIR_DESATIVADO, motivoDoBotao, nomeDaEtapa, rotuloDaEtapa, textoDoCancelamento } from '../entregas.apresentacao';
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
  providers: [provideIcons({ lucideChevronRight, lucideFilePlus, lucideFlaskConical, lucideMonitor, lucideRocket, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoaderCircle, lucideLock, lucideSkipForward, lucideBan, lucideFastForward, lucideReplace, lucideFlag, lucideRotateCcw, lucideTriangleAlert, lucideUndo2 })],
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
      @if (temAcaoDaReversao()) {
        <div class="ml-auto flex flex-wrap items-center gap-2">
          @if (mostraCancelar()) {
            <button
              type="button"
              data-testid="cancelar-fluxo"
              class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              [disabled]="!podeCancelar()"
              [attr.title]="podeCancelar() ? null : motivoDoCancelar()"
              (click)="cancelar.emit()"
            >
              <ng-icon name="lucideBan" size="14" aria-hidden="true" />Cancelar
            </button>
          }
          @if (mostraRollback()) {
            <button
              type="button"
              data-testid="rollback-fluxo"
              class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              [disabled]="!podeReverter()"
              [attr.title]="podeReverter() ? null : motivoDoRollback()"
              (click)="reverter.emit()"
            >
              <ng-icon name="lucideUndo2" size="14" aria-hidden="true" />Rollback
            </button>
          }
          @if (mostraReexecutarRollback()) {
            <button
              type="button"
              data-testid="reexecutar-rollback"
              class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              [disabled]="semPapelParaReverter()"
              [attr.title]="semPapelParaReverter() ? motivoDoRollback() : null"
              (click)="reexecutarRollback.emit()"
            >
              <ng-icon name="lucideRotateCcw" size="14" aria-hidden="true" />Reexecutar rollback
            </button>
          }
        </div>
      }
      @if (mostraSubstituir()) {
        <button
          type="button"
          data-testid="substituir"
          class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          [class.ml-auto]="!mostraAtalho() && !temAcaoDaReversao()"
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
          class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          [class.ml-auto]="!temAcaoDaReversao()"
          [disabled]="!podeAtalho()"
          [attr.title]="podeAtalho() ? null : motivoDoAtalho"
          (click)="usarAtalho.emit()"
        >
          <ng-icon name="lucideFastForward" size="14" aria-hidden="true" />Usar o Atalho
        </button>
      }
    </div>
    @if (cancelado(); as c) {
      <p data-testid="fluxo-cancelado" class="mt-2 inline-flex flex-wrap items-center gap-1.5 text-2xs text-fg-2">
        <ng-icon name="lucideBan" size="14" aria-hidden="true" />
        <span class="font-semibold">{{ c.titulo }}</span>
        <span class="[overflow-wrap:anywhere]">por {{ c.por }} — {{ c.motivo }}</span>
      </p>
    }
    @if (reversao(); as r) {
      <p data-testid="fluxo-rollback" class="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-md border border-bad-line bg-bad-soft px-2.5 py-1 text-2xs text-fg-2">
        <ng-icon name="lucideUndo2" size="14" aria-hidden="true" />
        <span class="font-semibold">{{ r.titulo }}</span>
        <span class="[overflow-wrap:anywhere]">{{ r.detalhe }}</span>
      </p>
    }
    <ol class="mt-4 flex flex-col gap-2 md:flex-row md:items-stretch" [attr.aria-label]="'Etapas de ' + fluxo().projeto.nome">
      @for (e of etapas(); track e.etapa; let ultimo = $last) {
        <li class="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:items-center">
          <div class="relative flex min-w-0 flex-1 flex-col self-stretch">
            @if (aqui() === e.etapa) {
              <span data-testid="voce-esta-aqui" class="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand px-2.5 py-0.5 text-2xs font-semibold text-brand-ink shadow-edge">você está aqui</span>
            }
            <button
              type="button"
              data-testid="etapa"
              class="flex min-w-0 flex-1 flex-col items-center justify-center gap-2 rounded-lg border px-3 py-4 text-center shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
              [class]="e.classes"
              [class.ring-2]="aqui() === e.etapa || aberta() === e.etapa"
              [class.ring-brand]="aqui() === e.etapa || aberta() === e.etapa"
              [attr.data-etapa]="e.etapa"
              [attr.aria-expanded]="aberta() === e.etapa"
              (click)="abrir.emit(e.etapa)"
            >
              <span class="flex flex-col items-center gap-2">
              <span class="text-sm font-semibold text-fg">{{ e.nome }}</span>
              <ng-icon [name]="e.icone" size="24" aria-hidden="true" />
              <span class="inline-flex items-center gap-1.5 text-2xs font-semibold">
                <ng-icon [name]="e.rotulo.icone" size="14" aria-hidden="true" class="shrink-0" [class.motion-safe:animate-spin]="e.rotulo.gira" />{{ e.rotulo.texto }}
              </span>
              </span>
              @if (e.detalhe; as d) {
                <span data-testid="detalhe-da-etapa" class="text-2xs font-normal [overflow-wrap:anywhere]">{{ d }}</span>
              }
            </button>
          </div>
          @if (!ultimo) {
            <ng-icon name="lucideChevronRight" size="16" aria-hidden="true" class="hidden shrink-0 text-fg-dim md:block" />
          }
        </li>
      }
    </ol>
    @for (c of fatiasComContract(); track c) {
      <p data-testid="fatia-contract" class="mt-2 inline-flex items-center gap-1.5 text-2xs text-fg-2">
        <ng-icon name="lucideTriangleAlert" size="12" aria-hidden="true" /><span><span class="font-mono">{{ c }}</span>: roda migração <span class="font-mono">contract</span> (bloqueia o rollback)</span>
      </p>
    }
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
  /** No mapa a Abertura é um cartão só, na ponta: a faixa não a repete. */
  readonly semAbertura = input(false);
  /** Etapa em que a Entrega está agora, quando é deste Fluxo. */
  readonly aqui = input<string | null>(null);
  /** `Features:E3` ligada: sem ela o botão do Atalho não existe. */
  readonly atalhoHabilitado = input(false);
  readonly usarAtalho = output<void>();
  /** `Features:E4c` ligada: sem ela a faixa é a da E3 (sem fila nem Substituir). */
  readonly orquestracaoHabilitada = input(false);
  readonly substituir = output<void>();
  /** `Features:E6` ligada: sem ela a faixa não tem Cancelar, Rollback, estados novos nem a marca de `contract`. */
  readonly reversaoHabilitada = input(false);
  readonly cancelar = output<void>();
  readonly reverter = output<void>();
  readonly reexecutarRollback = output<void>();

  /** Superado (só com `Features:E4c`): quem o superou, ou `null`. */
  private readonly superado = computed(() => this.orquestracaoHabilitada() && this.fluxo().estado === 'superado');

  // --- E6: cancelamento e rollback (tudo vem de `permissoes`, `cancelamento` e `rollback` da leitura) ---
  private readonly motivos = computed(() => this.fluxo().permissoes?.motivoDeNaoPoder);
  protected readonly cancelado = computed(() => {
    const c = this.reversaoHabilitada() ? this.fluxo().cancelamento : null;
    return c ? { titulo: textoDoCancelamento(c.destino), por: c.por, motivo: c.motivo } : null;
  });
  private readonly prd = computed(() => this.fluxo().etapas.find((e) => e.etapa === 'prd')?.estado);
  private readonly comRollback = computed(() => (this.reversaoHabilitada() ? (this.fluxo().rollback ?? null) : null));
  private readonly vivo = computed(() => this.reversaoHabilitada() && !this.cancelado() && !this.comRollback() && !this.superado());
  protected readonly mostraCancelar = computed(() => this.vivo());
  protected readonly mostraRollback = computed(() => this.vivo() && (this.prd() === 'concluido' || this.prd() === 'falhou'));
  protected readonly mostraReexecutarRollback = computed(() => this.comRollback()?.estado === 'falhou');
  protected readonly temAcaoDaReversao = computed(() => this.mostraCancelar() || this.mostraRollback() || this.mostraReexecutarRollback());
  protected readonly podeCancelar = computed(() => !!this.fluxo().permissoes?.podeCancelar);
  protected readonly podeReverter = computed(() => !!this.fluxo().permissoes?.podeReverter);
  protected readonly semPapelParaReverter = computed(() => this.motivos()?.['reverter'] === 'acesso.papel-insuficiente');
  protected readonly motivoDoCancelar = computed(() => motivoDoBotao(this.motivos(), 'cancelar', MOTIVO_DO_CANCELAR_DESATIVADO));
  protected readonly motivoDoRollback = computed(() => motivoDoBotao(this.motivos(), 'reverter', MOTIVO_DO_ROLLBACK_DESATIVADO));
  protected readonly fatiasComContract = computed(() => (this.reversaoHabilitada() ? this.fluxo().fatias.filter((f) => f.comContract).map((f) => f.codigo) : []));
  /** Estado do rollback do Fluxo: "Em rollback" enquanto o Projeto está nele; depois, "Revertido". */
  protected readonly reversao = computed(() => {
    const r = this.comRollback();
    if (!r) return null;
    const estado = { pedido: 'pedido', executando: 'executando', concluido: 'concluído', falhou: 'falhou' }[r.estado] ?? r.estado;
    const titulo = this.fluxo().estado === 'em-rollback' ? 'Em rollback' : 'Revertido';
    const sha = r.shaAlvo ? `volta para ${r.shaAlvo.slice(0, 7)} · ` : '';
    return { titulo, detalhe: `${sha}rollback ${estado} · pedido por ${r.por} — ${r.motivo}${r.contractIgnorado ? ' · contract ignorado pelo MOR' : ''}` };
  });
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
    if (!this.atalhoHabilitado() || this.superado() || this.cancelado()) return false;
    return ['qa', 'hml'].every((n) => {
      const estado = this.fluxo().etapas.find((x) => x.etapa === n)?.estado;
      return !!estado && PULAVEIS.includes(estado);
    });
  });

  protected readonly etapas = computed(() =>
    ETAPAS_DO_FLUXO.filter((nome) => !this.semAbertura() || nome !== 'abertura').map((nome) => {
      const dados = this.fluxo().etapas.find((x) => x.etapa === nome);
      const estado = dados?.estado ?? 'nao-iniciado';
      const rotulo = rotuloDaEtapa((this.superado() || this.cancelado()) && ETAPAS_PENDENTES.includes(estado) ? 'cancelada' : estado);
      return { etapa: nome, nome: nomeDaEtapa(nome), icone: ICONE_DA_ETAPA[nome], rotulo, classes: CLASSES_DO_TOM[rotulo.tom], detalhe: detalheDaEtapa(dados) };
    }),
  );
}
