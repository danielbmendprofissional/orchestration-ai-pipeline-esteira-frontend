import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, OnDestroy, ViewEncapsulation, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AplicacoesApiService } from '../../aplicacoes/aplicacoes-api.service';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBan, lucideBriefcase, lucideCheck, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleX, lucideClock, lucideExternalLink, lucideFastForward, lucideFilePlus, lucideGitBranch, lucideHistory, lucideLayoutGrid, lucideList, lucideLoader, lucideLock, lucideTag, lucideTriangleAlert, lucideUndo2, lucideX } from '@ng-icons/lucide';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregaTempoRealDevComponent } from '../components/tempo-real-dev.component';
import { EstadoPillComponent } from '../components/estado-pill.component';
import { EtapaPainelComponent } from '../components/etapa-painel.component';
import { FluxoFaixaComponent } from '../components/fluxo-faixa.component';
import { RollbackExecucaoComponent } from '../components/rollback-execucao.component';
import { CODIGO_SEM_VERSAO_ANTERIOR, MOTIVO_DO_CANCELAR_DESATIVADO, MOTIVO_DO_DESVINCULAR_DESATIVADO, MOTIVO_DO_ROLLBACK_DESATIVADO, MOTIVO_DO_VOLTAR_DESATIVADO, TEXTO_DA_ENTREGA_SUPERADA, estadoDaEntregaNaTela, motivoDoBotao, rotuloDaEntrega, rotuloDoFlagEmExecucao, rotuloDaEtapa, rotuloDaVez, rotuloDoTempoReal, falhaTraduzida, nomeDaEtapa, focoDoMapa, urlSegura, etapasVisiveis, estadoDaEtapaNaTela, projetosDoAtalho, MOTIVO_DO_ATALHO_DESATIVADO } from '../entregas.apresentacao';
import { AnalisesService } from '../analises.service';
import type { EstadoDasAnalises } from '../analises.tipos';
import { EntregasService } from '../entregas.service';
import { LiberarDepoisGavetaComponent } from '../../fatias/components/liberar-depois-gaveta.component';
import { ExcecaoLoteDialogComponent } from '../components/excecao-lote-dialog.component';
import { AprovacoesDaEntregaService } from '../aprovacoes-da-entrega.service';
import { ReprovarEtapaGavetaComponent } from '../components/reprovar-etapa-gaveta.component';
import { AtalhoGavetaComponent } from '../components/atalho-gaveta.component';
import { SubstituirGavetaComponent } from '../components/substituir-gaveta.component';
import { CancelarGavetaComponent, type PedidoDeCancelamento } from '../components/cancelar-gaveta.component';
import { RollbackGavetaComponent, type AlvoDeProjeto, type PedidoDeRollback } from '../components/rollback-gaveta.component';
import { ReversaoDaEntregaService } from '../reversao-da-entrega.service';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { ExecucaoGavetaComponent, type ExecucaoAberta } from '../components/execucao-gaveta.component';
import { ReexecutarGavetaComponent } from '../components/reexecutar-gaveta.component';
import { OrquestracaoDaEntregaService } from '../orquestracao-da-entrega.service';
import { ExcecoesDaEntregaService } from '../excecoes-da-entrega.service';
import type { OrdemDeLote, PedidoDeExcecao } from '../../excecoes/excecoes.tipos';
import { ExcecaoGavetaComponent } from '../../excecoes/components/excecao-gaveta.component';
import { ExcecoesService } from '../../excecoes/excecoes.service';
import { achadoParaRenovar } from '../../excecoes/excecoes.apresentacao';
import { NotasDoFluxoService } from '../notas.service';
import { NotasDeEntregaComponent } from '../components/notas-de-entrega.component';
import { RollbackHistoricoComponent } from '../components/rollback-historico.component';
import { LiberacaoDaEntregaService } from '../liberacao-da-entrega.service';
import { HotfixesPedidosService } from '../hotfixes-pedidos.service';
import { LiberacaoSecaoComponent, type NotasDaSecao } from '../components/liberacao-secao.component';
import { LiberarGavetaComponent } from '../components/liberar-gaveta.component';
import { ExcluirGavetaComponent, type PedidoDeExcluir } from '../components/excluir-gaveta.component';
import { fatiasExcluiveis } from '../liberacao-secao.apresentacao';
import { DesligarDialogoComponent, type PedidoDeDesligar, type ProjetoLigado } from '../../../shared/ui/desligar/desligar-dialogo.component';
import { LiberacaoAcompanhamentoComponent, type FlagEmAcompanhamento } from '../components/liberacao-acompanhamento.component';
import { fatiasDaLiberacao, flagDaEntrega, flagsEmAplicacao, seraAutoaprovacaoDaLiberacao } from '../liberacao-secao.apresentacao';
import { NotasApiService } from '../notas-api.service';
import type { VisaoDasNotas } from '../notas.tipos';
import { PedirExcecaoGavetaComponent } from '../../excecoes/components/pedir-excecao-gaveta.component';

import { AvisosDaTela } from '../../../shared/ui/avisos/avisos-da-tela';
import { PopComponent } from '../../../shared/ui/avisos/pop.component';
import { SinoDeAvisosComponent } from '../../../shared/ui/avisos/sino-de-avisos.component';
/** Tela da Entrega (E1b): estado no topo, uma faixa por Fluxo, painel da Etapa. Com `Features:E3`, as decisões da Etapa (aprovar, reprovar, confirmar produção). */
const INTERVALO_DA_ESPERA_MS = 3000;

