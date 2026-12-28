import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideExternalLink, lucideFlag, lucideLoaderCircle, lucideRocket, lucideRotateCcw, lucideShieldCheck, lucideUserCheck, lucideX } from '@ng-icons/lucide';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { SEVERIDADES, resumoDaContagem, rotuloDoVeredito, textoDoGate } from '../analises.apresentacao';
import type { DecisaoDaEtapa, EstadoDasAnalises, PedidoDoAchado, SeveridadeDoAchado } from '../analises.tipos';
import { CLASSES_DO_TOM, MOTIVO_DO_REEXECUTAR_DESATIVADO, MOTIVO_MINIMO_DA_APROVACAO, falhaTraduzida, motivoDoBotaoDesativado, estadoDoFlagPorAmbiente, nomeDaEtapa, rotuloDaEtapa, rotuloDoDeploy, urlSegura, type TomDoEstado } from '../entregas.apresentacao';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { AnalisesAbaComponent } from './analises-aba.component';
import { EstadoPillComponent } from './estado-pill.component';

const TEXTO_DO_TOM: Record<TomDoEstado, string> = { neutro: 'text-fg-2', azul: 'text-brand-fg', ambar: 'text-run-fg', verde: 'text-ok-fg', vermelho: 'text-bad-fg' };

/**
 * Painel da Etapa aberta: estado, link da pipeline, falha traduzida, quem pulou e por quê, Fatias do Fluxo e, com
 * `Features:E2` (input `analises` preenchido), as abas Visão geral (contadores e gate) e Análises.
 * E3: Aprovar, Reprovar e Confirmar produção, só o que `permissoes` do Fluxo autoriza (o resto fica desativado com o motivo no `title`). Todo texto entra por interpolação (escapado), nunca innerHTML.
 */
