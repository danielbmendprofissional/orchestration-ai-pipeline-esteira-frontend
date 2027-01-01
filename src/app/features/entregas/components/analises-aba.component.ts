import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideBot, lucideBox, lucideBug, lucideCode, lucideFlaskConical, lucideKeyRound, lucideServer, lucideShield, lucideShieldCheck, lucideTriangleAlert, lucideEye, lucideX } from '@ng-icons/lucide';
import { FILTROS_DE_SEVERIDADE, classeDaSeveridade, custoEmDolar, fonteDaAnalise, resumoDaContagem, rotuloDaSeveridade, rotuloDoVeredito } from '../analises.apresentacao';
import type { Achado, AnaliseDaEtapa, EstadoDasAnalises, PedidoDoAchado, FiltroDeSeveridade } from '../analises.tipos';
import { CLASSES_DO_TOM } from '../entregas.apresentacao';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';

import { OrdenarColuna, ariaDe, ordenar, sentidoDe, type Ordem } from '../../../shared/ui/ordenar/ordenar';
const BOTAO = 'btn g sm';

/**
 * Aba Análises do painel da Etapa (E2): uma tabela fixa com as Análises do Artefato e de cada Destino; o olhinho abre os Achados
 * num diálogo de tamanho fixo. Burro: só `input()`/`output()`. Título, descrição, regra e arquivo de Achado são texto de terceiro
 * e entram só por interpolação (nunca innerHTML).
 */