@Component({
  selector: 'est-entrega-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // As regras do protótipo desta tela são globais (`.map`, `.fs`…), prefixadas por `est-entrega-page`; carregam com a rota.
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/entrega.css',
  imports: [RollbackHistoricoComponent, PopComponent, SinoDeAvisosComponent, LiberarDepoisGavetaComponent, DatePipe, NgIcon, RouterLink, EstadoPillComponent, FluxoFaixaComponent, RollbackExecucaoComponent, EtapaPainelComponent, EntregaTempoRealDevComponent, PedirExcecaoGavetaComponent, ExcecaoLoteDialogComponent, ReprovarEtapaGavetaComponent, AtalhoGavetaComponent, SubstituirGavetaComponent, ExecucaoGavetaComponent, ReexecutarGavetaComponent, NotasDeEntregaComponent, LiberacaoSecaoComponent, ExcluirGavetaComponent, LiberarGavetaComponent, DesligarDialogoComponent, LiberacaoAcompanhamentoComponent, CancelarGavetaComponent, RollbackGavetaComponent, ExcecaoGavetaComponent],
  providers: [AvisosDaTela, provideIcons({ lucideBan, lucideBriefcase, lucideCheck, lucideChevronRight, lucideCircleCheck, lucideCircleDashed, lucideCircleX, lucideClock, lucideExternalLink, lucideFastForward, lucideFilePlus, lucideGitBranch, lucideHistory, lucideLayoutGrid, lucideList, lucideLoader, lucideLock, lucideTag, lucideTriangleAlert, lucideUndo2, lucideX })],
  template: `
    <section data-testid="entrega-page">
      @if (entregas.erro() === 'nao-encontrada') {
        <div data-testid="nao-encontrada">
          <h1 class="text-3xl font-semibold tracking-tight text-fg">Entrega não encontrada ou sem acesso</h1>
          <p class="mt-2 text-fg-muted">O endereço não existe, mudou de lugar ou você não tem acesso a esta Aplicação.</p>
          <a routerLink="/" class="mt-4 inline-block text-brand-fg underline underline-offset-4 hover:text-fg">Voltar ao início</a>
        </div>
      } @else if (entregas.erro() === 'falha') {
        <div data-testid="erro" role="alert" class="rounded-xl border border-bad-line bg-bad-soft p-5">
          <h1 class="flex items-center gap-2 text-lg font-semibold text-bad-fg">
            <ng-icon name="lucideTriangleAlert" size="18" aria-hidden="true" />Não foi possível carregar a Entrega
          </h1>
          <p class="mt-1 text-sm text-fg-2">Tente de novo em instantes.</p>
          <button
            type="button"
            data-testid="tentar-de-novo"
            class="mt-3 inline-flex h-8 items-center rounded-md border border-line-strong bg-surface-2 px-3 text-2xs font-semibold text-fg shadow-edge hover:bg-surface-3 focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
            (click)="entregas.tentarDeNovo()"
          >Tentar de novo</button>
        </div>
      } @else if (entregas.entrega(); as e) {
        <div class="crumb"><ng-icon name="lucideLayoutGrid" class="i" aria-hidden="true" /><span data-testid="aplicacao">{{ e.aplicacao.nome }}</span><ng-icon name="lucideChevronRight" class="i" aria-hidden="true" /><a routerLink="/entregas">Entregas</a><ng-icon name="lucideChevronRight" class="i" aria-hidden="true" />{{ e.nome || 'Entrega de ' + e.aplicacao.nome }}</div>
        <header data-testid="cabecalho">
          <div class="head">
            <div class="titulo-e-sino">
            <h1>{{ e.nome || 'Entrega de ' + e.aplicacao.nome }}
              @if (hotfix()) { <span data-testid="marca-hotfix" class="pill run">Hotfix</span> }
              <span data-testid="estado-da-entrega"><span class="sr-only">Estado da Entrega:</span><est-estado-pill [rotulo]="rotulo()" /></span>
            </h1>
              <est-sino-de-avisos />
            </div>
            <div class="acoes-topo">
              @if (linkDoGitLab(); as url) {
                <a data-testid="abrir-no-gitlab" [href]="url" target="_blank" rel="noopener noreferrer" class="btn g"><ng-icon name="lucideExternalLink" class="i" aria-hidden="true" />Abrir no GitLab<span class="sr-only"> (abre em nova aba)</span></a>
              }
              @if (botaoDoAtalho(); as a) {
                <button type="button" data-testid="usar-atalho" class="btn g" [disabled]="!a.pode" [attr.title]="a.pode ? null : motivoDoAtalho" (click)="aprovacoes.abrirAtalho(e.id)"><ng-icon name="lucideFastForward" class="i" aria-hidden="true" />Usar o Atalho</button>
              }
              @if (acoesDaEntrega(); as acoes) {
                <div class="acoes-topo" data-testid="acoes-da-entrega">
                  @if (acoes.cancelar; as c) {
                    <button type="button" data-testid="cancelar-entrega" class="btn d" [disabled]="!c.pode" [attr.title]="c.pode ? null : c.motivo" (click)="abrirCancelarEntrega()"><ng-icon name="lucideBan" class="i" aria-hidden="true" />Cancelar a Entrega</button>
                  }
                  @if (acoes.voltar; as v) {
                    <button type="button" data-testid="voltar-entrega" class="btn d" [disabled]="!v.pode" [attr.title]="v.pode ? null : v.motivo" (click)="abrirVoltarEntrega()"><ng-icon name="lucideUndo2" class="i" aria-hidden="true" />Voltar a Entrega</button>
                  }
                </div>
              }
            </div>
          </div>
          <div class="meta">
            @if (versoes(); as v) { <span data-testid="versoes"><ng-icon name="lucideTag" class="i" aria-hidden="true" /><span class="mono">{{ v }}</span></span> }
            @if (!hotfix()) { <span><ng-icon name="lucideList" class="i" aria-hidden="true" /><span data-testid="total-de-fatias">{{ totalDeFatias() }}</span></span> }
            <span>Aberta por {{ e.abertaPor.nome }} em <time [attr.datetime]="e.abertaEm">{{ e.abertaEm | date: 'dd/MM/yyyy HH:mm' }}</time></span>
            @if (e.vezDe; as vez) { <span data-testid="vez-de">na vez de {{ rotuloDaVez(vez) }}</span> }
            @if (rotuloTempoReal(); as rotulo) {
              <span data-testid="tempo-real" aria-live="polite"><span aria-hidden="true" class="size-1.5 rounded-full" [class]="entregas.estadoTempoReal() === 'ao-vivo' ? 'bg-ok-fg' : 'bg-fg-dim'"></span>{{ rotulo }}</span>
            }
          </div>
        <div class="pops">
          @for (x of liberacao.excluidas(); track x.codigo) {
            <est-pop [chave]="'excluida|' + x.codigo"><div class="faixa cinza" role="status" data-testid="fatia-excluida-aviso"><ng-icon name="lucideCircleCheck" class="i" aria-hidden="true" /><div><strong>Fatia {{ x.codigo }} excluída</strong>@if (x.issue; as url) { <p>A issue de limpeza foi aberta.</p><a class="link-aud" [href]="url" target="_blank" rel="noopener noreferrer">Ver a issue<span class="sr-only"> (abre em nova aba)</span></a> }</div></div></est-pop>
          }
          @for (x of aplicando(); track x.fatia + x.projeto) {
            <est-pop andamento [chave]="'flag|' + x.fatia + '|' + x.projeto"><div class="faixa run" role="status" data-testid="aplicando-flag"><ng-icon name="lucideLoader" class="i spin" aria-hidden="true" /><div><strong>{{ x.ligando ? 'Ligando' : 'Desligando' }} {{ x.fatia }} em produção ({{ x.projeto }})</strong><p>Uma pipeline está aplicando o flag. A tela atualiza sozinha.</p><button type="button" class="btn g sm" data-testid="ver-na-liberacao" (click)="verLiberacao()">Ver na Liberação</button></div></div></est-pop>
          }
          @if (aguardandoGitLab() && !aplicando().length) {
            <est-pop andamento chave="gitlab"><div class="faixa cinza" role="status" data-testid="aguardando-gitlab"><ng-icon name="lucideLoader" class="i spin" aria-hidden="true" /><div><p>Aguardando o GitLab. A tela atualiza sozinha.</p></div></div></est-pop>
          }
          @if (orquestracao.habilitado() && e.estado === 'superada') {
            <est-pop chave="superada"><div class="faixa cinza"><ng-icon name="lucideTriangleAlert" class="i" aria-hidden="true" /><div><p data-testid="entrega-superada">{{ textoDaSuperada }}</p></div></div></est-pop>
          }
          @for (a of alertas(); track a.chave) {
            <est-pop [chave]="a.chave"><div class="faixa bad"><ng-icon [name]="a.icone" class="i" aria-hidden="true" /><div><strong>{{ a.titulo }}</strong><p>{{ a.texto }}</p>@if (a.link; as url) { <a data-testid="alerta-pipeline" class="link-aud" style="margin:0" [href]="url" target="_blank" rel="noopener noreferrer">Abrir a pipeline no GitLab<span class="sr-only"> do {{ a.onde }} (abre em nova aba)</span></a> }</div></div></est-pop>
          }
          @for (f of e.fluxos; track f.id) {
            <est-fluxo-avisos parte="avisos" [fluxo]="f" [orquestracaoHabilitada]="orquestracao.habilitado()" [reversaoHabilitada]="reversao.habilitado()" />
          }
        </div>
        </header>

        @if (hotfix()) {
          <section data-testid="sem-fatias" class="panel" aria-labelledby="t-correcao">
            <p class="txt">Entrega de hotfix, sem Fatias: um Projeto, versão PATCH. Ela conclui quando a produção é confirmada.</p>
            @if (correcao(); as c) {
              <div data-testid="correcao" class="box" style="margin-top:12px">
                <h3 id="t-correcao"><ng-icon name="lucideGitBranch" class="i" aria-hidden="true" />Correção</h3>
                <dl class="kv">
                  <dt>Motivo</dt><dd>{{ c.motivo }}</dd>
                  @if (c.executor) { <dt>Executada por</dt><dd>{{ c.executor }}</dd> }
                  <dt>Issue</dt>
                  <dd>
                    @if (c.linkIssue) { <a data-testid="correcao-issue" class="link-aud" style="margin:0" [href]="c.linkIssue" target="_blank" rel="noopener noreferrer">#{{ c.issue }}</a> }
                    @else { <span data-testid="correcao-issue">#{{ c.issue }}</span> }
                  </dd>
                  @if (c.mr; as mr) {
                    <dt>MR</dt>
                    <dd>
                      @if (mr.link) { <a data-testid="correcao-mr" class="link-aud mono" style="margin:0" [href]="mr.link" target="_blank" rel="noopener noreferrer">!{{ mr.iid }} {{ mr.branch }}</a> }
                      @else { <span data-testid="correcao-mr" class="mono">!{{ mr.iid }} {{ mr.branch }}</span> }
                    </dd>
                  }
                </dl>
              </div>
            }
          </section>
        }

        @if (reversao.habilitado() && e.estado === 'revertida') {
          <est-rollback-historico [fluxos]="e.fluxos" />
        }

        <section class="panel" aria-labelledby="t-etapas" data-testid="mapa-de-etapas">
          <div class="ph"><h2 id="t-etapas"><span class="ib"><ng-icon name="lucideGitBranch" class="i" aria-hidden="true" /></span>Etapas</h2></div>
          <div class="canvas">
            <div class="map" [class.sem-hml]="!colunas().includes('hml')" [style.--n]="e.fluxos.length">
              @if (abertura(); as a) {
                <button type="button" data-testid="abertura-do-mapa" data-etapa="abertura" class="st span" style="grid-column:2" [class.done]="a.rotulo.tom === 'verde'" [class.sel]="abertaDe(a.fluxoId) === 'abertura'" (click)="abrirEtapa(a.fluxoId, 'abertura')">
                  <span class="badge" aria-hidden="true">@if (a.rotulo.tom === 'verde') { <ng-icon name="lucideCheck" /> } @else { <ng-icon name="lucideX" /> }</span>
                  <span class="t">Abertura</span>
                  <span class="ic"><ng-icon name="lucideFilePlus" aria-hidden="true" /></span>
                  <span class="s"><span class="stat" [class.ok]="a.rotulo.tom === 'verde'" [class.none]="a.rotulo.tom !== 'verde'"><ng-icon [name]="a.rotulo.icone" aria-hidden="true" />{{ a.rotulo.texto }}</span></span>
                </button>
              }
              @for (f of e.fluxos; track f.id; let i = $index) {
                <est-fluxo-faixa parte="mapa" [linha]="i + 1" [fluxo]="f" [colunas]="colunas()" [semAbertura]="true" [vez]="e.vezDe ? rotuloDaVez(e.vezDe) : null" [aqui]="foco()?.fluxoId === f.id ? foco()!.etapa : null" [aberta]="abertaDe(f.id)" (abrir)="abrirEtapa(f.id, $event)" [orquestracaoHabilitada]="orquestracao.habilitado()" [reversaoHabilitada]="reversao.habilitado()" />
              }
              @if (cartaoDaLiberacao(); as l) {
                <button type="button" data-testid="liberacao-do-mapa" class="st span" [style.grid-column]="colunas().length + 2" [class]="l.classes" [class.sel]="moduloLiberacao()" [attr.aria-expanded]="moduloLiberacao()" (click)="abrirLiberacao()">
                  <span class="badge" aria-hidden="true">@if (l.classes === 'done') { <ng-icon name="lucideCheck" /> } @else { <ng-icon name="lucideX" /> }</span>
                  <span class="t">Liberação</span>
                  <span class="ic"><ng-icon name="lucideBriefcase" aria-hidden="true" /></span>
                  <span class="s"><span class="stat {{ l.stat }}"><ng-icon [name]="l.stat === 'ok' ? 'lucideCircleCheck' : l.stat === 'run' ? 'lucideClock' : 'lucideCircleDashed'" aria-hidden="true" />{{ l.texto }}</span></span>
                </button>
              }
            </div>
          </div>
          <ul aria-label="Legenda" class="legend rodape">
            @for (f of e.fluxos; track f.id) { <li class="flex items-center gap-1.5"><i class="sw" [style.background]="ehFront(f.projeto.nome) ? 'var(--front)' : 'var(--blue2)'"></i>{{ f.projeto.nome }}</li> }
            <li class="stat ok"><ng-icon name="lucideCircleCheck" class="i" aria-hidden="true" />Concluído</li>
            <li class="stat run"><ng-icon name="lucideClock" class="i" aria-hidden="true" />Aguardando</li>
            <li class="stat bad"><ng-icon name="lucideCircleX" class="i" aria-hidden="true" />Bloqueada ou falhou</li>
            <li class="stat none"><ng-icon name="lucideCircleDashed" class="i" aria-hidden="true" />Não iniciado ou pulada</li>
          </ul>
        </section>

        @if (reversao.habilitado()) {
          @for (f of fluxosEmRollback(); track f.id) {
            <est-rollback-execucao [fluxo]="f" [espera]="esperaDoRollback(f)" />
          }
        }

        @for (p of painel(); track p.chave) {
          <div [attr.data-testid]="'detalhe-' + p.fluxo.id">
            <est-etapa-painel
              [etapa]="p.etapa"
              [entrega]="e"
              [fluxo]="p.fluxo"
              [analises]="estadoDasAnalises()"
              [podePedirExcecao]="excecoes.habilitado() && excecoes.podePedir()"
              [podeAceitarEmLote]="excecoes.habilitado() && excecoes.podeLote()"
              [producaoBarrada]="aprovacoes.producaoBarrada()"
              [acoesHabilitadas]="aprovacoes.habilitado()"
              [decidindo]="aprovacoes.decidindo()"
              [orquestracaoHabilitada]="orquestracao.habilitado()"
              [reexecutando]="orquestracao.enviando()"
              [erroDaReexecucao]="alvoDaReexecucao() || fluxoASubstituir() ? null : orquestracao.erro()"
              (abrirReexecutar)="abrirReexecutar(p.fluxo.id, p.etapa.etapa)"
              (verExecucao)="verExecucaoDaEtapa(e.id, p.fluxo, p.etapa)"
              [erroDaDecisao]="aprovacoes.reprovarAberto() || aprovacoes.atalhoAberto() ? null : aprovacoes.erro()"
              (aprovar)="aprovacoes.aprovar(e.id, p.fluxo.id, p.etapa.etapa, $event)"
              (confirmar)="aprovacoes.confirmar(e.id, p.fluxo.id, $event)"
              (abrirReprovar)="aprovacoes.abrirReprovar(e.id, p.fluxo.id, p.etapa.etapa)"
              (pedirExcecao)="excecoes.abrirPedido({ aplicacao: e.aplicacao, entregaId: e.id, fluxoId: p.fluxo.id }, $event)"
              (aceitarTodos)="excecoes.abrirLote(e.id, p.fluxo.id, p.etapa.etapa)"
              (fechar)="entregas.fecharEtapa()"
              (abrirAchados)="analises.abrirAchados($event)"
              (verExcecao)="abrirExcecao($event)"
              (fecharAchados)="analises.fecharAchados()"
              (filtrar)="analises.filtrarPorSeveridade($event)"
              (irParaPagina)="analises.irParaPagina($event)"
              [ordemDosAchados]="analises.ordemDosAchados()"
              (ordenarAchados)="analises.ordenarAchados($event)"
              (mudarTamanhoDosAchados)="analises.mudarTamanho($event)"
              (tentarDeNovo)="analises.tentarDeNovo()"
              (tentarAchadosDeNovo)="analises.tentarAchadosDeNovo()"
              [temFlags]="p.etapa.etapa === 'prd' && liberacao.habilitado() && !hotfix()"
              [temNotas]="p.etapa.etapa === 'hml' && notas.habilitado()"
            >
              @if (p.etapa.etapa === 'prd' && liberacao.habilitado() && !hotfix()) {
                <est-liberacao-acompanhamento aba-flags [flags]="flagsEmAcompanhamento()" [aplicacaoId]="e.aplicacao.id" [desligaveis]="desligaveis()" (desligar)="abrirDesligar($event)" />
              }
              @if (p.etapa.etapa === 'hml' && notas.habilitado()) {
                <est-notas-de-entrega
                  aba-notas
                  [visao]="notas.visao()"
                  (salvar)="notas.editar($event.codigoFatia, $event.texto, $event.versao)"
                  (regenerar)="notas.regenerar($event)"
                  (gerar)="notas.gerar()"
                  (tentarDeNovo)="notas.tentarDeNovo()"
                />
              }
            </est-etapa-painel>
            <div class="barra-acao">
              @for (f of excluida() ? [] : p.etapa.etapa === 'abertura' ? e.fluxos : [p.fluxo]; track f.id) {
                <est-fluxo-acoes parte="acoes" [attr.data-testid]="'fluxo-' + f.id" [fluxo]="f" [painelDe]="p.etapa.etapa" [orquestracaoHabilitada]="orquestracao.habilitado()" (substituir)="abrirSubstituir(f.id)" [reversaoHabilitada]="reversao.habilitado()" (cancelar)="abrirCancelarFluxo(f.id)" (reverter)="abrirRollbackFluxo(f.id)" (reexecutarRollback)="reversao.reexecutarRollback(e.id, f.id)" />
              }
            </div>
          </div>
        }

        @if (moduloLiberacao()) {
          @if (secaoDaLiberacao()) {
          <est-liberacao-secao
            [entrega]="e"
            [notas]="notasDaSecao()"
            [selecao]="liberacao.selecao()"
            [enviando]="liberacao.enviando()"
            [erro]="liberarAberta() || excluirAberta() || fatiaADesligar() ? null : liberacao.erro()"
            (alternar)="liberacao.alternar($event)"
            [retidos]="liberacao.retidos()"
            (alternarProjeto)="liberacao.alternarProjeto($event.codigo, $event.projetoId, $event.partes)"
            (selecionarTodas)="liberacao.selecionarTodas(e)"
            (liberar)="abrirLiberar()"
            (desligar)="abrirDesligar($event)"
            (ligar)="abrirLigar($event)"
            (excluir)="abrirExcluir()"
            (reexecutar)="liberacao.limparErro(); liberacao.reexecutar(e.id, $event)"
            (reaplicar)="liberacao.limparErro(); liberacao.reaplicar(e.aplicacao.id, $event)"
            (verExecucao)="verExecucaoDaFatia(e.id, $event)"
          />
          } @else {
            <section class="panel" data-testid="liberacao-fechada" aria-labelledby="t-liberacao-fechada">
              <div class="ph"><h2 id="t-liberacao-fechada"><span class="ib"><ng-icon name="lucideBriefcase" class="i" aria-hidden="true" /></span>Liberação</h2></div>
              <p class="txt">A Liberação abre quando a Entrega estiver publicada em produção.</p>
            </section>
          }
        }
        @if (secaoDaLiberacao()) {
          <est-liberar-gaveta
            [aberta]="liberarAberta()"
            [fatias]="fatiasParaLiberar()"
            [soApi]="soApiParaLiberar()"
            [autoaprovacao]="autoaprovacaoDaLiberacao()"
            [enviando]="liberacao.enviando()"
            [erro]="liberarAberta() ? liberacao.erro() : null"
            (confirmar)="liberar(e.id, $event)"
            (cancelar)="fecharLiberar()"
          />
          <est-excluir-gaveta
            [aberta]="excluirAberta()"
            [fatias]="fatiasExcluiveis(e)"
            [enviando]="liberacao.enviando()"
            [erro]="excluirAberta() ? liberacao.erro() : null"
            (confirmado)="excluir(e.aplicacao.id, $event)"
            (cancelar)="fecharExcluir()"
          />
        }
        @if (secaoDaLiberacao()) {
          <est-liberar-depois-gaveta
            [aberta]="!!fatiaALigar()"
            [codigo]="fatiaALigar() ?? ''"
            [religar]="true"
            [repositorios]="[]"
            [pedeMotivo]="autoaprovacaoDaLiberacao() || pedeMotivoParaLigar()"
            [enviando]="liberacao.enviando()"
            [erro]="fatiaALigar() ? liberacao.erro() : null"
            (confirmar)="ligar(e.aplicacao.id, $event)"
            (cancelar)="fecharLigar()"
          />
        }
        @if (liberacao.habilitado()) {
          <est-desligar-dialogo
            [aberto]="!!fatiaADesligar()"
            [fatia]="fatiaADesligar() ?? ''"
            [projetos]="projetosADesligar()"
            [enviando]="liberacao.enviando()"
            [erro]="fatiaADesligar() ? liberacao.erro() : null"
            (confirmar)="desligar(e.aplicacao.id, $event)"
            (cancelar)="fecharDesligar()"
          />
        }
        @if (excecoes.habilitado()) {
          <est-pedir-excecao-gaveta
            [aberta]="!!excecoes.achadoDoPedido()"
            [achado]="excecoes.achadoDoPedido()"
            [enviando]="excecoes.pedindo()"
            [erro]="excecoes.erroDoPedido()"
            (enviar)="excecoes.enviarPedido($event)"
            (cancelar)="excecoes.fecharPedido()"
          />
          <est-excecao-lote-dialog
            [aberta]="excecoes.loteAberto()"
            [pessoas]="pessoasDaAplicacao()"
            [tipos]="excecoes.loteTipos()"
            [etapa]="excecoes.loteEtapa()"
            [carregando]="excecoes.loteCarregando()"
            [erroDosTipos]="excecoes.loteErroDosTipos()"
            [enviando]="excecoes.loteEnviando()"
            [erro]="excecoes.loteErro()"
            (confirmar)="confirmarLote($event)"
            (cancelar)="excecoes.fecharLote()"
          />
        }
        <!-- "ver a exceção" abre por cima da Entrega, sem sair dela -->
        @if (excecoes.habilitado()) {
          <est-excecao-gaveta
            [aberta]="!!excecaoNaGaveta() && !renovando()"
            [detalhe]="gaveta.detalhe()"
            [carregando]="gaveta.carregandoDetalhe()"
            [naoEncontrado]="gaveta.detalheNaoEncontrado()"
            [falhou]="gaveta.falhouDetalhe()"
            [acoes]="gaveta.acoes()"
            [executando]="gaveta.executando()"
            [falhouAcao]="gaveta.falhouAcao()"
            (fechar)="fecharExcecao()"
            (tentarDeNovo)="abrirExcecao(excecaoNaGaveta()!)"
            (aprovar)="decidirExcecao(gaveta.aprovar($event))"
            (reprovar)="decidirExcecao(gaveta.reprovar($event))"
            (revogar)="decidirExcecao(gaveta.revogar($event))"
            (cancelar)="decidirExcecao(gaveta.cancelar())"
            (renovar)="renovando.set(true)"
          />
          <est-pedir-excecao-gaveta
            [aberta]="renovando()"
            [achado]="renovacao()"
            [enviando]="gaveta.pedindo()"
            [erro]="gaveta.erroDoPedido()"
            (enviar)="enviarRenovacao($event)"
            (cancelar)="renovando.set(false)"
          />
        }
        @if (aprovacoes.habilitado()) {
          <est-reprovar-etapa-gaveta
            [aberta]="aprovacoes.reprovarAberto()"
            [etapa]="aprovacoes.etapaDaReprovacao()"
            [enviando]="aprovacoes.decidindo()"
            [erro]="aprovacoes.erro()"
            (enviar)="aprovacoes.reprovar($event)"
            (cancelar)="aprovacoes.fecharReprovar()"
          />
          <est-atalho-gaveta
            [aberta]="aprovacoes.atalhoAberto()"
            [pessoas]="pessoasDaAplicacao()"
            [projetos]="projetosQuePodemPular()"
            [enviando]="aprovacoes.decidindo()"
            [erro]="aprovacoes.atalhoAberto() ? aprovacoes.erro() : null"
            (enviar)="aprovacoes.usarAtalho($event)"
            (cancelar)="aprovacoes.fecharAtalho()"
          />
        }
        @if (orquestracao.habilitado()) {
          <est-substituir-gaveta
            [aberta]="!!fluxoASubstituir()"
            [ocupadoPor]="ocupanteDoSubstituir()"
            [enviando]="orquestracao.enviando()"
            [erro]="fluxoASubstituir() ? orquestracao.erro() : null"
            (enviar)="substituir(e.id, $event)"
            (cancelar)="fecharSubstituir()"
          />
        }
        @if (orquestracao.habilitado()) {
          <est-execucao-gaveta [aberta]="execucaoAberta()" (fechar)="execucaoAberta.set(null)" (reexecutar)="reexecutarDaExecucao($event)" />
          <est-reexecutar-gaveta
            [aberta]="!!alvoDaReexecucao()"
            [etapa]="alvoDaReexecucao()?.etapa ?? null"
            [enviando]="orquestracao.enviando()"
            [erro]="alvoDaReexecucao() ? orquestracao.erro() : null"
            (enviar)="reexecutar(e.id, $event)"
            (cancelar)="fecharReexecutar()"
          />
        }
        @if (reversao.habilitado()) {
          <est-cancelar-gaveta
            [aberta]="!!alvoDoCancelamento()"
            [alvo]="alvoDoCancelamento()?.tipo ?? 'fluxo'"
            [nomeDoFluxo]="fluxoDoCancelamento()?.projeto?.nome ?? null"
            [temOutroFluxoVivo]="temOutroFluxoVivo()"
            [podeDesvincular]="fluxoDoCancelamento()?.permissoes?.podeDesvincular !== false"
            [motivoDeNaoDesvincular]="motivoDeNaoDesvincular()"
            [enviando]="reversao.enviando()"
            [erro]="alvoDoCancelamento() ? reversao.erro() : null"
            (enviar)="cancelarEnviado(e.id, $event)"
            (cancelar)="fecharCancelar()"
          />
          <est-rollback-gaveta
            [aberta]="!!alvoDoRollback()"
            [modo]="alvoDoRollback()?.tipo ?? 'fluxo'"
            [projeto]="fluxoDoRollback()?.projeto?.nome ?? null"
            [versao]="fluxoDoRollback()?.versao?.numero ?? null"
            [shaAlvo]="fluxoDoRollback()?.alvoDoRollback?.sha ?? null"
            [versaoAlvo]="fluxoDoRollback()?.alvoDoRollback?.versao ?? null"
            [alvos]="alvosDaEntrega()"
            [semAlvo]="semAlvoDoRollback()"
            [motivoSemAlvo]="motivoSemAlvoDoRollback()"
            [projetosSemAlvo]="projetosSemAlvoDaEntrega()"
            [fatiasComContract]="fatiasComContractDoRollback()"
            [contractAplicado]="fatiasComContractDoRollback().length > 0 || reversao.codigoDoErro() === 'rollback.contract-aplicado'"
            [ehMor]="reversao.ehMor()"
            [enviando]="reversao.enviando()"
            [erro]="alvoDoRollback() ? reversao.erro() : null"
            (enviar)="rollbackEnviado(e.id, $event)"
            (cancelar)="fecharRollback()"
          />
        }
        @if (comAuditoria) {
          <a data-testid="ver-na-auditoria" [routerLink]="['/auditoria']" [queryParams]="{ objeto: e.id }" class="link-aud"><ng-icon name="lucideHistory" class="i" aria-hidden="true" />ver na auditoria</a>
        }
        <est-entrega-tempo-real-dev [entregaId]="e.id" />
      } @else if (entregas.carregando()) {
        <p data-testid="carregando" role="status" class="text-fg-muted">Carregando a Entrega…</p>
      }
    </section>
  `,
})
export class EntregaPage implements OnDestroy {
  protected readonly entregas = inject(EntregasService);
  private readonly rota = inject(ActivatedRoute);
  /** Só com `Features:X1` ligado a Auditoria existe: senão nada aparece. */
  private readonly flags = inject(FeatureFlagsService);
  protected readonly comAuditoria = this.flags.isEnabled('X1');