@Component({
  selector: 'est-etapa-painel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, NgIcon, NgTemplateOutlet, HlmTabsImports, EstadoPillComponent, AnalisesAbaComponent],
  providers: [provideIcons({ lucideBan, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideExternalLink, lucideFlag, lucideLoaderCircle, lucideRocket, lucideRotateCcw, lucideShieldCheck, lucideUserCheck, lucideX })],
  template: `
    <section class="mt-3 rounded-xl border border-line bg-surface-1 p-5 shadow-edge" [attr.aria-label]="'Etapa ' + nome()" data-testid="etapa-painel">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-3">
          <h3 class="text-base font-semibold text-fg">{{ nome() }} · {{ fluxo().projeto.nome }}</h3>
          <est-estado-pill [rotulo]="rotulo()" />
        </div>
        <button
          type="button"
          aria-label="Fechar painel da Etapa"
          class="inline-flex size-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-3 hover:text-fg focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
          (click)="fechar.emit()"
        >
          <ng-icon name="lucideX" size="16" aria-hidden="true" />
        </button>
      </div>

      @if (acoesHabilitadas() && decisao(); as d) {
        <div data-testid="acoes-da-decisao" class="mt-3 rounded-lg border border-line bg-surface-2 p-3 shadow-edge">
          @if (autoaprovacao()) {
            <p class="flex flex-wrap items-center gap-2 text-sm text-fg-2">
              <span data-testid="pill-autoaprovacao" class="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border border-run-line bg-run-soft px-2.5 py-0.5 text-2xs font-semibold text-run-fg">
                <ng-icon name="lucideUserCheck" size="14" aria-hidden="true" />autoaprovação
              </span>
              Você abriu esta Entrega: a decisão fica marcada como autoaprovação e pede um motivo.
            </p>
            <label for="motivo-da-decisao" class="mt-3 block text-sm font-semibold text-fg">Motivo da autoaprovação</label>
            <textarea
              id="motivo-da-decisao"
              data-testid="motivo-da-decisao"
              rows="3"
              maxlength="2000"
              class="mt-1.5 w-full rounded-lg border border-line-strong bg-surface-1 px-3 py-2 text-sm text-fg shadow-edge focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
              [value]="motivoDaDecisao()"
              (input)="motivoDaDecisao.set($any($event.target).value)"
            ></textarea>
          }
          <div class="flex flex-wrap items-center gap-2" [class.mt-3]="autoaprovacao()">
            @if (d === 'aprovar-reprovar') {
              <button
                type="button"
                data-testid="aprovar"
                class="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-2xs font-semibold text-brand-ink shadow-edge hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                [disabled]="!podeDecidir(podeAprovar())"
                [attr.title]="tituloDe(podeAprovar())"
                (click)="aprovar.emit(motivoEmitido())"
              >
                <ng-icon name="lucideCircleCheck" size="14" aria-hidden="true" />Aprovar {{ nome() }}
              </button>
              <button
                type="button"
                data-testid="reprovar"
                class="inline-flex h-8 items-center gap-1.5 rounded-md border border-bad-line bg-bad-soft px-3 text-2xs font-semibold text-bad-fg shadow-edge hover:bg-surface-3 focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                [disabled]="!podeReprovar() || decidindo()"
                [attr.title]="podeReprovar() ? null : papelExigido()"
                (click)="abrirReprovar.emit()"
              >
                <ng-icon name="lucideBan" size="14" aria-hidden="true" />Reprovar
              </button>
            } @else {
              <button
                type="button"
                data-testid="confirmar-producao"
                class="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand px-3 text-2xs font-semibold text-brand-ink shadow-edge hover:bg-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                [disabled]="!podeDecidir(podeConfirmar())"
                [attr.title]="tituloDe(podeConfirmar())"
                (click)="confirmar.emit(motivoEmitido())"
              >
                <ng-icon name="lucideRocket" size="14" aria-hidden="true" />Confirmar produção
              </button>
            }
          </div>
          @if (erroDaDecisao(); as mensagem) {
            <p data-testid="erro-da-decisao" role="alert" class="mt-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
          }
        </div>
      }

      @if (orquestracaoHabilitada() && etapa().estado === 'falhou') {
        <div data-testid="acoes-da-reexecucao" class="mt-3 rounded-lg border border-line bg-surface-2 p-3 shadow-edge">
          <button
            type="button"
            data-testid="reexecutar"
            class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-1 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            [disabled]="!podeReexecutar() || reexecutando()"
            [attr.title]="podeReexecutar() ? null : motivoDoReexecutar"
            (click)="abrirReexecutar.emit()"
          >
            <ng-icon name="lucideRotateCcw" size="14" aria-hidden="true" />Reexecutar
          </button>
          @if (erroDaReexecucao(); as mensagem) {
            <p data-testid="erro-da-reexecucao" role="alert" class="mt-3 rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
          }
        </div>
      }

      @if (etapa().estado === 'bloqueada' && podeAceitarEmLote()) {
        <div class="mt-3">
          <button
            type="button"
            data-testid="aceitar-todos"
            class="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            (click)="aceitarTodos.emit()"
          >
            <ng-icon name="lucideShieldCheck" size="14" aria-hidden="true" />Aceitar todos os bloqueantes
          </button>
        </div>
      }

      @if (analises(); as a) {
        <hlm-tabs class="mt-3" [tab]="aba()" (tabActivated)="aba.set($event)">
          <hlm-tabs-list variant="line" aria-label="Seções da Etapa">
            <button hlmTabsTrigger="geral">Visão geral</button>
            <button hlmTabsTrigger="analises">Análises</button>
          </hlm-tabs-list>
          <div hlmTabsContent="geral">
            @if (a.gate; as g) {
              <div class="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
                @for (s of severidades; track s.id) {
                  <div data-testid="contador" class="rounded-lg border border-line bg-surface-2 px-3 py-2 shadow-edge">
                    <span class="block text-2xs font-semibold uppercase tracking-wide" [class]="s.classe">{{ s.rotulo }}</span>
                    <span class="font-mono text-xl font-semibold text-fg">{{ g.contagem[s.id] }}</span>
                  </div>
                }
              </div>
            }
            <p data-testid="gate" class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span class="text-fg-muted">Gate de segurança</span>
              @if (a.gate; as g) {
                <span class="font-semibold [overflow-wrap:anywhere]" [class]="classeDoGate(g)">{{ textoDoGate(g).texto }}</span>
                <time class="text-2xs text-fg-muted" [attr.datetime]="g.decididaEm">{{ g.decididaEm | date: 'dd/MM/yyyy HH:mm' }}</time>
              } @else {
                <span class="text-fg-muted">Sem decisão do gate ainda.</span>
              }
            </p>
            <ng-container [ngTemplateOutlet]="detalhes" />
          </div>
          <div hlmTabsContent="analises">
            <est-analises-aba
              [estado]="a"
              [podePedirExcecao]="podePedirExcecao()"
              (pedirExcecao)="pedirExcecao.emit($event)"
              (abrirAchados)="abrirAchados.emit($event)"
              (fecharAchados)="fecharAchados.emit()"
              (filtrar)="filtrar.emit($event)"
              (irParaPagina)="irParaPagina.emit($event)"
              (tentarDeNovo)="tentarDeNovo.emit()"
              (tentarAchadosDeNovo)="tentarAchadosDeNovo.emit()"
            />
          </div>
        </hlm-tabs>
      } @else {
        <ng-container [ngTemplateOutlet]="detalhes" />
      }
    </section>

    <ng-template #detalhes>
      <dl class="mt-3 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-sm">
        @if (etapa().etapa !== 'abertura' && fluxo().sha; as sha) {
          <dt class="text-fg-muted">Artefato</dt>
          <dd data-testid="artefato" class="text-fg-2"><span class="font-mono">{{ sha.slice(0, 8) }}</span> · gerado uma vez e promovido por digest</dd>
        }
        @if (flags().length) {
          <dt class="text-fg-muted">Flags no {{ nome() }}</dt>
          <dd data-testid="flags-do-ambiente" class="flex flex-wrap gap-2">
            @for (f of flags(); track f.codigo) {
              <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-semibold" [class]="f.classes"><span class="font-mono">{{ f.codigo }}</span> {{ f.texto }}</span>
            }
          </dd>
        }
        @if (verificacoes().length) {
          <dt class="text-fg-muted">Análises</dt>
          <dd data-testid="verificacoes" class="flex flex-wrap gap-2">
            @for (v of verificacoes(); track v.id) {
              <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-semibold" [class]="v.classes" [attr.title]="v.resumo">{{ v.nome }} · {{ v.veredito }}</span>
            }
          </dd>
        }
        @if (etapa().codigoFalha; as codigo) {
          <dt class="text-fg-muted">Falha</dt>
          <dd data-testid="falha" class="text-bad-fg">{{ falha(codigo) }}</dd>
        }
        @if (etapa().estado === 'reprovada') {
          <dt class="text-fg-muted">Decisão</dt>
          <dd data-testid="reprovada" class="text-bad-fg [overflow-wrap:anywhere]">
            Reprovada por {{ etapa().decididaPor ?? 'não informado' }}
            @if (etapa().decididaEm; as quando) { em <time [attr.datetime]="quando">{{ quando | date: 'dd/MM/yyyy HH:mm' }}</time> }
            — {{ etapa().motivoDaDecisao ?? 'sem motivo informado' }}
          </dd>
        } @else if (etapa().decididaPor; as quem) {
          <dt class="text-fg-muted">Decisão</dt>
          <dd data-testid="decisao" class="flex flex-wrap items-center gap-x-2 text-fg-2 [overflow-wrap:anywhere]">
            <span>Decidida por {{ quem }}@if (etapa().motivoDaDecisao; as motivo) { — {{ motivo }} }</span>
            @if (etapa().autoaprovacao) {
              <span data-testid="pill-autoaprovacao-feita" class="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border border-run-line bg-run-soft px-2.5 py-0.5 text-2xs font-semibold text-run-fg">
                <ng-icon name="lucideUserCheck" size="14" aria-hidden="true" />autoaprovação
              </span>
            }
          </dd>
        }
        @if (etapa().confirmadaEm; as confirmada) {
          <dt class="text-fg-muted">Produção</dt>
          <dd data-testid="confirmada" class="text-fg-2">Produção confirmada em <time [attr.datetime]="confirmada">{{ confirmada | date: 'dd/MM/yyyy HH:mm' }}</time>@if (etapa().estado !== 'concluido') {<span>; aguardando o deploy</span>}.</dd>
        }
        @if (etapa().pulada; as pulada) {
          <dt class="text-fg-muted">Atalho</dt>
          <dd data-testid="pulada" class="text-fg-2">Pulada por {{ pulada.por ?? 'não informado' }} — {{ pulada.motivo ?? 'sem motivo informado' }}</dd>
        }
        @if (link(); as url) {
          <dt class="text-fg-muted">Pipeline</dt>
          <dd>
            <a
              data-testid="pipeline-link"
              [href]="url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1.5 text-brand-fg underline underline-offset-4 hover:text-fg focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg"
            >
              Abrir no GitLab<ng-icon name="lucideExternalLink" size="14" aria-hidden="true" /><span class="sr-only"> (abre em nova aba)</span>
            </a>
          </dd>
        }
      </dl>

      @if (orquestracaoHabilitada() && deploys().length) {
        <h4 class="mt-4 text-2xs font-semibold uppercase tracking-wide text-fg-muted">Deploys por Destino</h4>
        <ul data-testid="deploys" class="mt-2 flex flex-col gap-1.5">
          @for (d of deploys(); track d.destino) {
            <li data-testid="deploy" class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-surface-2 px-3 py-1.5 text-sm text-fg-2">
              <span class="[overflow-wrap:anywhere]">{{ d.destino }}</span>
              <span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-2xs font-semibold" [class]="classeDoDeploy(d.estado)">
                <ng-icon [name]="rotuloDoDeploy(d.estado).icone" size="14" aria-hidden="true" [class.motion-safe:animate-spin]="rotuloDoDeploy(d.estado).gira" />{{ rotuloDoDeploy(d.estado).texto }}
              </span>
            </li>
          }
        </ul>
      }

      <h4 class="mt-4 text-2xs font-semibold uppercase tracking-wide text-fg-muted">Fatias do Fluxo</h4>
      @if (fluxo().fatias.length) {
        <ul class="mt-2 flex flex-wrap gap-2">
          @for (f of fluxo().fatias; track f.codigo) {
            <li data-testid="fatia" class="inline-flex items-center gap-1.5 rounded-md border border-line-strong bg-surface-2 px-2 py-0.5 font-mono text-2xs text-fg-2">
              {{ f.codigo }}
              @if (f.comFlag) {
                <span class="inline-flex items-center gap-1 font-sans text-fg-muted"><ng-icon name="lucideFlag" size="12" aria-hidden="true" />com flag</span>
              }
            </li>
          }
        </ul>
      } @else {
        <p class="mt-2 text-sm text-fg-muted">Sem Fatias neste Fluxo.</p>
      }
    </ng-template>
  `,
})
export class EtapaPainelComponent {
  readonly etapa = input.required<EntregaEtapa>();
  readonly fluxo = input.required<EntregaFluxo>();
  /** Estado das Análises; `null` com `Features:E2` desligada ou na Etapa sem Análise (sem abas). */
  readonly analises = input<EstadoDasAnalises | null>(null);
  /** `Features:E2b` ligada e a pessoa pode pedir Exceção / aceitar o lote nesta Aplicação. */
  readonly podePedirExcecao = input(false);
  readonly podeAceitarEmLote = input(false);
  /** `Features:E3` ligada: sem ela nenhum botão de decisão aparece. */
  readonly acoesHabilitadas = input(false);
  readonly decidindo = input(false);
  /** `Features:E4c` ligada: Reexecutar (Etapa que falhou) e Deploys por Destino; desligada = painel da E3. */
  readonly orquestracaoHabilitada = input(false);
  readonly reexecutando = input(false);
  /** Mensagem da API do último erro de Reexecutar (fora da gaveta). */
  readonly erroDaReexecucao = input<string | null>(null);
  /** Mensagem da API do último erro de decisão. */
  readonly erroDaDecisao = input<string | null>(null);
  /** Motivo aparado na autoaprovação; `null` quando a decisão não o exige. */
  readonly aprovar = output<string | null>();
  readonly confirmar = output<string | null>();
  readonly abrirReprovar = output<void>();
  readonly abrirReexecutar = output<void>();
  readonly pedirExcecao = output<PedidoDoAchado>();
  readonly aceitarTodos = output<void>();
  readonly fechar = output<void>();
  readonly abrirAchados = output<string>();
  readonly fecharAchados = output<void>();
  readonly filtrar = output<SeveridadeDoAchado | undefined>();
  readonly irParaPagina = output<number>();
  readonly tentarDeNovo = output<void>();
  readonly tentarAchadosDeNovo = output<void>();

