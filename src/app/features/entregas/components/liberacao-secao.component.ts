import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowRight, lucideBriefcase, lucideCircleCheck, lucideCircleHelp, lucideCircleX, lucideClock, lucideLayers, lucideLoader, lucideLock, lucideMinus,
  lucidePower, lucideRocket, lucideRotateCcw, lucideToggleLeft, lucideToggleRight, lucideTrash2, lucideTriangleAlert,
} from '@ng-icons/lucide';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import type { RotuloDeEstado, TomDoEstado } from '../entregas.apresentacao';
import {
  MOTIVO_DA_FATIA_EM_DOIS_FLUXOS, MOTIVO_DE_DESLIGAR_DESATIVADO, MOTIVO_DE_REAPLICAR_DESATIVADO, MOTIVO_DE_REEXECUTAR_DESATIVADO,
  MOTIVO_DO_LIBERAR_DESATIVADO, fatiasDaLiberacao, flagDaEntrega, motivoDeNaoExcluir, podeLiberar, podemFicarParaDepois, rotuloDaLiberacao,
  type FatiaDaLiberacao, type ParteDaFatia, enderecosDaProducao
} from '../liberacao-secao.apresentacao';
import type { Entrega } from '../entregas.tipos';
import type { VisaoDasNotas } from '../notas.tipos';
import { NotasDeEntregaComponent } from './notas-de-entrega.component';

/** Notas de um Fluxo, para a seção (o estado vem de quem monta: a seção não injeta serviço). */
import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
export interface NotasDaSecao {
  fluxoId: string;
  visao: VisaoDasNotas;
}
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';

/**
 * Seção Liberação da Entrega (E7c), só apresentação: Notas em leitura, Fatias com caixa, ordem API → front e a ação de liberar.
 * A tela só se apoia em `liberacao.estado`, `semFlag`, no estado dos Fluxos e em `permissoes`; a trava de dependência e a ordem
 * real são da API. Texto de pessoa e de pipeline entra só por interpolação (escape).
 */