  // --- E3c: Entrega de hotfix ---
  private readonly pedidos = inject(HotfixesPedidosService);
  /** A leitura da Entrega diz o tipo; sem Fatias e sem Liberação. */
  protected readonly hotfix = computed(() => this.entregas.entrega()?.tipo === 'hotfix');
  /**
   * Correção da Entrega de hotfix: motivo e issue vêm da leitura da Entrega (valem mesmo concluída, quando a lista de pedidos já não a traz);
   * a lista de pedidos acrescenta executor, link da issue e MR quando o pedido ainda está nela.
   */
  protected readonly correcao = computed(() => {
    const e = this.entregas.entrega();
    if (!e || !this.flags.isEnabled('E3c')) return null;
    const lido = this.pedidos.itens().find((h) => h.entregaId === e.id);
    if (lido) return lido;
    return e.hotfix ? { motivo: e.hotfix.motivo, issue: e.hotfix.issue, executor: null, linkIssue: null, mr: null } : null;
  });
  private readonly efeitoDaCorrecao = effect(() => {
    const e = this.entregas.entrega();
    untracked(() => {
      if (e?.tipo === 'hotfix' && this.flags.isEnabled('E3c')) void this.pedidos.carregar();
    });
  });

  protected readonly rotulo = computed(() => {
    const e = this.entregas.entrega();
    const estado = e ? estadoDaEntregaNaTela(e, this.reversao.habilitado()) : '';
    return (e && estado === 'concluida' ? rotuloDoFlagEmExecucao(flagDaEntrega(e)) : null) ?? rotuloDaEntrega(estado);
  });
  protected readonly textoDaSuperada = TEXTO_DA_ENTREGA_SUPERADA;

