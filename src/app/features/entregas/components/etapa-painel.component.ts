import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideBug, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideExternalLink, lucideFlag, lucideLoader, lucideRocket, lucideRotateCcw, lucideShieldCheck, lucideTriangleAlert, lucideUserCheck, lucideX, lucideBot, lucideBox, lucideFastForward, lucideFilePlus, lucideFlaskConical, lucideLayers, lucideList, lucideMonitor, lucideBookOpen } from '@ng-icons/lucide';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { CARTOES_DE_SEVERIDADE, legendaDoCartao, cobertosPorSeveridade, textoDoGate, classeDaSeveridade, rotuloDaSeveridade } from '../analises.apresentacao';
import type { EstadoDasAnalises, PedidoDoAchado, FiltroDeSeveridade } from '../analises.tipos';
import { ICONE_DA_ETAPA, MOTIVO_DO_REEXECUTAR_DESATIVADO, MOTIVO_MINIMO_DA_APROVACAO, falhaTraduzida, motivoDoBotaoDesativado, estadoDoFlagPorAmbiente, estadoDaEtapaNaTela, nomeDaEtapa, rotuloDaEtapa, rotuloDoDeploy, urlSegura, type TomDoEstado } from '../entregas.apresentacao';
import type { Entrega, EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { AnalisesAbaComponent } from './analises-aba.component';
import { EstadoPillComponent } from './estado-pill.component';

import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
const PILL_DO_TOM: Record<TomDoEstado, string> = { neutro: '', azul: 'blue', ambar: 'run', verde: 'ok', vermelho: 'bad' };

/**
 * Painel da Etapa aberta: estado, link da pipeline, falha traduzida, quem pulou e por quê, Fatias do Fluxo e, com
 * `Features:E2` (input `analises` preenchido), as abas Visão geral (contadores e gate) e Análises.
 * E3: Aprovar, Reprovar e Confirmar produção, só o que `permissoes` do Fluxo autoriza (o resto fica desativado com o motivo no `title`). Todo texto entra por interpolação (escapado), nunca innerHTML.
 */
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

import type { Ordem } from '../../../shared/ui/ordenar/ordenar';

@Component({
  selector: 'est-etapa-painel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdenarColuna, DatePipe, NgIcon, HlmTabsImports, EstadoPillComponent, AnalisesAbaComponent, PaginacaoComponent],
  providers: [provideIcons({ lucideBug, lucideTriangleAlert, lucideBan, lucideCircleCheck, lucideCircleDashed, lucideCircleHelp, lucideCircleX, lucideExternalLink, lucideFlag, lucideLoader, lucideRocket, lucideRotateCcw, lucideShieldCheck, lucideUserCheck, lucideX, lucideBot, lucideBox, lucideFastForward, lucideFilePlus, lucideFlaskConical, lucideLayers, lucideList, lucideMonitor, lucideBookOpen })],
  template: `
    <section class="panel" id="detalhe" [attr.aria-label]="'Etapa ' + nome()" data-testid="etapa-painel">
      <div class="ph">
        <h3><span class="ib"><ng-icon [name]="icone()" class="i" aria-hidden="true" /></span>{{ nome() }} · {{ fluxo().projeto.nome }}
          <est-estado-pill [rotulo]="rotulo()" />
        </h3>
        <div class="ph-dir">
          @if (aplicacaoNoAr(); as url) {
            <a data-testid="aplicacao-link" [href]="url" target="_blank" rel="noopener noreferrer" class="btn g sm"><ng-icon name="lucideMonitor" class="i" aria-hidden="true" />Abrir a aplicação<span class="sr-only"> (abre em nova aba)</span></a>
          }
          @if (documentacao(); as url) {
            <a data-testid="documentacao-link" [href]="url" target="_blank" rel="noopener noreferrer" class="btn g sm"><ng-icon name="lucideBookOpen" class="i" aria-hidden="true" />Abrir a documentação<span class="sr-only"> (abre em nova aba)</span></a>
          }
          @if (link(); as url) {
            @if (etapa().estado === 'falhou' || etapa().estado === 'executando') {
              <button type="button" data-testid="ver-execucao" class="btn g sm" (click)="verExecucao.emit()">{{ etapa().estado === 'falhou' ? 'Ver o erro' : 'Acompanhar' }}</button>
            }
            <a data-testid="pipeline-link" [href]="url" target="_blank" rel="noopener noreferrer" class="btn g sm"><ng-icon name="lucideExternalLink" class="i" aria-hidden="true" />Abrir a pipeline<span class="sr-only"> (abre em nova aba)</span></a>
          }
          <button type="button" aria-label="Fechar painel da Etapa" class="x" (click)="fechar.emit()"><ng-icon name="lucideX" class="i" aria-hidden="true" /></button>
        </div>
      </div>

      @if (etapa().etapa === 'abertura') {
        @if (entrega(); as e) {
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
      } @else {
        <hlm-tabs [tab]="aba()" (tabActivated)="aba.set($event)">
          @if (temAbas()) {
          <hlm-tabs-list variant="line" class="tabs" aria-label="Seções da Etapa">
            <button hlmTabsTrigger="geral" class="tab"><ng-icon name="lucideList" class="i" aria-hidden="true" />Visão geral</button>
            @if (analises()) { <button hlmTabsTrigger="analises" class="tab"><ng-icon name="lucideBot" class="i" aria-hidden="true" />Análises</button> }
            @if (orquestracaoHabilitada()) { <button hlmTabsTrigger="deploy" class="tab"><ng-icon name="lucideRocket" class="i" aria-hidden="true" />Deploy</button> }
            @if (temFlags()) { <button hlmTabsTrigger="flags" class="tab"><ng-icon name="lucideFlag" class="i" aria-hidden="true" />Flags em produção</button> }
            @if (temNotas()) { <button hlmTabsTrigger="notas" class="tab"><ng-icon name="lucideFilePlus" class="i" aria-hidden="true" />Notas de entrega</button> }
          </hlm-tabs-list>
          }

          <div hlmTabsContent="geral">
            @if (analises(); as a) {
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
                <section data-testid="liberados" aria-labelledby="col-liberados">
                  <div class="sub" id="col-liberados"><ng-icon name="lucideShieldCheck" class="i" aria-hidden="true" />Liberado por Exceção</div>
                  <div class="tb">
                    <table aria-label="Liberado por Exceção">
                      <thead><tr><th scope="col" [attr.aria-sort]="ordemLiberados.aria('severidade')"><est-ordenar [sentido]="ordemLiberados.sentido('severidade')" (alternar)="ordemLiberados.por('severidade')">Severidade</est-ordenar></th><th scope="col" [attr.aria-sort]="ordemLiberados.aria('achado')"><est-ordenar [sentido]="ordemLiberados.sentido('achado')" (alternar)="ordemLiberados.por('achado')">Achado</est-ordenar></th><th scope="col">Exceção</th></tr></thead>
                      <tbody>
                        @for (l of liberados.visiveis(); track l.excecaoId + l.titulo) {
                          <tr data-testid="liberado">
                            <td data-l="Severidade"><span class="text-2xs font-semibold uppercase tracking-wide" [class]="classeSev(l.severidade)">{{ rotuloSev(l.severidade) }}</span></td>
                            <td data-l="Achado">{{ l.titulo }}@if (+l.achados > 1) { <span class="text-fg-muted"> · {{ l.achados }} achados</span> }</td>
                            <td data-l="Exceção"><button type="button" data-testid="ver-excecao" class="text-2xs text-brand-fg underline underline-offset-4 hover:text-fg" (click)="verExcecao.emit(l.excecaoId)">ver a exceção</button></td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                  <est-paginacao [pagina]="liberados.pagina()" [totalPaginas]="liberados.totalPaginas()" [total]="liberados.total()" [tamanho]="liberados.tamanho()" (irPara)="liberados.irPara($event)" (mudarTamanho)="liberados.mudarTamanho($event)" />
                </section>
              }
            }

            <dl class="resumo-curto">
              @if (analises(); as a) {
                <dt>Gate</dt>
                <dd data-testid="gate">
                  @if (a.gate; as g) {
                    <span [class]="'stat ' + tomStat(textoDoGate(g).tom)">{{ textoDoGate(g).texto }}</span> · <time [attr.datetime]="g.decididaEm">{{ g.decididaEm | date: 'dd/MM/yyyy HH:mm' }}</time>
                  } @else if (etapa().etapa === 'prd' && etapa().estado === 'aguardando-aprovacao' && !etapa().confirmadaEm) {
                    Sem decisão do gate ainda: ele roda na pipeline de produção, depois da confirmação.
                  } @else {
                    Sem decisão do gate ainda.
                  }
                </dd>
              }
              @if (etapa().codigoFalha; as codigo) { <dt>Falha</dt><dd data-testid="falha"><span class="stat bad">{{ falha(codigo) }}</span></dd> }
              @if (etapa().estado === 'reprovada') {
                <dt>Decisão</dt><dd data-testid="reprovada">Reprovada por {{ etapa().decididaPor ?? 'não informado' }} @if (etapa().decididaEm; as quando) { em <time [attr.datetime]="quando">{{ quando | date: 'dd/MM/yyyy HH:mm' }}</time> } — {{ etapa().motivoDaDecisao ?? 'sem motivo informado' }}</dd>
              } @else if (etapa().decididaPor; as quem) {
                <dt>Decisão</dt><dd data-testid="decisao">Decidida por {{ quem }}@if (etapa().motivoDaDecisao; as motivo) { — {{ motivo }} } @if (etapa().autoaprovacao) { <span data-testid="pill-autoaprovacao-feita" class="text-fg-muted">(autoaprovação)</span> }</dd>
              }
              @if (etapa().confirmadaEm; as confirmada) {
                <dt>Produção</dt><dd data-testid="confirmada">Produção confirmada em <time [attr.datetime]="confirmada">{{ confirmada | date: 'dd/MM/yyyy HH:mm' }}</time>@if (etapa().estado !== 'concluido') {<span>; aguardando o deploy</span>}.</dd>
              }
              @if (etapa().pulada; as pulada) { <dt>Atalho</dt><dd data-testid="pulada">Pulada por {{ pulada.por ?? 'não informado' }} — {{ pulada.motivo ?? 'sem motivo informado' }}</dd> }
              <dt>Fatias</dt>
              <dd data-testid="flags-do-ambiente">{{ resumoDasFatias() }}</dd>
            </dl>
          </div>

          <div hlmTabsContent="analises">
            @if (analises(); as a) {
              <est-analises-aba
                [estado]="a"
                [podePedirExcecao]="podePedirExcecao()"
                (pedirExcecao)="pedirExcecao.emit($event)"
                (abrirAchados)="abrirAchados.emit($event)"
                (verExcecao)="verExcecao.emit($event)"
                (fecharAchados)="fecharAchados.emit()"
                (filtrar)="filtrar.emit($event)"
                (irParaPagina)="irParaPagina.emit($event)"
                [ordemDosAchados]="ordemDosAchados()"
                (ordenarAchados)="ordenarAchados.emit($event)"
                (mudarTamanho)="mudarTamanhoDosAchados.emit($event)"
                (tentarDeNovo)="tentarDeNovo.emit()"
                (tentarAchadosDeNovo)="tentarAchadosDeNovo.emit()"
              />
            }
          </div>

          <div hlmTabsContent="deploy">
            @if (orquestracaoHabilitada() && deploys().length) {
              <div class="tb">
                <table aria-label="Deploys por Destino" data-testid="deploys">
                  <thead><tr><th scope="col" [attr.aria-sort]="ordemDestinos.aria('destino')"><est-ordenar [sentido]="ordemDestinos.sentido('destino')" (alternar)="ordemDestinos.por('destino')">Destino</est-ordenar></th><th scope="col" [attr.aria-sort]="ordemDestinos.aria('situacao')"><est-ordenar [sentido]="ordemDestinos.sentido('situacao')" (alternar)="ordemDestinos.por('situacao')">Situação</est-ordenar></th><th scope="col">Imagem</th></tr></thead>
                  <tbody>
                    @for (d of destinos.visiveis(); track d.destino) {
                      <tr data-testid="deploy">
                        <td data-l="Destino"><span class="mono">{{ d.destino }}</span></td>
                        <td data-l="Situação"><span [class]="'stat ' + tomStat(rotuloDoDeploy(d.estado).tom)"><ng-icon [name]="rotuloDoDeploy(d.estado).icone" class="i" aria-hidden="true" [class.motion-safe:animate-spin]="rotuloDoDeploy(d.estado).gira" />{{ rotuloDoDeploy(d.estado).texto }}</span></td>
                        <td data-l="Imagem"><span class="mono" data-testid="artefato">{{ fluxo().sha ? 'sha ' + fluxo().sha!.slice(0, 8) : '—' }}</span></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <est-paginacao [pagina]="destinos.pagina()" [totalPaginas]="destinos.totalPaginas()" [total]="destinos.total()" [tamanho]="destinos.tamanho()" (irPara)="destinos.irPara($event)" (mudarTamanho)="destinos.mudarTamanho($event)" />
            } @else {
              <p class="txt">{{ etapa().estado === 'nao-iniciado' ? 'Ainda não houve deploy neste ambiente.' : 'Nenhum deploy por Destino registrado.' }}</p>
            }
          </div>

          <div hlmTabsContent="flags"><ng-content select="[aba-flags]" /></div>
          <div hlmTabsContent="notas"><ng-content select="[aba-notas]" /></div>
        </hlm-tabs>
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
  readonly verExecucao = output<void>();
  readonly pedirExcecao = output<PedidoDoAchado>();
  readonly aceitarTodos = output<void>();
  readonly fechar = output<void>();
  readonly abrirAchados = output<string>();
  readonly verExcecao = output<string>();
  readonly fecharAchados = output<void>();
  readonly filtrar = output<FiltroDeSeveridade | undefined>();
  readonly irParaPagina = output<number>();
  readonly ordemDosAchados = input<Ordem | null>(null);
  readonly ordenarAchados = output<string>();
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
  /** Até três Fatias, pelo código; mais que isso, a contagem. */
  protected readonly resumoDasFatias = computed(() => {
    const fatias = this.fluxo().fatias;
    if (!fatias.length) return 'Sem Fatias neste Fluxo.';
    const flags = new Map(this.flags().map((f) => [f.codigo, `flag ${f.texto}`]));
    if (fatias.length <= 3) return fatias.map((f) => `${f.codigo}${f.comFlag ? ', ' + (flags.get(f.codigo) ?? 'com flag') : ''}`).join(' · ');
    return `${fatias.length} Fatias · ${fatias.filter((f) => f.comFlag).length} com flag`;
  });
  /** Só no PRD: o quadro dos flags vem projetado pela página. */
  readonly temFlags = input(false);
  /** Só a Visão geral: sem barra de abas. */
  protected readonly temAbas = computed(() => !!this.analises() || this.orquestracaoHabilitada() || this.temFlags() || this.temNotas());
  /** Só no HML, com as Notas ligadas. */
  readonly temNotas = input(false);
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
  protected readonly ordemLiberados = ordenar(computed(() => this.analises()?.liberados ?? []), {
    severidade: (l) => ['baixa', 'media', 'alta', 'critica'].indexOf(l.severidade),
    achado: (l) => l.titulo,
  });
  /** A ordem de quem abre é a do deploy. */
  protected readonly ordemDestinos = ordenar(computed(() => this.deploys()), { destino: (d) => d.destino, situacao: (d) => d.estado });
  protected readonly liberados = paginar(this.ordemLiberados.linhas);
  protected readonly destinos = paginar(this.ordemDestinos.linhas);
  protected tomStat = (tom: TomDoEstado): string => ({ neutro: 'none', azul: 'run', ambar: 'run', verde: 'ok', vermelho: 'bad' })[tom];
  protected readonly textoDoGate = textoDoGate;
  protected readonly nome = computed(() => nomeDaEtapa(this.etapa().etapa));
  protected readonly rotulo = computed(() => rotuloDaEtapa(estadoDaEtapaNaTela(this.fluxo(), this.etapa().etapa)));
  protected readonly documentacao = computed(() => (urlSegura(this.etapa().linkDaDocumentacao ?? null) ? this.etapa().linkDaDocumentacao : null));
  protected readonly aplicacaoNoAr = computed(() => (urlSegura(this.etapa().linkDaAplicacao ?? null) ? this.etapa().linkDaAplicacao : null));
  protected readonly link = computed(() => (urlSegura(this.etapa().pipelineUrl) ? this.etapa().pipelineUrl : null));
  protected falha = falhaTraduzida;
}