@Component({
  selector: 'est-liberacao-secao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, OrdenarColuna, NgIcon, HlmTabsImports, NotasDeEntregaComponent, PaginacaoComponent],
  providers: [
    provideIcons({
      lucideArrowRight, lucideBriefcase, lucideCircleCheck, lucideCircleHelp, lucideCircleX, lucideClock, lucideLayers, lucideLoader, lucideLock, lucideMinus,
      lucidePower, lucideRocket, lucideRotateCcw, lucideToggleLeft, lucideToggleRight, lucideTrash2, lucideTriangleAlert,
    }),
  ],
  template: `
    <section class="panel" aria-labelledby="titulo-liberacao" data-testid="liberacao-secao">
      <div class="ph">
        <h2 id="titulo-liberacao"><span class="ib"><ng-icon name="lucideBriefcase" class="i" aria-hidden="true" /></span>Liberação</h2>
        @for (e of enderecos(); track e.url) {
          <a data-testid="liberacao-abrir-aplicacao" class="btn g sm" [href]="e.url" target="_blank" rel="noopener noreferrer">Abrir a aplicação{{ enderecos().length > 1 ? ' (' + e.projeto + ')' : '' }} ↗<span class="sr-only"> (abre em outra aba)</span></a>
        }
        @if (concluida() && !flagEmExecucao()) {
          <span data-testid="liberacao-concluida" class="pill ok"><ng-icon name="lucideCircleCheck" class="i" aria-hidden="true" />Concluída</span>
        }
      </div>

      <hlm-tabs [tab]="aba()" (tabActivated)="aba.set($event)">
        <hlm-tabs-list variant="line" class="tabs" aria-label="Seções da Liberação">
          <button hlmTabsTrigger="fatias" class="tab"><ng-icon name="lucideLayers" class="i" aria-hidden="true" />Fatias</button>
          @if (notasVisiveis().length) { <button hlmTabsTrigger="notas" class="tab">Notas de entrega</button> }
          <button hlmTabsTrigger="ordem" class="tab"><ng-icon name="lucideArrowRight" class="i" aria-hidden="true" />Ordem</button>
        </hlm-tabs-list>

        <div hlmTabsContent="fatias">
      <div class="tb">
        <table aria-label="Fatias desta Entrega" aria-live="polite">
          <thead><tr>
            <th scope="col">Liberar</th><th scope="col" [attr.aria-sort]="ordem.aria('fatia')"><est-ordenar [sentido]="ordem.sentido('fatia')" (alternar)="ordem.por('fatia')">Fatia</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('projetos')"><est-ordenar [sentido]="ordem.sentido('projetos')" (alternar)="ordem.por('projetos')">Projetos</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('flags')"><est-ordenar [sentido]="ordem.sentido('flags')" (alternar)="ordem.por('flags')">Flags por Ambiente</est-ordenar></th><th scope="col">Ações</th>
          </tr></thead>
          <tbody>
        @for (f of paginas.visiveis(); track f.codigo) {
          <tr data-testid="fatia-liberacao">
            <td data-l="Liberar">
              @if (f.liberacao?.estado !== 'excluida') {
              <input
                type="checkbox"
                class="caixa"
                [attr.aria-label]="'Liberar ' + f.codigo"
                [attr.title]="f.situacao === 'espera-fluxos' ? motivoDoisFluxos : null"
                [attr.aria-describedby]="f.situacao === 'espera-fluxos' ? 'espera-' + f.codigo : null"
                [checked]="selecao().includes(f.codigo)"
                [disabled]="f.situacao !== 'marcavel'"
                (change)="alternar.emit(f.codigo)"
              />
              }
            </td>
            <td data-l="Fatia"><span class="cod">{{ f.codigo }}</span></td>
            <td data-l="Projetos">
              @if (f.situacao === 'marcavel' && podeEscolher(f)) {
                <span class="proj" role="group" [attr.aria-label]="'O que liberar de ' + f.codigo">
                  @for (p of f.partes; track p.id) {
                    <label class="chip"><input type="checkbox" data-testid="liberar-projeto" [attr.aria-label]="'Liberar ' + f.codigo + ' em ' + p.nome" [checked]="marcado(f.codigo, p.id)" (change)="alternarProjeto.emit({ codigo: f.codigo, projetoId: p.id, partes: f.partes })" /> {{ p.nome }}</label>
                  }
                </span>
              } @else {
                <span class="proj">@for (p of f.projetos; track p) { <span class="chip">{{ p }}</span> }</span>
              }
              @if (f.situacao === 'sem-flag') {
                <span data-testid="fatia-sem-flag" class="dir2"><ng-icon name="lucideMinus" class="i" aria-hidden="true" />liberada sem flag</span>
              } @else if (f.situacao === 'espera-fluxos') {
                <span [id]="'espera-' + f.codigo" data-testid="fatia-espera" class="dir2"><ng-icon name="lucideLock" class="i" aria-hidden="true" />espera os dois Fluxos em produção</span>
              }
              @if (f.situacao !== 'sem-flag' && f.liberacao; as l) {
                @let r = rotuloDaFatia(f);
                <span class="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5">
                <span data-testid="estado-liberacao" class="pill" [class]="pill(r.tom)">
                  <ng-icon [name]="r.icone" class="i" aria-hidden="true" [class.motion-safe:animate-spin]="r.gira" />{{ r.texto }}
                </span>
                @if (l.decididaPor && !f.desligada && l.estado !== 'excluida') {
                  <span data-testid="liberacao-decidida" class="txt whitespace-nowrap">por {{ l.decididaPor }}@if (l.autoaprovacao) { · <strong class="text-run-fg">autoaprovação</strong> }</span>
                }
                </span>
                @if (l.estado === 'excluida' && l.excluidaPor) {
                  <span data-testid="exclusao" class="txt mt-1" style="display:block;overflow-wrap:anywhere">{{ l.excluidaPor }}@if (l.excluidaEm) { em {{ l.excluidaEm | date: 'dd/MM/yyyy HH:mm' }} }@if (l.motivoDaExclusao) { · “{{ l.motivoDaExclusao }}” }</span>
                }
              }
            </td>
            <td data-l="Flags por Ambiente">
              @if (f.situacao !== 'sem-flag') {
              <ul class="links" [attr.aria-label]="'Flag de ' + f.codigo + ' por Ambiente'">
                @for (a of f.ambientes; track a.ambiente) {
                  <li data-testid="flag-ambiente" class="stat none">
                    <span class="mono uppercase">{{ a.ambiente }}</span>{{ " " }}
                    <ng-icon [name]="a.icone" class="i" aria-hidden="true" [class.motion-safe:animate-spin]="a.gira" />{{ a.texto }}
                  </li>
                }
              </ul>
              @for (d of f.desligamentos; track d.projeto) {
                <p data-testid="desligamento" role="status" class="txt" style="margin:0">
                  @if (d.emAndamento) { <ng-icon name="lucideLoader" class="i motion-safe:animate-spin" aria-hidden="true" /> Desligando em {{ d.projeto }}… }
                  @else { Desligada em produção ({{ d.projeto }}). }
                </p>
              }
              @for (p of f.ligando; track p) {
                <p data-testid="ligando" role="status" class="txt" style="margin:0"><ng-icon name="lucideLoader" class="i motion-safe:animate-spin" aria-hidden="true" /> Ligando em {{ p }}…</p>
              }
              @for (p of f.liberacao?.estado === 'excluida' ? [] : f.pipelines; track p.url) {
                @if (p.semRegistro) {
                  <p data-testid="sem-registro" class="aviso-etapa" style="margin:0"><ng-icon name="lucideTriangleAlert" class="i" aria-hidden="true" /><span>{{ p.projeto }}: a Fatia foi publicada, mas o resultado não foi registrado na Esteira.</span></p>
                }
                <div class="acoes-l">
                <button type="button" data-testid="ver-execucao" class="btn g sm" (click)="verExecucao.emit({ codigo: f.codigo, fluxoId: p.fluxoId, projeto: p.projeto, url: p.url, podeReexecutar: f.liberacao?.estado === 'falha-ao-liberar' && f.podeReexecutar })">{{ p.estado === 'falhou' || p.semRegistro ? 'Ver o erro' : 'Ver a execução' }} ({{ p.projeto }})</button>
                <a data-testid="liberacao-pipeline" class="lnk" [href]="p.url" target="_blank" rel="noopener noreferrer">Pipeline de {{ p.projeto }} ↗<span class="sr-only"> (abre em outra aba)</span></a>
                </div>
              }
              @if (f.flagComProblema) {
                <p data-testid="aviso-divergencia" class="aviso-etapa" style="margin:0"><ng-icon name="lucideTriangleAlert" class="i" aria-hidden="true" /><span>O flag de produção desta Fatia diverge do que a Esteira registrou, ou a última aplicação falhou. Reaplicar só repete a aplicação; não corrige mais nada.</span></p>
              }
              }
            </td>
            <td data-l="Ações">
              @if (f.situacao !== 'sem-flag' && f.liberacao?.estado !== 'excluida') {
              @if (f.liberacao || f.flagComProblema) {
                <div class="acoes-l whitespace-nowrap">
                  @if (mostraLigar(f)) {
                    <button type="button" data-testid="ligar-fatia" class="btn p sm" [disabled]="enviando() || emExecucao(f)" (click)="ligar.emit(f.codigo)"><ng-icon name="lucidePower" class="i" aria-hidden="true" />Ligar o flag</button>
                  }
                  @if (f.liberacao?.estado === 'falha-ao-liberar') {
                    <button type="button" data-testid="reexecutar-fatia" class="btn g sm" [disabled]="enviando() || !f.podeReexecutar" [attr.title]="f.podeReexecutar ? null : motivoReexecutar" [attr.aria-describedby]="f.podeReexecutar ? null : 'motivo-reexecutar-' + f.codigo" (click)="pedir('reexecutar', f.codigo)"><ng-icon name="lucideRotateCcw" class="i" aria-hidden="true" />Reexecutar</button>
                    @if (!f.podeReexecutar) { <span [id]="'motivo-reexecutar-' + f.codigo" class="sr-only">{{ motivoReexecutar }}</span> }
                  }
                  @if (f.flagComProblema) {
                    <button type="button" data-testid="reaplicar-fatia" class="btn g sm" [disabled]="enviando() || !f.podeReaplicar" [attr.title]="f.podeReaplicar ? null : motivoReaplicar" [attr.aria-describedby]="f.podeReaplicar ? null : 'motivo-reaplicar-' + f.codigo" (click)="pedir('reaplicar', f.codigo)"><ng-icon name="lucideRotateCcw" class="i" aria-hidden="true" />Reaplicar</button>
                    @if (!f.podeReaplicar) { <span [id]="'motivo-reaplicar-' + f.codigo" class="sr-only">{{ motivoReaplicar }}</span> }
                  }
                  @if (mostraDesligar(f)) {
                    <button type="button" data-testid="desligar-fatia" class="btn d sm" [disabled]="enviando() || emExecucao(f) || !f.podeDesligar" [attr.title]="motivoDeNaoDesligar(f)" [attr.aria-describedby]="motivoDeNaoDesligar(f) ? 'motivo-desligar-' + f.codigo : null" (click)="desligar.emit(f.codigo)"><ng-icon name="lucidePower" class="i" aria-hidden="true" />Desligar o flag</button>
                    @if (motivoDeNaoDesligar(f); as motivo) { <span [id]="'motivo-desligar-' + f.codigo" class="sr-only">{{ motivo }}</span> }
                  }
                </div>
              }
              @if (confirmando(); as c) {
                @if (c.codigo === f.codigo) {
                  <div data-testid="confirmar-acao" role="group" [attr.aria-label]="'Confirmar ' + c.acao" class="acoes-l">
                    <span class="txt">{{ c.acao === 'reexecutar' ? 'Reexecutar a Liberação de' : 'Reaplicar o flag de' }} <span class="mono">{{ f.codigo }}</span>?</span>
                    <button type="button" data-testid="confirmar-acao-cancelar" class="btn g sm" (click)="confirmando.set(null)">Cancelar</button>
                    <button type="button" data-testid="confirmar-acao-ok" class="btn p sm" [disabled]="enviando()" (click)="confirmar(c)">{{ c.acao === 'reexecutar' ? 'Reexecutar' : 'Reaplicar' }}</button>
                  </div>
                }
              }
              }
            </td>
          </tr>
        }
          </tbody>
        </table>
      </div>
      <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
        </div>

        <div hlmTabsContent="notas">
          @for (n of notasVisiveis(); track n.fluxoId) {
            <div data-testid="liberacao-notas">
              <div class="sub">{{ n.projeto }}</div>
              <est-notas-de-entrega [visao]="n.visao" [somenteLeitura]="true" />
            </div>
          }
        </div>

        <div hlmTabsContent="ordem">
          <p data-testid="ordem-liberacao" class="ordem"><span class="chip">1 · API</span><ng-icon name="lucideArrowRight" class="i" aria-hidden="true" /><span class="chip">2 · Front</span></p>
          <p class="txt" style="margin-top:8px">A Esteira liga a API e depois o front. Uma Fatia que depende de outra só liga depois dela.</p>
          <p data-testid="texto-nao-marcadas" class="txt" style="margin-top:8px">Fatia não marcada fica <strong>Desligada</strong> e pode ser ligada depois, aqui ou no Painel de Fatias. Sem o front marcado, ela fica <strong>Liberada em parte</strong>.</p>
        </div>
      </hlm-tabs>

      @if (erro(); as msg) {
        <p data-testid="liberacao-erro" role="alert" class="faixa bad" style="margin:12px 0 0"><ng-icon name="lucideTriangleAlert" class="i" aria-hidden="true" /><span class="[overflow-wrap:anywhere]">{{ msg }}</span></p>
      }
    </section>

    @if (entrega().estado !== 'excluida') {
    <div class="barra-acao">
      <button type="button" data-testid="excluir-liberacao" class="btn d" [disabled]="!!motivoExcluir() || enviando()" [attr.title]="motivoExcluir()" [attr.aria-describedby]="motivoExcluir() ? 'motivo-excluir' : null" (click)="excluir.emit()"><ng-icon name="lucideTrash2" class="i" aria-hidden="true" />Excluir Fatias não liberadas</button>
      @if (motivoExcluir(); as motivo) { <span id="motivo-excluir" class="sr-only">{{ motivo }}</span> }
      @if (aguardando()) {
        <button type="button" data-testid="selecionar-todas" class="btn g" [disabled]="!temMarcaveis()" (click)="selecionarTodas.emit()"><ng-icon name="lucideLayers" class="i" aria-hidden="true" />Selecionar todas</button>
        <button type="button" data-testid="liberar-selecionadas" class="btn p" [disabled]="!pode()" [attr.title]="pode() ? null : motivoDesativado" [attr.aria-describedby]="pode() ? null : 'motivo-liberar'" (click)="liberar.emit()"><ng-icon name="lucideRocket" class="i" aria-hidden="true" />{{ selecao().length ? 'Liberar selecionadas' : 'Concluir sem liberar nada' }}</button>
        @if (!pode()) {
          <span id="motivo-liberar" class="sr-only">{{ motivoDesativado }}</span>
        }
      }
    </div>
    }
  `,
})
export class LiberacaoSecaoComponent {
  readonly entrega = input.required<Entrega>();
  /** Notas por Fluxo (só leitura aqui). */
  readonly notas = input<NotasDaSecao[]>([]);
  /** Produção publicada: o atalho para abrir a aplicação sem voltar às Etapas. */
  protected readonly enderecos = computed(() => enderecosDaProducao(this.entrega()));
  /** Códigos marcados (o estado vive no serviço da tela). */
  readonly selecao = input<string[]>([]);

