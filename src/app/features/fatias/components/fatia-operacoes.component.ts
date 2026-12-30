import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideClock, lucideExternalLink, lucidePower, lucideRefreshCw, lucideRocket, lucideRotateCw, lucideTrash2, lucideTriangleAlert } from '@ng-icons/lucide';
import { urlSegura } from '../../entregas/entregas.apresentacao';
import { linkDaIssue, textoDaIdade, textoDaVencida, textoDoProgresso, vencidaDaLinha } from '../fatias.apresentacao';
import type { AcoesDaLinha } from '../fatias.service';
import { liberacaoDaLinha, permissoesDaLiberacao, type ExclusaoDaFatia, type FatiaDoPainel } from '../fatias.tipos';
import { FatiaAcoesComponent } from './fatia-acoes.component';

export interface PedidoDeDecisao {
  tipo: 'abrirReview' | 'aprovar' | 'reprovar';
  fatia: FatiaDoPainel;
}

/**
 * O que a gaveta mostra e oferece sobre a Fatia aberta (burro): progresso, avisos, decisão da revisão, liberação e exclusão.
 * A API diz o que cada um pode; texto do GitLab entra só por interpolação.
 */
@Component({
  selector: 'est-fatia-operacoes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, FatiaAcoesComponent],
  providers: [provideIcons({ lucideExternalLink, lucideClock, lucidePower, lucideRefreshCw, lucideRocket, lucideRotateCw, lucideTrash2, lucideTriangleAlert })],
  template: `
    @let f = fatia();
    <div data-testid="fatia-operacoes" class="pilha sub font-normal">
      @if (textoDoProgresso(f); as progresso) {
        <p class="txt">{{ progresso }}</p>
      }
      @if (f.aviso) {
        <p data-testid="fatia-aviso" class="faixa run"><ng-icon class="i" name="lucideTriangleAlert" aria-hidden="true" /><span>{{ f.aviso }}</span></p>
      }
      @if (vencida(f); as v) {
        <p data-testid="fatia-vencida" class="faixa bad">
          <ng-icon class="i" name="lucideTriangleAlert" aria-hidden="true" />
          <span><b>{{ v.rotulo }}</b>@if (v.apoio) { · {{ v.apoio }} }</span>
        </p>
      }
      @if (liberacao(f); as l) {
        @if (l.estado === 'aguardando' || l.estado === 'liberada-em-parte') {
          <span data-testid="fatia-idade" class="stat none"><ng-icon class="i" name="lucideClock" aria-hidden="true" />{{ idade(l.idadeDias) }}</span>
        }
      }

      @if (acoes()) {
        <est-fatia-acoes
          [acoes]="acoes()"
          [codigo]="f.codigo"
          (abrirReview)="decidir.emit({ tipo: 'abrirReview', fatia: f })"
          (reprovar)="decidir.emit({ tipo: 'reprovar', fatia: f })"
          (aprovar)="decidir.emit({ tipo: 'aprovar', fatia: f })"
        />
      }

      @if (liberacao(f); as l) {
        <div class="acoes">
          @if (l.estado === 'aguardando' || l.estado === 'liberada-em-parte') {
            @if (permissoes(f).podeLiberar) {
              <button type="button" class="btn p sm" data-testid="liberar-depois" [attr.aria-label]="'Liberar ' + f.codigo" [disabled]="enviando()" (click)="liberar.emit(f)">
                <ng-icon class="i" name="lucideRocket" aria-hidden="true" />Liberar
              </button>
            }
            @if (permissoes(f).podeExcluir) {
              <button type="button" class="btn d sm" data-testid="excluir-fatia" [attr.aria-label]="'Excluir ' + f.codigo" [disabled]="enviando()" (click)="excluir.emit(f)">
                <ng-icon class="i" name="lucideTrash2" aria-hidden="true" />Excluir
              </button>
            }
          } @else if (l.estado === 'falha-ao-liberar' && permissoes(f).podeLiberar) {
            <button type="button" class="btn p sm" data-testid="reexecutar-liberacao" [attr.aria-label]="'Reexecutar a liberação de ' + f.codigo" [disabled]="enviando()" (click)="reexecutarLiberacao.emit(f)">
              <ng-icon class="i" name="lucideRotateCw" aria-hidden="true" />Reexecutar
            </button>
            <button type="button" class="btn g sm" data-testid="reaplicar-flag" [attr.aria-label]="'Reaplicar o flag de ' + f.codigo" [disabled]="enviando()" (click)="reaplicar.emit(f)">
              <ng-icon class="i" name="lucideRefreshCw" aria-hidden="true" />Reaplicar
            </button>
          }
        </div>
        @if (urlSegura(l.pipelineUrl ?? null)) {
          <a data-testid="liberacao-pipeline" class="linkr" [href]="l.pipelineUrl" target="_blank" rel="noopener noreferrer"><ng-icon class="i" name="lucideExternalLink" aria-hidden="true" />Acompanhar a pipeline<span class="sr-only"> (abre em nova aba)</span></a>
        }
        @if (l.liberadaDepois && l.estado !== 'aguardando' && l.estado !== 'liberada-em-parte' && l.estado !== 'excluida') {
          <span data-testid="liberada-depois" class="txt">liberada depois, sem smoke nem ZAP{{ l.decididaPor ? ' · por ' + l.decididaPor : '' }}</span>
        }
        @if (l.estado === 'excluida') {
          <span data-testid="fatia-exclusao" class="txt">Excluída{{ l.excluidaPor ? ' por ' + l.excluidaPor : '' }}{{ l.motivoExclusao ? ': ' + l.motivoExclusao : '' }}</span>
        }
      }

      @if (podeDesligar()) {
        <div class="acoes">
          <button type="button" class="btn d sm" data-testid="desligar-flag" [attr.aria-label]="'Desligar ' + f.codigo" [disabled]="enviando()" (click)="desligar.emit(f)">
            <ng-icon class="i" name="lucidePower" aria-hidden="true" />Desligar…
          </button>
        </div>
      }

      @if (podeExcluirPronta(f)) {
        <button type="button" class="btn d sm" data-testid="excluir-fatia" [attr.aria-label]="'Excluir ' + f.codigo" [disabled]="enviando()" (click)="excluir.emit(f)">
          <ng-icon class="i" name="lucideTrash2" aria-hidden="true" />Excluir
        </button>
      }
      @if (exclusaoDaLinha(f); as x) {
        <div data-testid="fatia-exclusao-e8" class="pilha txt">
          <span>Excluída por {{ x.excluidaPor }} · {{ idade(x.idadeDias) }}</span>
          <span>Motivo: {{ x.motivo }}</span>
          @if (linkDaIssue(x.issueDeLimpeza?.link, gitlabBase()); as href) {
            <a data-testid="exclusao-issue" class="linkr" [href]="href" target="_blank" rel="noopener noreferrer">Limpeza #{{ x.issueDeLimpeza?.numero }}</a>
          } @else if (x.issueDeLimpeza) {
            <span>Limpeza #{{ x.issueDeLimpeza.numero }}</span>
          } @else {
            <span>A issue de limpeza ainda não foi criada.</span>
            @if (excluirProntaLigada() && x.podePedirLimpeza) {
              <button type="button" class="btn g sm" data-testid="pedir-limpeza-linha" [attr.aria-label]="'Pedir a limpeza de ' + f.codigo + ' de novo'" [disabled]="enviando()" (click)="pedirLimpeza.emit(f)">
                <ng-icon class="i" name="lucideRotateCw" aria-hidden="true" />Pedir a limpeza de novo
              </button>
            }
          }
          @if (x.semFlag) {
            <span data-testid="exclusao-bloqueia" class="stat run">Bloqueia abrir Entrega do Projeto até a limpeza</span>
          }
        </div>
      }
    </div>
  `,
})
export class FatiaOperacoesComponent {
  readonly fatia = input.required<FatiaDoPainel>();
  /** `null` = flag das ações desligada. */
  readonly acoes = input<AcoesDaLinha | null>(null);
  /** Um envio por vez: os botões ficam desativados. */
  readonly enviando = input(false);
  /** E8: com `Features:E8` ligada, a Fatia Pronta fora de Entrega ganha Excluir (só com `podeExcluir`). */
  readonly excluirProntaLigada = input(false);
  /** ADR-0029: há flag da Fatia ligado em produção e a pessoa pode desligar. */
  readonly podeDesligar = input(false);
  /** Base do GitLab (config de runtime) para o link da issue de limpeza. */
  readonly gitlabBase = input<string | null>(null);
  readonly decidir = output<PedidoDeDecisao>();
  readonly liberar = output<FatiaDoPainel>();
  readonly excluir = output<FatiaDoPainel>();
  readonly reexecutarLiberacao = output<FatiaDoPainel>();
  readonly reaplicar = output<FatiaDoPainel>();
  readonly desligar = output<FatiaDoPainel>();
  readonly pedirLimpeza = output<FatiaDoPainel>();

  protected readonly linkDaIssue = linkDaIssue;
  protected readonly urlSegura = urlSegura;
  protected readonly textoDoProgresso = textoDoProgresso;
  protected readonly liberacao = liberacaoDaLinha;
  protected readonly permissoes = permissoesDaLiberacao;
  protected readonly idade = textoDaIdade;

  protected podeExcluirPronta(f: FatiaDoPainel): boolean {
    return this.excluirProntaLigada() && f.estado === 'pronta-para-entrega' && !f.entregaId && permissoesDaLiberacao(f).podeExcluir;
  }

  protected exclusaoDaLinha(f: FatiaDoPainel): ExclusaoDaFatia | null {
    return f.estado === 'excluida' ? (f.exclusao ?? null) : null;
  }

  /** E8b: a API só manda `vencida` com a flag ligada. */
  protected vencida(f: FatiaDoPainel): { rotulo: string; apoio: string | null } | null {
    const v = vencidaDaLinha(f);
    return v ? textoDaVencida(v) : null;
  }
}
