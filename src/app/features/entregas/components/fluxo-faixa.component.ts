import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideFilePlus, lucideFlaskConical, lucideMonitor, lucideRocket, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoader, lucideLock, lucideSkipForward, lucideBan, lucideFastForward, lucideReplace, lucideFlag, lucideRotateCcw, lucideTriangleAlert, lucideUndo2, lucideCheck, lucideGitBranch, lucideX, lucideExternalLink } from '@ng-icons/lucide';
import { ambienteDaFila, ETAPAS_PENDENTES, etapasVisiveis, ICONE_DA_ETAPA, MOTIVO_DO_ATALHO_DESATIVADO, MOTIVO_DO_CANCELAR_DESATIVADO, MOTIVO_DO_ROLLBACK_DESATIVADO, MOTIVO_DO_SUBSTITUIR_DESATIVADO, motivoDoBotao, estadoDaEtapaNaTela, nomeDaEtapa, rotuloDaEtapa, textoDoCancelamento, urlSegura } from '../entregas.apresentacao';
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
  selector: 'est-fluxo-faixa,est-fluxo-avisos,est-fluxo-acoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [provideIcons({ lucideChevronRight, lucideFilePlus, lucideFlaskConical, lucideMonitor, lucideRocket, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideClock, lucideLoader, lucideLock, lucideSkipForward, lucideBan, lucideFastForward, lucideReplace, lucideFlag, lucideRotateCcw, lucideTriangleAlert, lucideUndo2, lucideCheck, lucideGitBranch, lucideX, lucideExternalLink })],
  template: `
    @if (parte() === 'tudo' || parte() === 'mapa') {
      @if (parte() === 'mapa') {
        <div class="track" [class.api]="!ehFront()" [class.front]="ehFront()" [style.top.px]="76 + (linha() - 1) * 178" [style.--p]="progresso()"></div>
      }
      <div class="lname" [style.grid-row]="linha()" style="grid-column:1">
        <h2><i class="sw" [style.background]="ehFront() ? 'var(--front)' : 'var(--blue2)'"></i>{{ fluxo().projeto.nome }}</h2>
        <small class="mono">{{ fluxo().tipoMudanca }}@if (versao(); as v) { → {{ v }} }</small>
        @if (fluxo().sha; as sha) { <small class="mono" title="SHA do Artefato">{{ sha.slice(0, 7) }}</small> }
      </div>
      @for (e of etapas(); track e.etapa; let i = $index) {
        <button
          type="button"
          data-testid="etapa"
          class="st {{ e.cartao }} tom-{{ e.stat }}"
          [style.grid-row]="linha()"
          [style.grid-column]="coluna(e.etapa)"
          [class.sel]="aberta() === e.etapa"
          [attr.data-etapa]="e.etapa"
          [attr.aria-expanded]="aberta() === e.etapa"
          (click)="abrir.emit(e.etapa)"
        >
          <span class="badge" aria-hidden="true">@if (e.cartao === 'done') { <ng-icon name="lucideCheck" /> } @else { <ng-icon name="lucideX" /> }</span>
          @if (aqui() === e.etapa) { <span class="here" data-testid="voce-esta-aqui"><ng-icon name="lucideGitBranch" class="i" aria-hidden="true" />você está aqui</span> }
          <span class="contents"><span class="t">{{ e.nome }}</span></span>
          @if (e.esperando) { <span class="gira-g" data-testid="etapa-esperando" aria-hidden="true"></span> } @else { <span class="ic"><ng-icon [name]="e.icone" aria-hidden="true" /></span> }
          <span class="s">
            <span class="stat {{ e.stat }}"><ng-icon [name]="e.rotulo.icone" aria-hidden="true" [class.motion-safe:animate-spin]="e.rotulo.gira" />{{ e.rotulo.texto }}</span>
            @if (aqui() === e.etapa && e.rotulo.texto === 'Aguardando aprovação' && vez(); as quem) { <span class="who">vez: {{ quem }}</span> }
            @if (e.detalhe; as d) { <span data-testid="detalhe-da-etapa" class="det" [title]="d">{{ d }}</span> }
          </span>
        </button>
        @if (e.pipeline; as url) {
          <a data-testid="etapa-pipeline" class="st-pl" [style.grid-row]="linha()" [style.grid-column]="coluna(e.etapa)" [href]="url" target="_blank" rel="noopener noreferrer" [attr.aria-label]="'Pipeline de ' + e.nome + ' de ' + fluxo().projeto.nome + ' (abre em nova aba)'" title="Abrir a pipeline no GitLab"><ng-icon name="lucideExternalLink" aria-hidden="true" /></a>
        }
      }
    }
    @if (parte() === 'tudo' || parte() === 'avisos') {
      @if (naFila(); as fila) {
        <div class="faixa run" data-testid="estado-do-fluxo" aria-live="polite"><ng-icon name="lucideClock" class="i" aria-hidden="true" /><div><strong>{{ fluxo().projeto.nome }}</strong><p>{{ fila.titulo }} · posição {{ fila.posicao }}@if (fila.ocupadoPor) { · ocupado por {{ fila.ocupadoPor }} }</p></div></div>
      }
      @if (fluxo().aguardaProjeto; as antes) {
        <div class="faixa cinza" data-testid="fluxo-aguarda-projeto" aria-live="polite"><ng-icon name="lucideClock" class="i" aria-hidden="true" /><div><strong>{{ fluxo().projeto.nome }}</strong><p>aguardando {{ antes }}: a API sempre vai antes do front</p></div></div>
      }
      @if (superadoPor(); as por) {
        <div class="faixa cinza" data-testid="estado-do-fluxo"><ng-icon name="lucideBan" class="i" aria-hidden="true" /><div><strong>{{ fluxo().projeto.nome }}</strong><p class="[overflow-wrap:anywhere]">Superado por {{ por }}</p></div></div>
      }
      @if (cancelado(); as c) {
        <div class="faixa cinza" data-testid="fluxo-cancelado"><ng-icon name="lucideBan" class="i" aria-hidden="true" /><div><strong>{{ c.titulo }}</strong><p class="[overflow-wrap:anywhere]">{{ fluxo().projeto.nome }} · por {{ c.por }} — {{ c.motivo }}</p></div></div>
      }
      @if (reversao(); as r) {
        <div class="faixa bad" data-testid="fluxo-rollback"><ng-icon name="lucideUndo2" class="i" aria-hidden="true" /><div><strong>{{ r.titulo }}</strong><p class="[overflow-wrap:anywhere]">{{ fluxo().projeto.nome }} · {{ r.detalhe }}</p></div></div>
      }
      @for (c of fatiasComContract(); track c) {
        <div class="faixa cinza" data-testid="fatia-contract"><ng-icon name="lucideTriangleAlert" class="i" aria-hidden="true" /><div><p><span class="mono">{{ c }}</span>: roda migração <span class="mono">contract</span> (bloqueia o rollback)</p></div></div>
      }
      @for (a of avisosDeFlag(); track a) {
        <div class="faixa cinza" data-testid="aviso-flag-no-qa"><ng-icon name="lucideFlag" class="i" aria-hidden="true" /><div><p><span class="mono">{{ a }}</span>: flag ainda ligado no qa até o próximo deploy</p></div></div>
      }
    }
    @if ((parte() === 'tudo' || parte() === 'acoes') && temAcoes()) {
      <div class="grupo" data-testid="acoes-do-fluxo">
        <span class="motivo">{{ fluxo().projeto.nome }}</span>
        @if (mostraCancelar()) {
          <button type="button" data-testid="cancelar-fluxo" class="btn g" [disabled]="!podeCancelar()" [attr.title]="podeCancelar() ? null : motivoDoCancelar()" (click)="cancelar.emit()"><ng-icon name="lucideBan" class="i" aria-hidden="true" />Cancelar o Fluxo {{ objeto() }}</button>
        }
        @if (mostraSubstituir()) {
          <button type="button" data-testid="substituir" class="btn g" [disabled]="!podeSubstituir()" [attr.title]="podeSubstituir() ? null : motivoDoSubstituir" (click)="substituir.emit()"><ng-icon name="lucideReplace" class="i" aria-hidden="true" />Substituir</button>
        }
        @if (mostraAtalho()) {
          <button type="button" data-testid="usar-atalho" class="btn g" [disabled]="!podeAtalho()" [attr.title]="podeAtalho() ? null : motivoDoAtalho" (click)="usarAtalho.emit()"><ng-icon name="lucideFastForward" class="i" aria-hidden="true" />Usar o Atalho</button>
        }
        @if (mostraRollback()) {
          <button type="button" data-testid="rollback-fluxo" class="btn d" [disabled]="!podeReverter()" [attr.title]="podeReverter() ? null : motivoDoRollback()" (click)="reverter.emit()"><ng-icon name="lucideUndo2" class="i" aria-hidden="true" />Rollback {{ objeto() }}@if (alvoDaVolta(); as alvo) { para {{ alvo }} }</button>
        }
        @if (mostraReexecutarRollback()) {
          <button type="button" data-testid="reexecutar-rollback" class="btn d" [disabled]="semPapelParaReverter()" [attr.title]="semPapelParaReverter() ? motivoDoRollback() : null" (click)="reexecutarRollback.emit()"><ng-icon name="lucideRotateCcw" class="i" aria-hidden="true" />Reexecutar o rollback {{ objeto() }}</button>
        }
      </div>
    }
  `,
})
export class FluxoFaixaComponent {
  readonly fluxo = input.required<EntregaFluxo>();
  /** Onde a tela usa a faixa: cartões no mapa, faixas de aviso ou botões da barra de ações; `tudo` é o conjunto. */
  readonly parte = input<'tudo' | 'mapa' | 'avisos' | 'acoes'>('tudo');
  /** Linha do mapa (a partir de 1). */
  readonly linha = input(1);
  /** Quem tem a vez, no cartão do "você está aqui". */
  readonly vez = input<string | null>(null);
  protected readonly ehFront = computed(() => /front|web/i.test(this.fluxo().projeto.nome));
  /** O objeto no nome da ação: nunca um "Cancelar" ou "Rollback" solto. */
  protected readonly objeto = computed(() => (this.ehFront() ? 'do front' : 'da API'));
  protected readonly alvoDaVolta = computed(() => {
    const alvo = this.fluxo().alvoDoRollback;
    return alvo ? (alvo.versao ?? alvo.sha.slice(0, 7)) : null;
  });
  /** Etapa do painel em que as ações estão; o Rollback é da produção. */
  readonly painelDe = input<string | null>(null);
  protected readonly versao = computed(() => this.fluxo().versao?.numero ?? this.fluxo().versao?.prevista ?? null);
  protected readonly temAcoes = computed(() => this.temAcaoDaReversao() || this.mostraSubstituir() || this.mostraAtalho());
  protected readonly progresso = computed(() => {
    const feitas = this.fluxo().etapas.filter((e) => e.estado === 'concluido' || e.estado === 'pulada').length;
    return `${Math.round((feitas / etapasVisiveis([this.fluxo()]).length) * 100)}%`;
  });
  /** Etapa deste Fluxo com o painel aberto. */
  readonly aberta = input<string | null>(null);
  readonly abrir = output<string>();
  /** As Etapas do mapa inteiro, para os Fluxos ficarem alinhados; sem valor, as do próprio Fluxo. */
  readonly colunas = input<readonly string[] | null>(null);
  protected coluna(etapa: string): number {
    return (this.colunas() ?? etapasVisiveis([this.fluxo()])).indexOf(etapa) + 2;
  }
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
  /** Com a produção concluída não há o que cancelar; sem o papel, o botão fica desativado dizendo quem pode. */
  protected readonly mostraCancelar = computed(() => this.vivo() && (this.prd() !== 'concluido' || this.podeCancelar() || this.motivos()?.['cancelar'] === 'acesso.papel-insuficiente'));
  protected readonly mostraRollback = computed(() => this.vivo() && this.naProducao() && (this.prd() === 'concluido' || this.prd() === 'falhou'));
  private readonly naProducao = computed(() => !['qa', 'hml'].includes(this.painelDe() ?? ''));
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
    return etapasVisiveis([this.fluxo()]).filter((n) => n === 'qa' || n === 'hml').every((n) => {
      const estado = this.fluxo().etapas.find((x) => x.etapa === n)?.estado;
      return !!estado && PULAVEIS.includes(estado);
    });
  });

  protected readonly etapas = computed(() =>
    etapasVisiveis([this.fluxo()]).filter((nome) => !this.semAbertura() || nome !== 'abertura').map((nome) => {
      const dados = this.fluxo().etapas.find((x) => x.etapa === nome);
      const estado = estadoDaEtapaNaTela(this.fluxo(), nome);
      const rotulo = rotuloDaEtapa((this.superado() || this.cancelado()) && (estado === 'iniciando' || ETAPAS_PENDENTES.includes(estado)) ? 'cancelada' : estado);
      const base = { etapa: nome, nome: nomeDaEtapa(nome), icone: ICONE_DA_ETAPA[nome], detalhe: detalheDaEtapa(dados), pipeline: urlSegura(dados?.pipelineUrl ?? null) ? dados!.pipelineUrl : null };
      const volta = nome === 'prd' ? this.comRollback() : null;
      if (volta) {
        const texto = volta.estado === 'concluido' ? 'Revertido' : volta.estado === 'falhou' ? 'Rollback falhou' : 'Em rollback';
        return { ...base, rotulo: { texto, icone: 'lucideUndo2', tom: 'vermelho' as const, gira: false }, cartao: 'fail', stat: 'bad', esperando: false };
      }
      const tom = rotulo.tom;
      const cartao = tom === 'verde' ? 'done' : tom === 'vermelho' ? 'fail' : tom !== 'neutro' ? 'run' : rotulo.texto === 'Não iniciado' ? '' : 'void';
      const stat = tom === 'verde' ? 'ok' : tom === 'vermelho' ? 'bad' : tom === 'neutro' ? 'none' : 'run';
      return { ...base, rotulo, cartao, stat, esperando: rotulo.texto === 'Aguardando o GitLab' };
    }),
  );
}