  /** Uma chamada em andamento (serviço da tela): as ações ficam desativadas. */
  readonly enviando = input(false);
  /** Mensagem da API de Reexecutar/Reaplicar (a page só passa quando nenhuma gaveta está aberta). */
  readonly erro = input<string | null>(null);

  /** O que ficou desmarcado por Projeto (o front que fica para depois). */
  readonly retidos = input<{ fatia: string; projetoId: string }[]>([]);

  readonly alternar = output<string>();
  readonly alternarProjeto = output<{ codigo: string; projetoId: string; partes: ParteDaFatia[] }>();
  readonly selecionarTodas = output<void>();
  /** Pede a gaveta de confirmação (lista cheia ou vazia, conforme a seleção). */
  readonly liberar = output<void>();
  /** Pede a gaveta de Excluir. */
  readonly excluir = output<void>();
  /** Pede a gaveta de ligar (liberar depois). */
  readonly ligar = output<string>();
  /** Pedem a ação sobre a Fatia (a page abre a gaveta de Desligar e chama o serviço com `entrega.aplicacao.id`). */
  readonly desligar = output<string>();
  readonly verExecucao = output<{ codigo: string; fluxoId: string; projeto: string; url: string; podeReexecutar: boolean }>();
  /** Reexecutar já confirmado na própria seção. */
  readonly reexecutar = output<string>();
  /** Reaplicar já confirmado na própria seção. */
  readonly reaplicar = output<string>();