  /** Estado de cada flag das Fatias do Fluxo no Ambiente desta Etapa. */
  protected readonly flags = computed(() => {
    const ambiente = this.etapa().etapa;
    if (ambiente === 'abertura') return [];
    return this.fluxo().fatias.filter((f) => f.comFlag).flatMap((fatia) => {
      const estado = estadoDoFlagPorAmbiente(this.fluxo(), fatia).find((x) => x.ambiente === ambiente);
      return estado ? [{ codigo: fatia.codigo, texto: estado.texto.toLowerCase(), classes: CLASSES_DO_TOM[estado.tom] }] : [];
    });
  });
  /** Uma marca por Análise recebida (agentes, ferramentas e DAST); o detalhe fica na aba Análises. */
  protected readonly verificacoes = computed(() => {
    const a = this.analises();
    if (!a) return [];
    const todas = [...a.doArtefato.map((x) => ({ x, destino: '' })), ...a.doDeploy.flatMap((d) => d.analises.map((x) => ({ x, destino: d.destino })))];
    return todas.map(({ x, destino }) => {
      const veredito = rotuloDoVeredito(x.veredito);
      return { id: x.id, nome: destino ? `${x.fonte} (${destino})` : x.fonte, veredito: veredito.texto.toLowerCase(), classes: CLASSES_DO_TOM[veredito.tom], resumo: resumoDaContagem(x.contagem) };
    });
  });
  protected readonly aba = signal('geral');
  protected readonly motivoDaDecisao = signal('');
  private readonly permissoes = computed(() => this.fluxo().permissoes ?? null);
  protected readonly autoaprovacao = computed(() => !!this.permissoes()?.seraAutoaprovacao);
  protected readonly podeAprovar = computed(() => !!this.permissoes()?.podeAprovar);
  protected readonly podeReprovar = computed(() => !!this.permissoes()?.podeReprovar);
  protected readonly podeReexecutar = computed(() => !!this.permissoes()?.podeReexecutar && this.etapa().podeReexecutar !== false);
  protected readonly motivoDoReexecutar = MOTIVO_DO_REEXECUTAR_DESATIVADO;
  protected readonly deploys = computed(() => this.etapa().deploys ?? []);
  protected readonly rotuloDoDeploy = rotuloDoDeploy;
  protected classeDoDeploy = (estado: string): string => CLASSES_DO_TOM[rotuloDoDeploy(estado).tom];
  protected readonly podeConfirmar = computed(() => !!this.permissoes()?.podeConfirmarProducao);
  /** Qual decisão a Etapa aceita agora; `null` quando não há (se a pessoa pode é outra pergunta, só da API). */
  protected readonly decisao = computed<'aprovar-reprovar' | 'confirmar' | null>(() => {
    const e = this.etapa();
    if (e.estado !== 'aguardando-aprovacao') return null;
    if (e.etapa === 'qa' || e.etapa === 'hml') return 'aprovar-reprovar';
    return e.etapa === 'prd' && !e.confirmadaEm ? 'confirmar' : null;
  });
  private readonly motivoOk = computed(() => !this.autoaprovacao() || this.motivoDaDecisao().trim().length >= MOTIVO_MINIMO_DA_APROVACAO);
  protected readonly motivoEmitido = computed(() => (this.autoaprovacao() ? this.motivoDaDecisao().trim() : null));
  protected readonly papelExigido = computed(() => motivoDoBotaoDesativado(this.etapa().etapa));
  protected podeDecidir = (autorizado: boolean): boolean => autorizado && this.motivoOk() && !this.decidindo();
  protected tituloDe = (autorizado: boolean): string | null =>
    !autorizado ? this.papelExigido() : !this.motivoOk() ? `Falta o motivo da autoaprovação (mínimo de ${MOTIVO_MINIMO_DA_APROVACAO} caracteres).` : null;
  protected readonly severidades = SEVERIDADES;
  protected readonly textoDoGate = textoDoGate;
  protected readonly nome = computed(() => nomeDaEtapa(this.etapa().etapa));
  protected readonly rotulo = computed(() => rotuloDaEtapa(this.etapa().estado));
  protected readonly link = computed(() => (urlSegura(this.etapa().pipelineUrl) ? this.etapa().pipelineUrl : null));
  protected falha = falhaTraduzida;
  protected classeDoGate = (g: DecisaoDaEtapa): string => TEXTO_DO_TOM[textoDoGate(g).tom];
}