@Component({
  selector: 'est-analises-aba',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdenarColuna, NgIcon, PaginacaoComponent, HlmDialogImports],
  providers: [provideIcons({ lucideBot, lucideBox, lucideBug, lucideCode, lucideFlaskConical, lucideKeyRound, lucideServer, lucideShield, lucideShieldCheck, lucideTriangleAlert, lucideEye, lucideX })],
  template: `
    @let e = estado();
    @if (e.erro) {
      <div data-testid="erro" role="alert" class="faixa bad mt-4">
        <ng-icon name="lucideTriangleAlert" class="i" aria-hidden="true" /><div><b>Não foi possível carregar as Análises</b></div>
        <button type="button" data-testid="tentar-de-novo" class="ml-auto" [class]="botao" (click)="tentarDeNovo.emit()">Tentar de novo</button>
      </div>
    } @else if (e.carregando) {
      <p data-testid="carregando" role="status" class="mt-4 text-sm text-fg-muted">Carregando as Análises…</p>
    } @else if (e.vazio) {
      <p data-testid="vazio" class="mt-4 text-sm text-fg-muted">Nenhuma Análise recebida ainda.</p>
    } @else {
      <div class="tb">
        <table aria-label="Análises">
          <thead><tr><th scope="col" [attr.aria-sort]="ordem.aria('analise')"><est-ordenar [sentido]="ordem.sentido('analise')" (alternar)="ordem.por('analise')">Análise</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('onde')"><est-ordenar [sentido]="ordem.sentido('onde')" (alternar)="ordem.por('onde')">Onde rodou</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('resultado')"><est-ordenar [sentido]="ordem.sentido('resultado')" (alternar)="ordem.por('resultado')">Resultado</est-ordenar></th><th scope="col" [attr.aria-sort]="ordem.aria('veredito')"><est-ordenar [sentido]="ordem.sentido('veredito')" (alternar)="ordem.por('veredito')">Veredito</est-ordenar></th><th scope="col">Achados</th></tr></thead>
          <tbody>
            @for (l of ordem.linhas(); track l.a.id) {
              <tr data-testid="analise" [class.aberta]="e.analiseAberta === l.a.id">
                <td data-l="Análise"><span class="nome"><ng-icon [name]="fonte(l.a.fonte).icone" class="i" aria-hidden="true" />{{ fonte(l.a.fonte).nome }}</span>@if (l.a.herdadaDe) { <span data-testid="herdada" class="pill ml-2" title="A promoção não roda esta ferramenta: vale o que ela achou no QA, no mesmo commit.">do QA</span> }</td>
                <td data-l="Onde rodou">{{ l.onde }}</td>
                <td data-l="Resultado">{{ resumo(l.a) }}@if (l.a.tipo === 'agente' && l.a.custoUsd !== null) { · custo {{ custo(l.a.custoUsd) }} }</td>
                <td data-l="Veredito"><span class="inline-flex shrink-0 rounded-full border px-2 py-0.5 text-2xs font-semibold" [class]="veredito(l.a).classe">{{ veredito(l.a).texto }}</span></td>
                <td data-l="Achados">
                  @if (l.a.fonte !== 'smoke') {
                    <button type="button" data-testid="ver-achados" class="olho" [attr.aria-label]="'Ver os achados de ' + fonte(l.a.fonte).nome" [disabled]="!l.total" [attr.title]="l.total ? 'Ver os achados' : 'Nenhum achado'" (click)="abrirAchados.emit(l.a.id)"><ng-icon name="lucideEye" size="16" aria-hidden="true" /></button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    <hlm-dialog [state]="e.analiseAberta ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-dialog-content *hlmDialogPortal="let ctx" [showCloseButton]="false" class="achados-dlg border-line-strong bg-surface-1 shadow-popover">
        <div class="cabeca">
          <h2 hlmDialogTitle class="text-lg font-semibold text-fg">Achados de {{ fonteAberta() }}</h2>
          <button type="button" data-testid="voltar-analises" class="x" aria-label="Fechar" (click)="fecharAchados.emit()"><ng-icon name="lucideX" class="i" aria-hidden="true" /></button>
        </div>

        <div data-testid="filtro-severidade" role="group" aria-label="Filtrar Achados por severidade" class="flex flex-wrap gap-2">
          <button type="button" [attr.aria-pressed]="!e.severidade" [class]="chip(!e.severidade)" (click)="filtrar.emit(undefined)">Todas</button>
          @for (s of severidades; track s.id) {
            <button type="button" [attr.aria-pressed]="e.severidade === s.id" [class]="chip(e.severidade === s.id)" (click)="filtrar.emit(s.id)">{{ s.rotulo }}</button>
          }
        </div>

        @if (e.achadosErro) {
          <div data-testid="achados-erro" role="alert" class="faixa bad">
            <ng-icon name="lucideTriangleAlert" class="i" aria-hidden="true" /><div><b>Não foi possível carregar os Achados</b></div>
            <button type="button" data-testid="achados-tentar-de-novo" class="ml-auto" [class]="botao" (click)="tentarAchadosDeNovo.emit()">Tentar de novo</button>
          </div>
        }
        <!-- a tabela ocupa sempre o mesmo espaço: vazia, carregando ou cheia -->
        <div class="tb rola" [class.vazia]="!e.achados?.itens?.length" [attr.aria-busy]="e.achadosCarregando">
          <table aria-label="Achados">
            <thead><tr><th scope="col" [attr.aria-sort]="aria(ordemDosAchados(), 'severidade')"><est-ordenar [sentido]="sentido(ordemDosAchados(), 'severidade')" (alternar)="ordenarAchados.emit('severidade')">Severidade</est-ordenar></th><th scope="col" [attr.aria-sort]="aria(ordemDosAchados(), 'titulo')"><est-ordenar [sentido]="sentido(ordemDosAchados(), 'titulo')" (alternar)="ordenarAchados.emit('titulo')">Achado</est-ordenar></th><th scope="col" [attr.aria-sort]="aria(ordemDosAchados(), 'arquivo')"><est-ordenar [sentido]="sentido(ordemDosAchados(), 'arquivo')" (alternar)="ordenarAchados.emit('arquivo')">Arquivo</est-ordenar></th><th scope="col">Exceção</th></tr></thead>
            <tbody>
              @for (a of e.achados?.itens ?? []; track $index) {
                <tr data-testid="achado">
                  <td data-l="Severidade"><span class="text-2xs font-semibold uppercase tracking-wide" [class]="cor(a.severidade)">{{ rotulo(a.severidade) }}</span></td>
                  <td data-l="Achado">
                    <span class="font-medium text-fg">{{ a.titulo }}</span>
                    @if (a.regraId) { <span class="mono nota">{{ a.regraId }}</span> }
                    @if (a.descricao) { <span class="nota line-clamp-2" [attr.title]="a.descricao">{{ a.descricao }}</span> }
                  </td>
                  <td data-l="Arquivo">
                    <span class="mono">{{ a.arquivo }}{{ a.arquivo && a.linha ? ':' + a.linha : '' }}</span>
                    @if (a.trecho) { <pre data-testid="trecho" class="trecho" tabindex="0" aria-label="Trecho do código">{{ a.trecho }}</pre> }
                  </td>
                  <td data-l="Exceção">
                    @if (a.coberto) {
                      <span data-testid="coberto" class="inline-flex flex-wrap items-center gap-2 text-2xs font-semibold text-ok-fg">
                        <ng-icon name="lucideShieldCheck" size="14" aria-hidden="true" />Coberto
                        @if (a.excecaoId) { <button type="button" data-testid="ver-excecao" class="font-normal text-brand-fg underline underline-offset-4 hover:text-fg" (click)="verExcecao.emit(a.excecaoId)">ver a exceção</button> }
                      </span>
                    } @else if (podePedirExcecao()) {
                      <button type="button" data-testid="pedir-excecao" [class]="botao" (click)="pedir(a)">Pedir exceção</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4" [attr.data-testid]="e.achadosCarregando ? 'achados-carregando' : 'achados-vazio'">
                    {{ e.achadosCarregando ? 'Carregando os Achados…' : 'Nenhum Achado' + (e.severidade ? ' com essa severidade' : ' nesta Análise') + '.' }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        @if (e.achados; as p) {
          <est-paginacao
            [pagina]="+p.pagina"
            [totalPaginas]="+p.totalPaginas"
            [total]="+p.total"
            [tamanho]="+p.tamanho"
            (irPara)="irParaPagina.emit($event)"
            (mudarTamanho)="mudarTamanho.emit($event)"
          />
        }
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class AnalisesAbaComponent {
  readonly estado = input.required<EstadoDasAnalises>();
  /** `Features:E2b` ligada e papel que pode pedir Exceção na Aplicação. */
  readonly podePedirExcecao = input(false);
  readonly pedirExcecao = output<PedidoDoAchado>();
  readonly abrirAchados = output<string>();
  /** Abre a Exceção por cima da tela em que se está. */
  readonly verExcecao = output<string>();
  readonly fecharAchados = output<void>();
  readonly filtrar = output<FiltroDeSeveridade | undefined>();
  readonly irParaPagina = output<number>();
  readonly ordemDosAchados = input<Ordem | null>(null);
  readonly ordenarAchados = output<string>();
  protected readonly aria = ariaDe;
  protected readonly sentido = sentidoDe;
  readonly mudarTamanho = output<number>();
  readonly tentarDeNovo = output<void>();
  readonly tentarAchadosDeNovo = output<void>();

  protected readonly severidades = FILTROS_DE_SEVERIDADE;
  protected readonly botao = BOTAO;
  protected readonly cor = classeDaSeveridade;
  protected readonly rotulo = rotuloDaSeveridade;
  protected readonly custo = custoEmDolar;
  protected readonly fonte = fonteDaAnalise;
  /** Análises do Artefato e de cada Destino, na mesma tabela. */
  protected readonly linhas = computed(() => {
    const e = this.estado();
    const todas = [...e.doArtefato.map((a) => ({ a, onde: 'Artefato' })), ...e.doDeploy.flatMap((d) => d.analises.map((a) => ({ a, onde: d.destino || 'Sem Destino' })))];
    return todas.map((l) => ({ ...l, total: Object.values(l.a.contagem).reduce((soma: number, n) => soma + Number(n ?? 0), 0) }));
  });
  protected readonly ordem = ordenar(this.linhas, {
    analise: (l) => fonteDaAnalise(l.a.fonte).nome,
    onde: (l) => l.onde,
    resultado: (l) => l.total,
    veredito: (l) => rotuloDoVeredito(l.a.veredito).texto,
  });
  protected readonly fonteAberta = computed(() => {
    const aberta = this.linhas().find((l) => l.a.id === this.estado().analiseAberta);
    return aberta ? fonteDaAnalise(aberta.a.fonte).nome : '';
  });
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.estado().analiseAberta) this.fecharAchados.emit();
  }
  protected pedir(achado: Achado): void {
    const e = this.estado();
    const todas = [...e.doArtefato, ...e.doDeploy.flatMap((d) => d.analises)];
    this.pedirExcecao.emit({ achado, fonte: todas.find((a) => a.id === e.analiseAberta)?.fonte ?? '' });
  }

  protected resumo = (a: AnaliseDaEtapa): string => resumoDaContagem(a.contagem);
  protected veredito = (a: AnaliseDaEtapa): { texto: string; classe: string } => {
    const v = rotuloDoVeredito(a.veredito);
    return { texto: v.texto, classe: CLASSES_DO_TOM[v.tom] };
  };
  protected chip = (ativo: boolean): string =>
    'inline-flex h-7 items-center rounded-full border px-3 text-2xs font-semibold focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none ' +
    (ativo ? 'border-brand/40 bg-brand-soft text-brand-fg' : 'border-line-strong bg-surface-2 text-fg-2 hover:bg-surface-3');
}
