import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCheck, lucideExternalLink, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { haQuanto, rotaDoItem, telaEstreita } from '../aguardando.apresentacao';
import type { AcaoDaFolha } from '../aguardando-decisao.service';
import type { ItemDaCaixa } from '../aguardando.tipos';

export interface PedidoDeDecisao {
  acao: AcaoDaFolha;
  motivo: string;
}

export const MOTIVO_MINIMO = 10;
const ROTULO_DA_ACAO: Record<string, string> = { aprovar: 'Aprovar', confirmar: 'Confirmar produção', liberar: 'Liberar' };
let proximo = 0;

/**
 * Folha de decisão (E3b.6): diálogo modal (foco preso, Esc fecha e devolve o foco, tudo do brain do spartan) com a evidência na
 * frente e dois botões grandes — Reprovar à esquerda, a ação à direita. Burra: só emite o pedido; quem decide é a API.
 */
@Component({
  selector: 'est-folha-de-decisao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HlmSheetImports, NgIcon, RouterLink],
  providers: [provideIcons({ lucideCheck, lucideExternalLink, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet [side]="lado" state="open" [aria-describedby]="idContexto" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="max-h-[92vh] gap-0 border-line-strong bg-surface-1 p-0 shadow-drawer data-[side=right]:max-h-none data-[side=right]:w-full data-[side=right]:sm:max-w-[540px]">
        <div class="g-ag">
          <div class="g-corpo">
            <div class="dh">
              <div>
                <span class="pill" [class.run]="item().secao === 'decisoes'">{{ rotuloDaSecao() }}</span>
                <h2 hlmSheetTitle>{{ item().titulo }} <span class="mono">{{ item().referencia }}</span></h2>
              </div>
              <button type="button" class="x" aria-label="Fechar" (click)="fechar.emit()"><ng-icon name="lucideX" size="16" aria-hidden="true" /></button>
            </div>
            <p [id]="idContexto" class="txt">{{ item().contexto }} · {{ item().aplicacao.nome }} · como {{ item().papel }} · {{ haQuanto(item().haMinutos) }}</p>

            @if (item().evidencias.length) {
              <ul class="evl" aria-label="Evidências">
                @for (evidencia of item().evidencias; track $index) {
                  <li class="linha">{{ evidencia }}</li>
                }
              </ul>
            }

            <a class="ver" [routerLink]="rota().caminho" [queryParams]="rota().queryParams" (click)="fechar.emit()">
              <ng-icon name="lucideExternalLink" size="14" aria-hidden="true" />Ver tudo na tela de origem
            </a>

            @if (item().aviso; as aviso) {
              <div role="note" class="faixa run" style="margin:14px 0 0">
                <ng-icon name="lucideTriangleAlert" size="16" aria-hidden="true" />
                <p><span class="sr-only">Aviso: </span>{{ aviso }}</p>
              </div>
            }

            @if (pedeMotivo()) {
              <label class="rotc">
                {{ rotuloDoMotivo() }}
                <textarea data-testid="folha-motivo" rows="3" class="campo2" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
              </label>
            }

            @if (erro(); as mensagem) {
              <p role="alert" class="faixa bad" style="margin:14px 0 0">{{ mensagem }}</p>
            }
          </div>

          <div class="g-pe" [class.um]="!temReprovar() || !acaoPrincipal()">
            @if (temReprovar()) {
              <button type="button" data-testid="folha-reprovar" class="btn d h-12" [disabled]="enviando() || motivoCurto()" (click)="emitir('reprovar')">Reprovar</button>
            }
            @if (acaoPrincipal(); as acao) {
              <button type="button" [attr.data-testid]="'folha-' + acao" class="btn p h-12" [disabled]="enviando() || faltaMotivoDaAutoaprovacao()" (click)="emitir(acao)">
                <ng-icon name="lucideCheck" size="16" aria-hidden="true" />{{ enviando() ? 'Enviando…' : rotulo(acao) }}
              </button>
            }
          </div>
        </div>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class FolhaDeDecisaoComponent {
  readonly item = input.required<ItemDaCaixa>();
  readonly enviando = input(false);
  readonly erro = input<string | null>(null);
  readonly decidir = output<PedidoDeDecisao>();
  readonly fechar = output<void>();

  protected readonly motivo = signal('');
  protected readonly idContexto = `folha-contexto-${++proximo}`;
  protected readonly haQuanto = haQuanto;
  /** Gaveta à direita no computador; folha embaixo no celular (protótipo). */
  protected readonly lado = telaEstreita() ? 'bottom' : 'right';
  protected readonly rota = computed(() => rotaDoItem(this.item()));
  protected readonly rotuloDaSecao = computed(() => ({ decisoes: 'Decisões', 'para-corrigir': 'Para corrigir', 'para-acompanhar': 'Para acompanhar' })[this.item().secao]);
  protected readonly temReprovar = computed(() => this.item().acoes.includes('reprovar'));
  protected readonly acaoPrincipal = computed(() => (this.item().acoes.find((a) => a !== 'reprovar') as AcaoDaFolha | undefined) ?? null);
  protected readonly pedeMotivo = computed(() => this.temReprovar() || !!this.item().aviso);
  protected readonly rotuloDoMotivo = computed(() =>
    this.item().aviso ? 'Motivo (obrigatório na autoaprovação e ao reprovar)' : `Motivo (obrigatório ao reprovar, mínimo ${MOTIVO_MINIMO} caracteres)`,
  );
  protected readonly motivoCurto = computed(() => this.motivo().trim().length < MOTIVO_MINIMO);
  protected readonly faltaMotivoDaAutoaprovacao = computed(() => !!this.item().aviso && this.motivo().trim().length === 0);

  protected rotulo(acao: string): string {
    return ROTULO_DA_ACAO[acao] ?? acao;
  }

  protected emitir(acao: AcaoDaFolha): void {
    this.decidir.emit({ acao, motivo: this.motivo().trim() });
  }

  /** Esc e clique no véu fecham pelo diálogo; o estado volta para o pai (que desmonta a folha). */
  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed') this.fechar.emit();
  }
}