  // --- Mapa de etapas e cabeçalho ---
  protected readonly foco = computed(() => focoDoMapa(this.entregas.entrega()?.fluxos ?? []));
  protected readonly versoes = computed(() =>
    (this.entregas.entrega()?.fluxos ?? []).flatMap((f) => {
      const v = f.versao?.numero ?? f.versao?.prevista;
      return v ? [`${f.projeto.nome} ${v}${f.versao?.numero ? '' : ' (prevista)'}`] : [];
    }).join(' · '));
  protected readonly totalDeFatias = computed(() => {
    const n = new Set((this.entregas.entrega()?.fluxos ?? []).flatMap((f) => f.fatias.map((x) => x.codigo))).size;
    return n === 1 ? '1 Fatia' : `${n} Fatias`;
  });
  protected readonly linkDoGitLab = computed(() => {
    const url = this.foco()?.pipelineUrl ?? null;
    return urlSegura(url) ? url : null;
  });
  protected readonly abertura = computed(() => {
    const fluxo = this.entregas.entrega()?.fluxos[0];
    if (!fluxo) return null;
    const rotulo = rotuloDaEtapa(fluxo.etapas.find((x) => x.etapa === 'abertura')?.estado ?? 'nao-iniciado');
    return { fluxoId: fluxo.id, rotulo };
  });
  protected readonly cartaoDaLiberacao = computed(() => {
    const e = this.entregas.entrega();
    if (!e || !this.liberacao.habilitado() || e.tipo === 'hotfix') return null;
    const estados = e.fluxos.flatMap((f) => f.fatias.map((x) => x.liberacao?.estado));
    const flags = e.fluxos.flatMap((f) => f.flagsDeProducao ?? []);
    if (e.estado === 'excluida') return { texto: 'Excluída', classes: 'void', stat: 'none' };
    if (estados.includes('falha-ao-liberar')) return { texto: 'Falhou', classes: 'fail', stat: 'bad' };
    if (estados.includes('liberando')) return { texto: 'Liberando', classes: 'run', stat: 'run' };
    if (flags.some((x) => x.estado === 'aplicando')) return { texto: 'Aplicando', classes: 'run', stat: 'run' };
    if (e.estado === 'publicada-aguardando-liberacao') return { texto: 'Aguardando Liberação', classes: 'run', stat: 'run' };
    if (estados.includes('liberada-em-parte')) return { texto: 'Liberada em parte', classes: 'run', stat: 'run' };
    if (e.estado === 'concluida') return { texto: 'Concluído', classes: 'done', stat: 'ok' };
    return { texto: 'Não iniciado', classes: '', stat: 'none' };
  });
  /** Lista de um ou nenhum: a chave recria o painel ao trocar de Etapa, e o motivo digitado numa não segue para outra. */
  protected readonly painel = computed(() => {
    const aberta = this.entregas.etapaAberta();
    const fluxo = this.entregas.entrega()?.fluxos.find((f) => aberta && f.etapas.includes(aberta));
    return aberta && fluxo ? [{ chave: `${fluxo.id}|${aberta.etapa}`, etapa: aberta, fluxo }] : [];
  });
  /** Abaixo do mapa aparece um módulo por vez: a Etapa aberta ou a Liberação (pelo cartão dela). */
  private readonly vendoLiberacao = signal(false);
  protected readonly moduloLiberacao = computed(() => this.vendoLiberacao() && !this.entregas.etapaAberta());

