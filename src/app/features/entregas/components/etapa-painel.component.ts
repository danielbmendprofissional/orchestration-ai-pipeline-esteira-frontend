import { RouterLink } from '@angular/router';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideBug, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideExternalLink, lucideFlag, lucideLoaderCircle, lucideRocket, lucideRotateCcw, lucideShieldCheck, lucideTriangleAlert, lucideUserCheck, lucideX, lucideBot, lucideBox, lucideFastForward, lucideFilePlus, lucideFlaskConical, lucideLayers, lucideList, lucideMonitor } from '@ng-icons/lucide';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { CARTOES_DE_SEVERIDADE, fonteDaAnalise, legendaDoCartao, cobertosPorSeveridade, resumoDaContagem, rotuloDoVeredito, textoDoGate, classeDaSeveridade, rotuloDaSeveridade } from '../analises.apresentacao';
import type { EstadoDasAnalises, PedidoDoAchado, SeveridadeDoAchado } from '../analises.tipos';
import { ICONE_DA_ETAPA, MOTIVO_DO_REEXECUTAR_DESATIVADO, MOTIVO_MINIMO_DA_APROVACAO, falhaTraduzida, motivoDoBotaoDesativado, estadoDoFlagPorAmbiente, nomeDaEtapa, rotuloDaEtapa, rotuloDoDeploy, urlSegura, type TomDoEstado } from '../entregas.apresentacao';
import type { Entrega, EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { AnalisesAbaComponent } from './analises-aba.component';
import { EstadoPillComponent } from './estado-pill.component';

const PILL_DO_TOM: Record<TomDoEstado, string> = { neutro: '', azul: 'blue', ambar: 'run', verde: 'ok', vermelho: 'bad' };

/**
 * Painel da Etapa aberta: estado, link da pipeline, falha traduzida, quem pulou e por quê, Fatias do Fluxo e, com
 * `Features:E2` (input `analises` preenchido), as abas Visão geral (contadores e gate) e Análises.
 * E3: Aprovar, Reprovar e Confirmar produção, só o que `permissoes` do Fluxo autoriza (o resto fica desativado com o motivo no `title`). Todo texto entra por interpolação (escapado), nunca innerHTML.
 */
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

@Component({
  selector: 'est-etapa-painel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, NgIcon, NgTemplateOutlet, HlmTabsImports, EstadoPillComponent, AnalisesAbaComponent, PaginacaoComponent],
  providers: [provideIcons({ lucideBug, lucideTriangleAlert, lucideBan, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideExternalLink, lucideFlag, lucideLoaderCircle, lucideRocket, lucideRotateCcw, lucideShieldCheck, lucideUserCheck, lucideX, lucideBot, lucideBox, lucideFastForward, lucideFilePlus, lucideFlaskConical, lucideLayers, lucideList, lucideMonitor })],
  template: `
    <section class="panel" id="detalhe" [attr.aria-label]="'Etapa ' + nome()" data-testid="etapa-painel">
      <div class="ph">
        <h3><span class="ib"><ng-icon [name]="icone()" class="i" aria-hidden="true" /></span>{{ nome() }} · {{ fluxo().projeto.nome }}
          @if (etapa().etapa !== 'abertura' && fluxo().sha; as sha) { <span class="mono" style="color:var(--mu)">sha {{ sha.slice(0, 7) }}</span> }
          <est-estado-pill [rotulo]="rotulo()" />
        </h3>
        <button type="button" aria-label="Fechar painel da Etapa" class="x" (click)="fechar.emit()"><ng-icon name="lucideX" class="i" aria-hidden="true" /></button>
      </div>

      @if (analises(); as a) {
        <hlm-tabs [tab]="aba()" (tabActivated)="aba.set($event)">
          <hlm-tabs-list variant="line" class="tabs" aria-label="Seções da Etapa">
            <button hlmTabsTrigger="geral" class="tab"><ng-icon name="lucideList" class="i" aria-hidden="true" />Visão geral</button>
            <button hlmTabsTrigger="analises" class="tab"><ng-icon name="lucideBot" class="i" aria-hidden="true" />Análises</button>
          </hlm-tabs-list>
          <div hlmTabsContent="geral">
            @if (a.gate; as g) {
              <div class="sev">
                @for (s of cartoes; track s.id) {
                  @let cobertosDaqui = cobertos(a.liberados, s.id);
                  @let total = +g.contagem[s.id] + cobertosDaqui;
                  <button type="button" data-testid="contador" class="sv" [style.--c]="s.cor" (click)="aba.set('analises')">
                    <span class="top">{{ s.rotulo }}<ng-icon [name]="s.icone" class="i" [color]="s.cor" aria-hidden="true" /></span>
                    <b [class]="total ? s.classe : ''">{{ total }}</b>
                    <small>{{ legenda(s.id, +g.contagem[s.id], g.decisao, cobertosDaqui) }}</small>
                  </button>
                }
              </div>
            }
            @if (a.liberados.length) {
              <section data-testid="liberados" class="box" style="margin-top:12px" aria-labelledby="col-liberados">
                <h3 id="col-liberados"><ng-icon name="lucideShieldCheck" class="i" aria-hidden="true" />Liberado por Exceção <small>não conta para o bloqueio</small></h3>
                <ul class="divide-y divide-line">
                  @for (l of liberados.visiveis(); track l.excecaoId + l.titulo) {
                    <li data-testid="liberado" class="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                      <span class="text-2xs font-semibold uppercase tracking-wide" [class]="classeSev(l.severidade)">{{ rotuloSev(l.severidade) }}</span>
                      <span class="min-w-0 flex-1 text-fg [overflow-wrap:anywhere]">{{ l.titulo }}@if (+l.achados > 1) { <span class="text-fg-muted"> · {{ l.achados }} achados</span> }</span>
                      <a [routerLink]="['/excecoes', l.excecaoId]" class="text-2xs text-brand-fg underline underline-offset-4 hover:text-fg focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg">ver a exceção</a>
                    </li>
                  }
                </ul>
                @if (a.liberados.length > 5) {
                  <est-paginacao
                    [pagina]="liberados.pagina()"
                    [totalPaginas]="liberados.totalPaginas()"
                    [total]="liberados.total()"
                    [tamanho]="liberados.tamanho()"
                    (irPara)="liberados.irPara($event)"
                    (mudarTamanho)="liberados.mudarTamanho($event)"
                  />
                }
              </section>
            }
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
              (mudarTamanho)="mudarTamanhoDosAchados.emit($event)"
              (tentarDeNovo)="tentarDeNovo.emit()"
              (tentarAchadosDeNovo)="tentarAchadosDeNovo.emit()"
            />
          </div>
        </hlm-tabs>
      } @else {
        <ng-container [ngTemplateOutlet]="detalhes" />
      }
    </section>

    @if (acoesHabilitadas() && decisao(); as d) {
      <div data-testid="acoes-da-decisao" class="barra-acao">
        @if (autoaprovacao()) {
          <div style="width:100%">
            <p class="txt">Você abriu esta Entrega: a decisão fica marcada como autoaprovação e pede um motivo.</p>
            <label for="motivo-da-decisao" class="rotc">Motivo da autoaprovação</label>
            <textarea id="motivo-da-decisao" data-testid="motivo-da-decisao" rows="3" maxlength="2000" class="campo2" [value]="motivoDaDecisao()" (input)="motivoDaDecisao.set($any($event.target).value)"></textarea>
          </div>
          <span data-testid="pill-autoaprovacao" class="pill run"><ng-icon name="lucideUserCheck" class="i" aria-hidden="true" />autoaprovação</span>
        }
        @if (d === 'aprovar-reprovar') {
          <button type="button" data-testid="reprovar" class="btn d" [disabled]="!podeReprovar() || decidindo()" [attr.title]="podeReprovar() ? null : papelExigido()" (click)="abrirReprovar.emit()"><ng-icon name="lucideBan" class="i" aria-hidden="true" />Reprovar</button>
          <button type="button" data-testid="aprovar" class="btn p" [disabled]="!podeDecidir(podeAprovar())" [attr.title]="tituloDe(podeAprovar())" (click)="aprovar.emit(motivoEmitido())"><ng-icon name="lucideCircleCheck" class="i" aria-hidden="true" />Aprovar {{ nome() }}</button>
        } @else {
          <button type="button" data-testid="confirmar-producao" class="btn p" [disabled]="!podeDecidir(podeConfirmar())" [attr.title]="tituloDe(podeConfirmar())" (click)="confirmar.emit(motivoEmitido())"><ng-icon name="lucideRocket" class="i" aria-hidden="true" />Confirmar produção</button>
        }
        @if (erroDaDecisao(); as mensagem) {
          <p data-testid="erro-da-decisao" role="alert" class="faixa bad" style="width:100%">{{ mensagem }}</p>
        }
      </div>
    }
    @if (orquestracaoHabilitada() && reexecutavel()) {
      <div data-testid="acoes-da-reexecucao" class="barra-acao">
        <button type="button" data-testid="reexecutar" class="btn p" [disabled]="!podeReexecutar() || reexecutando()" [attr.title]="podeReexecutar() ? null : motivoDoReexecutar" (click)="abrirReexecutar.emit()"><ng-icon name="lucideRotateCcw" class="i" aria-hidden="true" />Reexecutar</button>
        @if (erroDaReexecucao(); as mensagem) {
          <p data-testid="erro-da-reexecucao" role="alert" class="faixa bad" style="width:100%">{{ mensagem }}</p>
        }
      </div>
    }
    @if (etapa().etapa === 'prd' && etapa().estado === 'aguardando-aprovacao' && producaoBarrada() && podeAceitarEmLote()) {
      <div class="barra-acao">
        <button type="button" data-testid="excecao-para-producao" class="btn g" (click)="aceitarTodos.emit()"><ng-icon name="lucideShieldCheck" class="i" aria-hidden="true" />Abrir exceção para produção</button>
      </div>
    }
    @if (etapa().estado === 'bloqueada' && podeAceitarEmLote()) {
      <div class="barra-acao">
        <button type="button" data-testid="aceitar-todos" class="btn g" (click)="aceitarTodos.emit()"><ng-icon name="lucideShieldCheck" class="i" aria-hidden="true" />Aceitar todos os bloqueantes</button>
      </div>
    }

    <ng-template #detalhes>
      @if (etapa().etapa === 'abertura' && entrega(); as e) {
        <div class="cols">
          <div class="box">
            <h3><ng-icon name="lucideLayers" class="i" aria-hidden="true" />Entrega</h3>
            <dl class="kv">
              <dt>Aberta por</dt><dd>{{ e.abertaPor.nome }}</dd>
              <dt>Tipo</dt><dd><span class="pill" [class.blue]="e.tipo !== 'hotfix'" [class.run]="e.tipo === 'hotfix'">{{ e.tipo === 'hotfix' ? 'Hotfix' : 'Normal' }}</span></dd>
              <dt>Aplicação</dt><dd>{{ e.aplicacao.nome }}</dd>
              <dt>Aberta em</dt><dd>{{ e.abertaEm | date: 'dd/MM/yyyy HH:mm' }}</dd>
            </dl>
          </div>
          <div class="box">
            <h3><ng-icon name="lucideBox" class="i" aria-hidden="true" />Fluxos</h3>
            <dl class="kv">
              @for (f of e.fluxos; track f.id) {
                <dt>{{ f.projeto.nome }}</dt>
                <dd>{{ f.tipoMudanca }}@if (f.versao?.numero ?? f.versao?.prevista; as v) { → {{ v }} @if (!f.versao?.numero) { <span class="pill">prevista</span> } }</dd>
              }
            </dl>
          </div>
        </div>
      }

      <div class="resumo" style="margin-top:12px">
        @if (etapa().etapa !== 'abertura' && fluxo().sha; as sha) {
        <div class="linha"><span class="rot"><ng-icon name="lucideBox" class="i" aria-hidden="true" />Artefato</span><span class="val" data-testid="artefato"><span class="mono">sha {{ sha.slice(0, 8) }}</span> · gerado uma vez e promovido por digest</span></div>
        }
        @if (flags().length) {
        <div class="linha"><span class="rot"><ng-icon name="lucideFlag" class="i" aria-hidden="true" />Flags no {{ nome() }}</span><span class="val" data-testid="flags-do-ambiente">@for (f of flags(); track f.codigo) { <span class="pill" [class]="pill(f.tom)"><span class="mono">{{ f.codigo }}</span> {{ f.texto }}</span> }</span></div>
        }
        @if (verificacoes().length) {
        <div class="linha"><span class="rot"><ng-icon name="lucideBot" class="i" aria-hidden="true" />Análises</span><span class="val" data-testid="verificacoes">@for (v of verificacoes(); track v.id) { <span class="pill" [class]="pill(v.tom)" [attr.title]="v.resumo">{{ v.nome }} · {{ v.veredito }}</span> }</span></div>
        }
        @if (analises(); as a) {
          <div class="linha" data-testid="gate"><span class="rot"><ng-icon name="lucideShieldCheck" class="i" aria-hidden="true" />Gate de segurança</span><span class="val">
            @if (a.gate; as g) {
              <span class="pill" [class]="pill(textoDoGate(g).tom)">{{ textoDoGate(g).texto }}</span>
              <time [attr.datetime]="g.decididaEm">{{ g.decididaEm | date: 'dd/MM/yyyy HH:mm' }}</time>
            } @else if (etapa().etapa === 'prd' && etapa().estado === 'aguardando-aprovacao' && !etapa().confirmadaEm) {
              Sem decisão do gate ainda: ele roda na pipeline de produção, depois da confirmação.
            } @else {
              Sem decisão do gate ainda.
            }
          </span></div>
        }
        @if (etapa().codigoFalha; as codigo) {
        <div class="linha"><span class="rot"><ng-icon name="lucideCircleX" class="i" aria-hidden="true" />Falha</span><span class="val" data-testid="falha"><span class="pill bad">{{ falha(codigo) }}</span></span></div>
        }
        @if (etapa().estado === 'reprovada') {
        <div class="linha"><span class="rot"><ng-icon name="lucideUserCheck" class="i" aria-hidden="true" />Decisão</span><span class="val" data-testid="reprovada">Reprovada por {{ etapa().decididaPor ?? 'não informado' }} @if (etapa().decididaEm; as quando) { em <time [attr.datetime]="quando">{{ quando | date: 'dd/MM/yyyy HH:mm' }}</time> } — {{ etapa().motivoDaDecisao ?? 'sem motivo informado' }}</span></div>
        } @else if (etapa().decididaPor; as quem) {
        <div class="linha"><span class="rot"><ng-icon name="lucideUserCheck" class="i" aria-hidden="true" />Decisão</span><span class="val" data-testid="decisao"><span>Decidida por {{ quem }}@if (etapa().motivoDaDecisao; as motivo) { — {{ motivo }} }</span> @if (etapa().autoaprovacao) { <span data-testid="pill-autoaprovacao-feita" class="pill run"><ng-icon name="lucideUserCheck" class="i" aria-hidden="true" />autoaprovação</span> }</span></div>
        }
        @if (etapa().confirmadaEm; as confirmada) {
        <div class="linha"><span class="rot"><ng-icon name="lucideRocket" class="i" aria-hidden="true" />Produção</span><span class="val" data-testid="confirmada">Produção confirmada em <time [attr.datetime]="confirmada">{{ confirmada | date: 'dd/MM/yyyy HH:mm' }}</time>@if (etapa().estado !== 'concluido') {<span>; aguardando o deploy</span>}.</span></div>
        }
        @if (etapa().pulada; as pulada) {
        <div class="linha"><span class="rot"><ng-icon name="lucideFastForward" class="i" aria-hidden="true" />Atalho</span><span class="val" data-testid="pulada">Pulada por {{ pulada.por ?? 'não informado' }} — {{ pulada.motivo ?? 'sem motivo informado' }}</span></div>
        }
        @if (aplicacaoNoAr(); as url) {
        <div class="linha"><span class="rot"><ng-icon name="lucideMonitor" class="i" aria-hidden="true" />Aplicação</span><span class="val"><a data-testid="aplicacao-link" [href]="url" target="_blank" rel="noopener noreferrer" class="link-aud" style="margin:0">Abrir a aplicação<ng-icon name="lucideExternalLink" class="i" aria-hidden="true" /><span class="sr-only"> (abre em nova aba)</span></a></span></div>
        }
        @if (link(); as url) {
        <div class="linha"><span class="rot"><ng-icon name="lucideExternalLink" class="i" aria-hidden="true" />Pipeline</span><span class="val"><a data-testid="pipeline-link" [href]="url" target="_blank" rel="noopener noreferrer" class="link-aud" style="margin:0">Abrir no GitLab<ng-icon name="lucideExternalLink" class="i" aria-hidden="true" /><span class="sr-only"> (abre em nova aba)</span></a></span></div>
        }
      </div>

      @if (orquestracaoHabilitada() && deploys().length) {
        <div class="sub"><ng-icon name="lucideRocket" class="i" aria-hidden="true" />Deploys por Destino</div>
        <ul data-testid="deploys" class="box">
          @for (d of deploys(); track d.destino) {
            <li data-testid="deploy" class="linha">
              <span class="rot mono">{{ d.destino }}</span>
              <span class="val"><span class="pill" [class]="pill(rotuloDoDeploy(d.estado).tom)"><ng-icon [name]="rotuloDoDeploy(d.estado).icone" class="i" aria-hidden="true" [class.motion-safe:animate-spin]="rotuloDoDeploy(d.estado).gira" />{{ rotuloDoDeploy(d.estado).texto }}</span></span>
            </li>
          }
        </ul>
      }

      <div class="sub"><ng-icon name="lucideList" class="i" aria-hidden="true" />Fatias do Fluxo @if (fluxo().fatias.length) { <span class="n">{{ fluxo().fatias.length }}</span> }</div>
      @if (fluxo().fatias.length) {
        <ul class="box">
          @for (f of fluxo().fatias; track f.codigo) {
            <li data-testid="fatia" class="fs"><div class="l1"><span class="cod">{{ f.codigo }}</span>@if (f.comFlag) { <span class="chip"><ng-icon name="lucideFlag" class="i" aria-hidden="true" />com flag</span> }</div></li>
          }
        </ul>
      } @else {
        <p class="txt">Sem Fatias neste Fluxo.</p>
      }
    </ng-template>
  `,
})
export class EtapaPainelComponent {
  readonly etapa = input.required<EntregaEtapa>();
  readonly fluxo = input.required<EntregaFluxo>();
  /** Só a Abertura usa: os dados da Entrega. */
  readonly entrega = input<Entrega | null>(null);
  protected readonly icone = computed(() => ICONE_DA_ETAPA[this.etapa().etapa] ?? 'lucideList');
  protected pill = (tom: TomDoEstado): string => PILL_DO_TOM[tom];
  /** Estado das Análises; `null` com `Features:E2` desligada ou na Etapa sem Análise (sem abas). */
  protected readonly classeSev = classeDaSeveridade;
  protected readonly rotuloSev = rotuloDaSeveridade;
  readonly analises = input<EstadoDasAnalises | null>(null);
  /** `Features:E2b` ligada e a pessoa pode pedir Exceção / aceitar o lote nesta Aplicação. */
  readonly podePedirExcecao = input(false);
  readonly podeAceitarEmLote = input(false);
  /** A produção foi recusada pelo que o QA achou. */
  readonly producaoBarrada = input(false);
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
  readonly mudarTamanhoDosAchados = output<number>();
  readonly tentarDeNovo = output<void>();
  readonly tentarAchadosDeNovo = output<void>();

  /** Estado de cada flag das Fatias do Fluxo no Ambiente desta Etapa. */
  protected readonly flags = computed(() => {
    const ambiente = this.etapa().etapa;
    if (ambiente === 'abertura') return [];
    return this.fluxo().fatias.filter((f) => f.comFlag).flatMap((fatia) => {
      const estado = estadoDoFlagPorAmbiente(this.fluxo(), fatia).find((x) => x.ambiente === ambiente);
      return estado ? [{ codigo: fatia.codigo, texto: estado.texto.toLowerCase(), tom: estado.tom }] : [];
    });
  });
  /** Uma marca por Análise recebida (agentes, ferramentas e DAST); o detalhe fica na aba Análises. */
  protected readonly verificacoes = computed(() => {
    const a = this.analises();
    if (!a) return [];
    const todas = [...a.doArtefato.map((x) => ({ x, destino: '' })), ...a.doDeploy.flatMap((d) => d.analises.map((x) => ({ x, destino: d.destino })))];
    return todas.map(({ x, destino }) => {
      const veredito = rotuloDoVeredito(x.veredito);
      const fonte = fonteDaAnalise(x.fonte).nome;
      return { id: x.id, nome: destino ? `${fonte} · ${destino}` : fonte, veredito: veredito.texto.toLowerCase(), tom: veredito.tom, resumo: resumoDaContagem(x.contagem) };
    });
  });
  protected readonly aba = signal('geral');
  protected readonly motivoDaDecisao = signal('');
  private readonly permissoes = computed(() => this.fluxo().permissoes ?? null);
  protected readonly autoaprovacao = computed(() => !!this.permissoes()?.seraAutoaprovacao);
  protected readonly podeAprovar = computed(() => !!this.permissoes()?.podeAprovar);
  protected readonly podeReprovar = computed(() => !!this.permissoes()?.podeReprovar);
  /** Falhou, ou o gate barrou antes do deploy: só uma pipeline nova tira a Etapa dali. */
  protected readonly reexecutavel = computed(() => {
    const e = this.etapa();
    return e.estado === 'falhou' || (e.estado === 'bloqueada' && !!e.codigoFalha?.startsWith('gate.'));
  });
  protected readonly podeReexecutar = computed(() => !!this.permissoes()?.podeReexecutar && this.etapa().podeReexecutar !== false);
  protected readonly motivoDoReexecutar = MOTIVO_DO_REEXECUTAR_DESATIVADO;
  protected readonly deploys = computed(() => this.etapa().deploys ?? []);
  protected readonly rotuloDoDeploy = rotuloDoDeploy;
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
  protected readonly papelExigido = computed(() => {
    const antes = this.fluxo().aguardaProjeto;
    if (!antes) return motivoDoBotaoDesativado(this.etapa().etapa);
    return this.etapa().etapa === 'prd' ? `Publique antes o ${antes} em produção.` : `Aprove antes o ${antes} nesta etapa.`;
  });
  protected podeDecidir = (autorizado: boolean): boolean => autorizado && this.motivoOk() && !this.decidindo();
  protected tituloDe = (autorizado: boolean): string | null =>
    !autorizado ? this.papelExigido() : !this.motivoOk() ? `Falta o motivo da autoaprovação (mínimo de ${MOTIVO_MINIMO_DA_APROVACAO} caracteres).` : null;
  protected readonly cartoes = CARTOES_DE_SEVERIDADE;
  protected readonly legenda = legendaDoCartao;
  protected readonly cobertos = cobertosPorSeveridade;
  protected readonly liberados = paginar(computed(() => this.analises()?.liberados ?? []));
  protected readonly textoDoGate = textoDoGate;
  protected readonly nome = computed(() => nomeDaEtapa(this.etapa().etapa));
  protected readonly rotulo = computed(() => rotuloDaEtapa(this.etapa().estado));
  protected readonly aplicacaoNoAr = computed(() => (urlSegura(this.etapa().linkDaAplicacao ?? null) ? this.etapa().linkDaAplicacao : null));
  protected readonly link = computed(() => (urlSegura(this.etapa().pipelineUrl) ? this.etapa().pipelineUrl : null));
  protected falha = falhaTraduzida;
}