  protected readonly aba = signal('fatias');
  protected readonly motivoDesativado = MOTIVO_DO_LIBERAR_DESATIVADO;
  protected readonly motivoReaplicar = MOTIVO_DE_REAPLICAR_DESATIVADO;
  protected readonly motivoReexecutar = MOTIVO_DE_REEXECUTAR_DESATIVADO;
  protected readonly motivoExcluir = computed(() => motivoDeNaoExcluir(this.entrega()));
  /** Depois da decisão, `aguardando` quer dizer desligada em produção: é o que a pessoa precisa ler. */
  protected readonly rotuloDaFatia = (f: FatiaDaLiberacao): RotuloDeEstado =>
    !f.desligada ? rotuloDaLiberacao(f.liberacao!.estado)
      : f.desligamentos.some((d) => d.emAndamento) ? { texto: 'Desligando', icone: 'lucideLoader', tom: 'azul', gira: true }
        : { texto: 'Desligada', icone: 'lucidePower', tom: 'neutro' };
  protected readonly pill = (tom: TomDoEstado) => ({ neutro: '', azul: 'blue', ambar: 'run', verde: 'ok', vermelho: 'bad' })[tom];
  /** Confirmação simples de Reexecutar/Reaplicar, na própria Fatia. */
  protected readonly confirmando = signal<{ acao: 'reexecutar' | 'reaplicar'; codigo: string } | null>(null);
  protected readonly motivoDoisFluxos = MOTIVO_DA_FATIA_EM_DOIS_FLUXOS;