  protected abrirEtapa(fluxoId: string, etapa: string): void {
    this.vendoLiberacao.set(false);
    this.entregas.abrirEtapa(fluxoId, etapa);
  }

  protected abrirLiberacao(): void {
    this.entregas.fecharEtapa();
    this.vendoLiberacao.set(true);
  }

  /** Abre a Liberação e rola até ela (ela fica no fim da tela). */
  protected verLiberacao(): void {
    this.abrirLiberacao();
    setTimeout(() => document.getElementById('titulo-liberacao')?.scrollIntoView?.({ block: 'start' }));
  }

  private readonly rotaDaEntrega = inject(ActivatedRoute);
  protected readonly aplicando = computed(() => {
    const e = this.entregas.entrega();
    return e && this.liberacao.habilitado() ? flagsEmAplicacao(e) : [];
  });

  /**
   * Ao abrir a tela já vem um módulo: a Liberação se é o que se espera, a produção da Entrega concluída, ou onde a Entrega está.
   * Uma vez por Entrega (fechou, fica fechado).
   */
  private detalheAbertoDe: string | null = null;
  private readonly efeitoDoDetalhe = effect(() => {
    const id = this.entregas.entrega()?.id;
    const foco = this.foco();
    untracked(() => {
      const e = this.entregas.entrega();
      if (!e || !id || this.detalheAbertoDe === id) return;
      this.detalheAbertoDe = id;
      this.vendoLiberacao.set(false);
      // quem veio de ligar ou desligar no Painel de Fatias quer ver a Liberação, mesmo com a Entrega concluída
      if (this.rotaDaEntrega.snapshot?.queryParamMap?.get('ver') === 'liberacao' && this.secaoDaLiberacao()) return this.verLiberacao();
      if (this.entregas.etapaAberta()) return;
      if ((e.estado === 'publicada-aguardando-liberacao' || e.estado === 'excluida') && this.secaoDaLiberacao()) this.vendoLiberacao.set(true);
      else if (foco && e.estado !== 'concluida') this.entregas.abrirEtapa(foco.fluxoId, foco.etapa);
      else if (e.fluxos[0]) this.entregas.abrirEtapa(e.fluxos[0].id, 'prd');
    });
  });
  protected readonly rotuloDaVez = rotuloDaVez;

  /** Quem depende deste Projeto (o front, da API) volta antes; enquanto não termina, este espera. */
  protected esperaDoRollback(fluxo: EntregaFluxo): string | null {
    const antes = this.entregas.entrega()?.fluxos.find((o) => o.dependeDe?.includes(fluxo.projeto.id) && !!o.rollback && o.rollback.estado !== 'concluido');
    return antes?.projeto.nome ?? null;
  }

  // --- espera do GitLab: a API diz; enquanto durar, consulta a cada 3 s além do tempo real ---
  /** Há cartão "Aguardando o GitLab" na tela, mesmo sem a API ter dito: continua consultando até a pipeline começar. */
  private readonly etapaEsperando = computed(() => !!this.entregas.entrega()?.fluxos.some((f) =>
    f.estado !== 'cancelado' && f.estado !== 'superado' && f.etapas.some((e) => estadoDaEtapaNaTela(f, e.etapa) === 'iniciando')));
  protected readonly aguardandoGitLab = computed(() => !!this.entregas.entrega()?.fluxos.some((f) => f.aguardandoGitLab));
  private readonly efeitoDaEspera = effect((aoLimpar) => {
    if (!this.aguardandoGitLab() && !this.aplicando().length && !this.etapaEsperando()) return;
    const consulta = setInterval(() => void this.entregas.acompanharEspera(), INTERVALO_DA_ESPERA_MS);
    aoLimpar(() => clearInterval(consulta));
  });

  // --- "ver a exceção": a gaveta das Exceções, aqui mesmo ---
  protected readonly gaveta = inject(ExcecoesService);
  protected readonly excecaoNaGaveta = signal<string | null>(null);
  protected readonly renovando = signal(false);
  protected readonly renovacao = computed(() => {
    const d = this.gaveta.detalhe();
    return d && this.renovando() ? achadoParaRenovar(d) : null;
  });

  protected abrirExcecao(id: string): void {
    this.renovando.set(false);
    this.excecaoNaGaveta.set(id);
    void this.gaveta.abrir(id);
  }

  protected fecharExcecao(): void {
    this.excecaoNaGaveta.set(null);
    this.renovando.set(false);
    this.gaveta.fechar();
  }

  /** Decidida a Exceção, a Entrega é relida (o que ela libera muda). */
  protected async decidirExcecao(decisao: Promise<boolean>): Promise<void> {
    if (await decisao) await this.entregas.acompanharEspera();
  }

  protected async enviarRenovacao(pedido: PedidoDeExcecao): Promise<void> {
    if (await this.gaveta.pedir(pedido)) this.fecharExcecao();
  }

  /** Exceção aceita: o aviso de produção barrada deixa de valer. */
  protected async confirmarLote(ordem: OrdemDeLote): Promise<void> {
    if (await this.excecoes.confirmarLote(ordem)) this.aprovacoes.limparErro();
  }
  /** Não sobrou Fatia: a tela só conta o que houve, sem botão nenhum. */
  /** Sem Fatia para operar: excluída, ou concluída com rollback em que todas as Fatias foram excluídas depois. */
  protected readonly excluida = computed(() => {
    const e = this.entregas.entrega();
    if (e?.estado !== 'revertida') return e?.estado === 'excluida';
    const fatias = e.fluxos.flatMap((f) => f.fatias);
    return fatias.length > 0 && fatias.every((x) => x.liberacao?.estado === 'excluida');
  });

  // --- Atalho: um botão da Entrega; a gaveta escolhe o que pular em cada Projeto ---
  protected readonly motivoDoAtalho = MOTIVO_DO_ATALHO_DESATIVADO;
  private readonly comAtalho = computed(() => (this.aprovacoes.habilitado() ? projetosDoAtalho(this.entregas.entrega()?.fluxos ?? []) : []));
  protected readonly projetosQuePodemPular = computed(() => this.comAtalho().filter((p) => p.pode));
  /** Nulo = não há o que pular: o botão não aparece. */
  protected readonly botaoDoAtalho = computed(() => (this.comAtalho().length && !this.excluida() ? { pode: this.projetosQuePodemPular().length > 0 } : null));
  protected readonly colunas = computed(() => etapasVisiveis(this.entregas.entrega()?.fluxos ?? []));
  protected readonly ehFront = (nome: string): boolean => /front|web/i.test(nome);
  protected readonly fluxosEmRollback = computed(() => (this.entregas.entrega()?.fluxos ?? []).filter((f) => !!f.rollback));
  /** Faixas do topo para o que travou um Fluxo vivo: gate (Bloqueada) ou erro técnico (Falhou). */
  protected readonly alertas = computed(() =>
    (this.entregas.entrega()?.fluxos ?? []).filter((f) => !f.cancelamento && f.estado !== 'superado' && !f.rollback).flatMap((f) =>
      f.etapas.filter((x) => x.estado === 'bloqueada' || x.estado === 'falhou').map((x) => {
        const gate = x.estado === 'bloqueada';
        const onde = `${nomeDaEtapa(x.etapa)} de ${f.projeto.nome}`;
        return {
          chave: `${f.id}|${x.etapa}`,
          onde,
          link: urlSegura(x.pipelineUrl ?? null) ? x.pipelineUrl : null,
          icone: gate ? 'lucideLock' : 'lucideCircleX',
          titulo: gate ? `O gate de segurança bloqueou o ${onde}` : `Falha no ${onde}`,
          texto: gate ? x.codigoFalha?.startsWith('gate.') ? 'Veja os Achados na Etapa: corrigir ou pedir uma Exceção e depois Reexecutar. O Publicador pode usar o Atalho.' : 'Veja os Achados na Etapa: corrigir, pedir uma Exceção ou, o Publicador, usar o Atalho.' : x.codigoFalha ? falhaTraduzida(x.codigoFalha) : 'Abra a Etapa para ver a pipeline.',
        };
      })));
  protected readonly rotuloTempoReal = computed(() => rotuloDoTempoReal(this.entregas.estadoTempoReal()));

  protected readonly analises = inject(AnalisesService);
  protected readonly excecoes = inject(ExcecoesDaEntregaService);
  protected readonly aprovacoes = inject(AprovacoesDaEntregaService);
  protected readonly orquestracao = inject(OrquestracaoDaEntregaService);
  protected readonly notas = inject(NotasDoFluxoService);
  protected readonly reversao = inject(ReversaoDaEntregaService);

  // --- E6: Cancelar (Fluxo ou Entrega), Rollback e Voltar a Entrega ---
  /** Botões do cabeçalho: nulos quando não cabem (flag desligada, Entrega cancelada ou nada a cancelar/voltar); `pode` e o motivo vêm de `permissoes`. */
  protected readonly acoesDaEntrega = computed(() => {
    const e = this.entregas.entrega();
    if (!e || !this.reversao.habilitado() || ['cancelada', 'excluida'].includes(estadoDaEntregaNaTela(e, true))) return null;
    const vivos = e.fluxos.filter((f) => !f.cancelamento && f.estado !== 'superado');
    const publicados = e.fluxos.some((f) => ['concluido', 'falhou'].includes(f.etapas.find((x) => x.etapa === 'prd')?.estado ?? '') || f.permissoes?.podeVoltarEntrega);
    const comMotivoDeCancelar = e.fluxos.find((f) => f.permissoes?.motivoDeNaoPoder?.['cancelarEntrega']) ?? e.fluxos[0];
    const cancelar = vivos.length > 0 ? { pode: e.fluxos.some((f) => f.permissoes?.podeCancelarEntrega), motivo: motivoDoBotao(comMotivoDeCancelar?.permissoes?.motivoDeNaoPoder, 'cancelarEntrega', MOTIVO_DO_CANCELAR_DESATIVADO) } : null;
    const comMotivo = e.fluxos.find((f) => f.permissoes?.motivoDeNaoPoder?.['voltarEntrega']) ?? e.fluxos[0];
    const voltar = publicados ? { pode: e.fluxos.some((f) => f.permissoes?.podeVoltarEntrega), motivo: motivoDoBotao(comMotivo?.permissoes?.motivoDeNaoPoder, 'voltarEntrega', MOTIVO_DO_VOLTAR_DESATIVADO) } : null;
    return cancelar || voltar ? { cancelar, voltar } : null;
  });

  protected readonly alvoDoCancelamento = signal<{ tipo: 'fluxo' | 'entrega'; fluxoId: string | null } | null>(null);
  protected readonly fluxoDoCancelamento = computed(() => this.entregas.entrega()?.fluxos.find((f) => f.id === this.alvoDoCancelamento()?.fluxoId) ?? null);
  protected readonly motivoDeNaoDesvincular = computed(() => {
    const p = this.fluxoDoCancelamento()?.permissoes;
    if (p?.podeDesvincular !== false) return null;
    // Sem código: o texto de dependência padrão da gaveta; com código, o texto do código (nunca o de dependência por engano).
    return p.motivoDeNaoPoder?.['desvincular'] ? motivoDoBotao(p.motivoDeNaoPoder, 'desvincular', MOTIVO_DO_DESVINCULAR_DESATIVADO) : null;
  });
  protected readonly temOutroFluxoVivo = computed(() => {
    const alvo = this.alvoDoCancelamento();
    return !!alvo?.fluxoId && !!this.entregas.entrega()?.fluxos.some((f) => f.id !== alvo.fluxoId && !f.cancelamento && f.estado !== 'superado');
  });
  protected readonly alvoDoRollback = signal<{ tipo: 'fluxo' | 'entrega'; fluxoId: string | null } | null>(null);
  protected readonly fluxoDoRollback = computed(() => this.entregas.entrega()?.fluxos.find((f) => f.id === this.alvoDoRollback()?.fluxoId) ?? null);
  /** Fluxos que o Voltar a Entrega considera, como a API: vivo (não cancelado/Superado), não revertido e com prd concluído; o Projeto da própria Esteira fica de fora (a API o ignora). */
  private readonly fluxosVoltaveis = computed(() =>
    (this.entregas.entrega()?.fluxos ?? []).filter((f) => !f.cancelamento && f.estado !== 'superado' && !f.rollback
      && f.permissoes?.motivoDeNaoPoder?.['reverter'] !== 'rollback.projeto-da-esteira'
      && f.etapas.find((x) => x.etapa === 'prd')?.estado === 'concluido'));
  /** Voltar a Entrega: o alvo de cada Fluxo que a leitura diz para onde volta. */
  protected readonly alvosDaEntrega = computed<AlvoDeProjeto[]>(() =>
    this.fluxosVoltaveis().flatMap((f) => (f.alvoDoRollback ? [{ projeto: f.projeto?.nome ?? f.id, sha: f.alvoDoRollback.sha, versao: f.alvoDoRollback.versao }] : [])));
  /** Voltar a Entrega: Fluxos publicados sem `alvoDoRollback` (a API recusa a decisão inteira se houver algum). */
  private readonly fluxosPublicadosSemAlvo = computed(() => this.fluxosVoltaveis().filter((f) => !f.alvoDoRollback));
  protected readonly projetosSemAlvoDaEntrega = computed(() =>
    (this.alvoDoRollback()?.tipo === 'entrega' ? this.fluxosPublicadosSemAlvo() : []).map((f) => f.projeto?.nome ?? f.id));
  protected readonly semAlvoDoRollback = computed(() => (this.alvoDoRollback()?.tipo === 'entrega'
    ? this.alvosDaEntrega().length === 0 || this.fluxosPublicadosSemAlvo().length > 0
    : !this.fluxoDoRollback()?.alvoDoRollback));
  /** Motivo de não haver alvo: o texto do código da API; nulo (texto padrão "não há versão anterior") sem código ou com `rollback.sem-versao-anterior`. */
  protected readonly motivoSemAlvoDoRollback = computed(() => {
    const entrega = this.alvoDoRollback()?.tipo === 'entrega';
    const p = (entrega ? this.fluxosPublicadosSemAlvo()[0] : this.fluxoDoRollback())?.permissoes?.motivoDeNaoPoder;
    const codigo = (entrega ? p?.['voltarEntrega'] ?? p?.['reverter'] : p?.['reverter']) ?? null;
    return !codigo || codigo === CODIGO_SEM_VERSAO_ANTERIOR ? null : motivoDoBotao(p, entrega && p?.['voltarEntrega'] ? 'voltarEntrega' : 'reverter', MOTIVO_DO_ROLLBACK_DESATIVADO);
  });
  protected readonly fatiasComContractDoRollback = computed(() => {
    const alvo = this.alvoDoRollback();
    const fluxos = alvo?.tipo === 'entrega' ? this.fluxosVoltaveis() : (this.entregas.entrega()?.fluxos.filter((f) => f.id === alvo?.fluxoId) ?? []);
    return fluxos.flatMap((f) => f.fatias.filter((x) => x.comContract).map((x) => x.codigo));
  });