  private readonly desligando = (f: FatiaDaLiberacao) => f.desligamentos.some((d) => d.emAndamento);
  /** Uma pipeline está ligando ou desligando: o botão da ação continua no lugar, inativo, até ela terminar. */
  protected readonly emExecucao = (f: FatiaDaLiberacao) => f.liberacao?.estado === 'liberando' || f.ligando.length > 0 || this.desligando(f);
  protected readonly mostraLigar = (f: FatiaDaLiberacao) =>
    f.liberacao?.estado === 'liberando' || (!this.desligando(f) && f.podeLigar && (f.desligada || f.liberacao?.estado === 'liberada-em-parte'));
  protected readonly mostraDesligar = (f: FatiaDaLiberacao) =>
    this.desligando(f) || ['liberada', 'liberada-em-parte', 'falha-ao-liberar'].includes(f.liberacao?.estado ?? '');
  protected readonly motivoDeNaoDesligar = (f: FatiaDaLiberacao) =>
    this.emExecucao(f) ? 'Aguarde a pipeline terminar.' : f.podeDesligar ? null : MOTIVO_DE_DESLIGAR_DESATIVADO;

  protected readonly podeEscolher = (f: FatiaDaLiberacao) => podemFicarParaDepois(f.partes).length > 0;

  protected marcado(codigo: string, projetoId: string): boolean {
    return this.selecao().includes(codigo) && !this.retidos().some((r) => r.fatia === codigo && r.projetoId === projetoId);
  }