  protected abrirCancelarFluxo(fluxoId: string): void {
    this.reversao.limparErro();
    this.alvoDoCancelamento.set({ tipo: 'fluxo', fluxoId });
  }

  protected abrirCancelarEntrega(): void {
    this.reversao.limparErro();
    this.alvoDoCancelamento.set({ tipo: 'entrega', fluxoId: null });
  }

  protected fecharCancelar(): void {
    this.alvoDoCancelamento.set(null);
    this.reversao.limparErro();
  }

  protected async cancelarEnviado(entregaId: string, pedido: PedidoDeCancelamento): Promise<void> {
    const alvo = this.alvoDoCancelamento();
    if (!alvo) return;
    const feito = alvo.tipo === 'entrega' || !alvo.fluxoId
      ? await this.reversao.cancelarEntrega(entregaId, { destino: pedido.destino, motivo: pedido.motivo })
      : await this.reversao.cancelarFluxo(entregaId, alvo.fluxoId, pedido);
    if (feito) this.fecharCancelar();
  }

  protected abrirRollbackFluxo(fluxoId: string): void {
    this.reversao.limparErro();
    this.alvoDoRollback.set({ tipo: 'fluxo', fluxoId });
  }

  protected abrirVoltarEntrega(): void {
    this.reversao.limparErro();
    this.alvoDoRollback.set({ tipo: 'entrega', fluxoId: null });
  }

  protected fecharRollback(): void {
    this.alvoDoRollback.set(null);
    this.reversao.limparErro();
  }

  protected async rollbackEnviado(entregaId: string, pedido: PedidoDeRollback): Promise<void> {
    const alvo = this.alvoDoRollback();
    if (!alvo) return;
    const feito = alvo.tipo === 'entrega' || !alvo.fluxoId
      ? await this.reversao.voltarEntrega(entregaId, pedido)
      : await this.reversao.reverter(entregaId, alvo.fluxoId, pedido);
    if (feito) this.fecharRollback();
  }

  protected readonly liberacao = inject(LiberacaoDaEntregaService);
  private readonly injector = inject(Injector);
  private readonly aplicacoesApi = inject(AplicacoesApiService);
  /** Quem tem papel na aplicação, para sugerir em "Quem ordenou". Falhar não trava nada: o nome pode ser digitado. */
  protected readonly pessoasDaAplicacao = signal<string[]>([]);
  private readonly efeitoDasPessoas = effect(() => {
    const id = this.entregas.entrega()?.aplicacao.id;
    if (!id || !(this.aprovacoes.atalhoAberto() || this.excecoes.loteAberto())) return;
    this.aplicacoesApi.obter(id).then(
      (a) => this.pessoasDaAplicacao.set([...new Set((a?.papeis ?? []).map((x) => x.nome || x.email || x.usuario || '').filter(Boolean))].sort()),
      () => this.pessoasDaAplicacao.set([]),
    );
  });

  /** Seção Liberação (E7c): só com a flag e quando a Entrega está publicada/concluída ou a leitura traz `liberacao`. */
  protected readonly secaoDaLiberacao = computed(() => {
    const e = this.entregas.entrega();
    if (!e || !this.liberacao.habilitado() || e.tipo === 'hotfix') return false;
    return e.estado === 'publicada-aguardando-liberacao' || e.estado === 'concluida' || e.estado === 'excluida' || e.fluxos.some((f) => f.fatias.some((x) => !!x.liberacao));
  });
  protected readonly liberarAberta = signal(false);
  protected readonly fatiaADesligar = signal<string | null>(null);
  protected readonly autoaprovacaoDaLiberacao = computed(() => {
    const e = this.entregas.entrega();
    return !!e && seraAutoaprovacaoDaLiberacao(e);
  });
  /** Fatias marcadas, na ordem da Entrega. */
  protected readonly fatiasParaLiberar = computed(() => {
    const e = this.entregas.entrega();
    const marcadas = this.liberacao.selecao();
    return e ? fatiasDaLiberacao(e).filter((f) => f.situacao === 'marcavel' && marcadas.includes(f.codigo)).map((f) => f.codigo) : [];
  });

  /** Notas de cada Fluxo vivo, em leitura (com E5 ligada); a chave é string para a recarga da Entrega não refazer a leitura. */
  protected readonly notasDaSecao = signal<NotasDaSecao[]>([]);
  private readonly alvoDasNotasDaSecao = computed(() => {
    const e = this.entregas.entrega();
    if (!e || !this.secaoDaLiberacao() || !this.notas.habilitado()) return null;
    return `${e.id}|${e.fluxos.filter((f) => f.estado !== 'superado').map((f) => f.id).join(',')}`;
  });
  private consultaDasNotas = 0;
  private readonly efeitoDasNotasDaSecao = effect(() => {
    const alvo = this.alvoDasNotasDaSecao();
    untracked(() => void this.carregarNotasDaSecao(alvo));
  });

  private async carregarNotasDaSecao(alvo: string | null): Promise<void> {
    const minha = ++this.consultaDasNotas;
    if (!alvo) return void this.notasDaSecao.set([]);
    const [entregaId, ids] = alvo.split('|');
    const api = this.injector.get(NotasApiService);
    const visao = (dados: VisaoDasNotas['dados'], erro: string | null): VisaoDasNotas => ({ dados, carregando: false, erro, ocupado: false, erroDaAcao: null, aviso: null });
    const lidas = await Promise.all(ids.split(',').filter(Boolean).map(async (fluxoId): Promise<NotasDaSecao> => {
      try {
        return { fluxoId, visao: visao(await api.obter(entregaId, fluxoId), null) };
      } catch {
        return { fluxoId, visao: visao(null, 'Não foi possível carregar as Notas de entrega.') };
      }
    }));
    if (minha === this.consultaDasNotas) this.notasDaSecao.set(lidas);
  }

  protected readonly soApiParaLiberar = computed(() => this.liberacao.retidos().map((r) => r.fatia));
  /** Onde o flag da Fatia do pop-up está ligado. */
  protected readonly projetosADesligar = computed<ProjetoLigado[]>(() => {
    const codigo = this.fatiaADesligar();
    return (this.entregas.entrega()?.fluxos ?? [])
      .filter((f) => (f.flagsDeProducao ?? []).some((x) => x.fatia === codigo && x.ligado))
      .map((f) => ({ id: f.projeto.id, nome: f.projeto.nome, stack: this.ehFront(f.projeto.nome) ? 'front' : 'api' }));
  });
  protected readonly flagsEmAcompanhamento = computed<FlagEmAcompanhamento[]>(() =>
    (this.entregas.entrega()?.fluxos ?? []).flatMap((f) =>
      (f.flagsDeProducao ?? []).map((x) => ({ fatia: x.fatia, projeto: f.projeto.nome, ligado: x.ligado, estado: x.estado, pipeline: urlSegura(x.pipelineUrl ?? null) ? x.pipelineUrl! : null }))));

  /** Fatias cujo flag a pessoa pode desligar (permissão que a API informou). */
  protected readonly desligaveis = computed(() => {
    const e = this.entregas.entrega();
    return e ? fatiasDaLiberacao(e).filter((f) => f.podeDesligar).map((f) => f.codigo) : [];
  });

  protected abrirLiberar(): void {
    this.liberacao.limparErro();
    this.liberarAberta.set(true);
  }

  protected fecharLiberar(): void {
    this.liberarAberta.set(false);
    this.liberacao.limparErro();
  }

  protected async liberar(entregaId: string, motivo: string | null): Promise<void> {
    if (await this.liberacao.liberar(entregaId, this.fatiasParaLiberar(), motivo)) this.fecharLiberar();
  }

  protected readonly excluirAberta = signal(false);
  protected readonly fatiasExcluiveis = fatiasExcluiveis;

  protected abrirExcluir(): void {
    this.liberacao.limparErro();
    this.excluirAberta.set(true);
  }

  protected fecharExcluir(): void {
    this.excluirAberta.set(false);
    this.liberacao.limparErro();
  }

  protected async excluir(aplicacaoId: string, pedido: PedidoDeExcluir): Promise<void> {
    if (await this.liberacao.excluir(aplicacaoId, pedido.fatias, pedido.motivo)) this.fecharExcluir();
  }

  protected abrirDesligar(codigo: string): void {
    this.liberacao.limparErro();
    this.fatiaADesligar.set(codigo);
  }

  protected readonly fatiaALigar = signal<string | null>(null);
  protected readonly pedeMotivoParaLigar = signal(false);

  protected abrirLigar(codigo: string): void {
    this.liberacao.limparErro();
    this.pedeMotivoParaLigar.set(false);
    this.fatiaALigar.set(codigo);
  }

  protected fecharLigar(): void {
    this.fatiaALigar.set(null);
    this.liberacao.limparErro();
  }

  protected async ligar(aplicacaoId: string, motivo: string | null): Promise<void> {
    const codigo = this.fatiaALigar();
    if (!codigo) return;
    const recusa = await this.liberacao.ligar(aplicacaoId, codigo, motivo);
    if (recusa === null) this.fecharLigar();
    else if (recusa === 'liberacao.motivo-invalido' || recusa === 'aprovacao.quem-abriu-nao-decide') this.pedeMotivoParaLigar.set(true);
  }

  protected fecharDesligar(): void {
    this.fatiaADesligar.set(null);
    this.liberacao.limparErro();
  }

  protected async desligar(aplicacaoId: string, pedido: PedidoDeDesligar): Promise<void> {
    const codigo = this.fatiaADesligar();
    if (!codigo) return;
    // Parte dos Projetos: um comando por Projeto; parou no primeiro recusado, o pop-up fica com o erro.
    for (const projeto of pedido.projetos ?? [null])
      if (!(await this.liberacao.desligar(aplicacaoId, codigo, pedido.motivo, projeto))) return;
    this.fecharDesligar();
  }

  /** Fluxo em fila cuja gaveta de Substituir está aberta. */
  protected readonly fluxoASubstituir = signal<string | null>(null);
  protected readonly ocupanteDoSubstituir = computed(() => this.entregas.entrega()?.fluxos.find((f) => f.id === this.fluxoASubstituir())?.ocupadoPor ?? null);

  /** Chave da Etapa que tem Análises em tela (Abertura não tem); string, então a recarga da Entrega não a reabre. */
  private readonly alvoDasAnalises = computed(() => {
    const e = this.entregas.entrega();
    const aberta = this.entregas.etapaAberta();
    const fluxo = e?.fluxos.find((f) => aberta && f.etapas.includes(aberta));
    return e && aberta && fluxo && aberta.etapa !== 'abertura' ? `${e.id}|${fluxo.id}|${aberta.etapa}` : null;
  });

  /** Fluxo com a Etapa hml aberta (E5, Notas de entrega); string, então a recarga da Entrega não reabre. */
  private readonly alvoDasNotas = computed(() => {
    const e = this.entregas.entrega();
    const aberta = this.entregas.etapaAberta();
    const fluxo = e?.fluxos.find((f) => aberta && f.etapas.includes(aberta));
    return this.notas.habilitado() && e && fluxo && aberta?.etapa === 'hml' ? `${e.id}|${fluxo.id}` : null;
  });

  /** `null` com `Features:E2` desligada ou numa Etapa sem Análise: o painel não mostra abas. */
  protected readonly estadoDasAnalises = computed<EstadoDasAnalises | null>(() => {
    if (!this.analises.habilitado() || !this.alvoDasAnalises()) return null;
    return {
      gate: this.analises.gate(), liberados: this.analises.liberados(), doArtefato: this.analises.doArtefato(), doDeploy: this.analises.doDeploy(),
      carregando: this.analises.carregando(), erro: this.analises.erro(), vazio: this.analises.vazio(),
      analiseAberta: this.analises.analiseAberta(), severidade: this.analises.severidade(), achados: this.analises.achados(),
      achadosCarregando: this.analises.achadosCarregando(), achadosErro: this.analises.achadosErro(),
    };
  });

  constructor() {
    this.rota.paramMap.subscribe((p) => {
      const id = p.get('id');
      this.fecharExcecao();
      if (id) void this.entregas.acompanhar(id);
    });
    effect(() => {
      const aplicacaoId = this.entregas.entrega()?.aplicacao.id;
      untracked(() => {
        if (aplicacaoId) void this.excecoes.carregarPermissoes(aplicacaoId);
      });
    });
    effect(() => {
      const alvo = this.alvoDasAnalises();
      untracked(() => {
        if (!alvo) return this.analises.fechar();
        const [entregaId, fluxoId, etapa] = alvo.split('|');
        void this.analises.abrir(entregaId, fluxoId, etapa);
      });
    });
  }

  // (effect das Notas, E5)
  private readonly efeitoDasNotas = effect(() => {
    const alvo = this.alvoDasNotas();
    untracked(() => {
      if (!alvo) return this.notas.fechar();
      const [entregaId, fluxoId] = alvo.split('|');
      void this.notas.abrir(entregaId, fluxoId);
    });
  });

  protected abrirSubstituir(fluxoId: string): void {
    this.orquestracao.limparErro();
    this.fluxoASubstituir.set(fluxoId);
  }

  protected fecharSubstituir(): void {
    this.fluxoASubstituir.set(null);
    this.orquestracao.limparErro();
  }

  /** Etapa que falhou cuja confirmação de Reexecutar está aberta. */
  protected readonly alvoDaReexecucao = signal<{ fluxoId: string; etapa: string } | null>(null);

  protected readonly execucaoAberta = signal<ExecucaoAberta | null>(null);

  protected verExecucaoDaEtapa(entregaId: string, fluxo: EntregaFluxo, etapa: EntregaEtapa): void {
    this.execucaoAberta.set({
      entregaId, fluxoId: fluxo.id, etapa: etapa.etapa,
      titulo: `${nomeDaEtapa(etapa.etapa)} de ${fluxo.projeto.nome}`, subtitulo: 'O que a pipeline desta Etapa fez.',
      pipelineUrl: urlSegura(etapa.pipelineUrl) ? etapa.pipelineUrl : null,
      podeReexecutar: etapa.estado === 'falhou' && this.orquestracao.habilitado() && !!fluxo.permissoes?.podeReexecutar && etapa.podeReexecutar !== false,
    });
  }

  protected verExecucaoDaFatia(entregaId: string, f: { codigo: string; fluxoId: string; projeto: string; url: string; podeReexecutar: boolean }): void {
    this.execucaoAberta.set({
      entregaId, fluxoId: f.fluxoId, fatia: f.codigo,
      titulo: `Flag da Fatia ${f.codigo} em ${f.projeto}`, subtitulo: 'O que a pipeline em produção fez.',
      pipelineUrl: f.url, podeReexecutar: f.podeReexecutar,
    });
  }

  protected reexecutarDaExecucao(alvo: ExecucaoAberta): void {
    this.execucaoAberta.set(null);
    if (alvo.fatia) {
      this.liberacao.limparErro();
      void this.liberacao.reexecutar(alvo.entregaId, alvo.fatia);
    } else if (alvo.etapa) {
      this.abrirReexecutar(alvo.fluxoId, alvo.etapa);
    }
  }

  protected abrirReexecutar(fluxoId: string, etapa: string): void {
    this.orquestracao.limparErro();
    this.alvoDaReexecucao.set({ fluxoId, etapa });
  }

  protected fecharReexecutar(): void {
    this.alvoDaReexecucao.set(null);
    this.orquestracao.limparErro();
  }

  protected async reexecutar(entregaId: string, reconstruir: boolean): Promise<void> {
    const alvo = this.alvoDaReexecucao();
    if (!alvo) return;
    if (await this.orquestracao.reexecutar(entregaId, alvo.fluxoId, alvo.etapa, reconstruir)) this.fecharReexecutar();
  }

  protected async substituir(entregaId: string, motivo: string): Promise<void> {
    const fluxoId = this.fluxoASubstituir();
    if (!fluxoId) return;
    if (await this.orquestracao.substituir(entregaId, fluxoId, motivo)) this.fecharSubstituir();
  }

  ngOnDestroy(): void {
    this.fecharExcecao();
    this.aprovacoes.limparErro();
    this.entregas.parar();
    this.analises.fechar();
    this.notas.fechar();
    this.excecoes.fecharPedido();
    this.excecoes.fecharLote();
    this.aprovacoes.fecharReprovar();
    this.aprovacoes.fecharAtalho();
    this.fecharSubstituir();
    this.fecharReexecutar();
    this.fecharCancelar();
    this.fecharRollback();
    this.fecharLiberar();
    this.fecharDesligar();
    this.liberacao.limpar();
  }

  /** Etapa aberta deste Fluxo (a Etapa aberta é um objeto da Entrega atual, então a busca por referência acha o Fluxo dono). */
  protected abertaDe(fluxoId: string): string | null {
    const aberta = this.entregas.etapaAberta();
    const fluxo = this.entregas.entrega()?.fluxos.find((f) => f.id === fluxoId);
    return aberta && fluxo?.etapas.includes(aberta) ? aberta.etapa : null;
  }
}