  protected pedir(acao: 'reexecutar' | 'reaplicar', codigo: string): void {
    this.confirmando.set({ acao, codigo });
  }

  protected confirmar(c: { acao: 'reexecutar' | 'reaplicar'; codigo: string }): void {
    this.confirmando.set(null);
    (c.acao === 'reexecutar' ? this.reexecutar : this.reaplicar).emit(c.codigo);
  }

  protected readonly fatias = computed(() => fatiasDaLiberacao(this.entrega()));
  protected readonly temMarcaveis = computed(() => this.fatias().some((f) => f.situacao === 'marcavel'));
  protected readonly pode = computed(() => podeLiberar(this.entrega()));
  protected readonly aguardando = computed(() => this.entrega().estado === 'publicada-aguardando-liberacao');
  protected readonly flagEmExecucao = computed(() => flagDaEntrega(this.entrega()));
  protected readonly concluida = computed(() => this.entrega().estado === 'concluida');
  protected readonly notasVisiveis = computed(() => {
    const fluxos = this.entrega().fluxos.filter((f) => f.estado !== 'superado');
    return this.notas()
      .map((n) => ({ ...n, projeto: fluxos.find((f) => f.id === n.fluxoId)?.projeto.nome }))
      .filter((n): n is NotasDaSecao & { projeto: string } => !!n.projeto);
  });
  /** A lista vem inteira da API; a página é cortada aqui. */
  protected readonly ordem = ordenar(
    this.fatias,
    { fatia: (f) => f.codigo, projetos: (f) => f.projetos.join(' '), flags: (f) => f.ambientes.filter((a) => a.ligado).length },
    { coluna: 'fatia', sentido: 'desc' },
  );
  protected readonly paginas = paginar(this.ordem.linhas);
}
