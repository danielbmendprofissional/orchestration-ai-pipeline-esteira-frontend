import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { linkSeguro, rotuloDaDecisao, rotuloDoCi, rotuloDoPreview, rotuloDoProjeto, textoDoMotivo } from '../fatias.apresentacao';
import type { AcoesDaLinha } from '../fatias.service';
import type { FatiaDoPainel } from '../fatias.tipos';

export interface LinhaDeReview {
  fatia: FatiaDoPainel;
  acoes: AcoesDaLinha | null;
}

/**
 * Lista de Reviews (burro): uma linha por Fatia Em revisão, com as MRs e o CI, o preview e a decisão.
 * Link da API só vira `href` se for http/https.
 */
@Component({
  selector: 'est-reviews-lista',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table class="rvs">
      <colgroup><col class="c-fatia" /><col class="c-mr" /><col /><col class="c-ac" /></colgroup>
      <thead>
        <tr><th scope="col">Fatia</th><th scope="col">Merge requests e CI</th><th scope="col">Preview</th><th scope="col"><span class="sr-only">Decisão</span></th></tr>
      </thead>
      <tbody>
        @for (l of vistas(); track l.chave) {
          <tr data-testid="review-linha" [attr.data-codigo]="l.fatia.codigo" [class.foco]="l.destacada" [attr.aria-current]="l.destacada ? 'true' : null">
            <td>
              <span class="tt">{{ l.fatia.codigo }} · {{ l.fatia.titulo }}</span>
              <span class="app">{{ l.fatia.aplicacao }}</span>
            </td>
            <td>
              @for (m of l.mrs; track m.repositorio + m.iid) {
                <div class="mr">
                  <span>{{ m.projeto }}</span>
                  @if (m.link) {
                    <a [href]="m.link" target="_blank" rel="noopener noreferrer" [attr.aria-label]="'Merge request !' + m.iid + ' de ' + m.projeto + ' (abre em outra aba)'">!{{ m.iid }}</a>
                  } @else {
                    <span>!{{ m.iid }}</span>
                  }
                  <span class="pill" [class]="m.ci.tom">{{ m.ci.texto }}</span>
                </div>
              }
            </td>
            <td>
              <div class="pv">
                <span data-testid="preview-estado" class="pill" [class]="l.preview.tom">{{ l.preview.texto }}</span>
                @if (l.review) {
                  <a data-testid="preview-link" [href]="l.review" target="_blank" rel="noopener noreferrer">Abrir review<span class="sr-only"> de {{ l.fatia.codigo }} (abre em outra aba)</span></a>
                }
                @if (l.review) {
                  <select #validade class="campo2" data-testid="preview-validade" [attr.aria-label]="'Validade do preview de ' + l.fatia.codigo">
                    <option value="30">30 dias</option>
                    <option value="90">90 dias</option>
                    <option value="180">6 meses</option>
                    <option value="365">1 ano</option>
                  </select>
                  <button type="button" class="linkr" data-testid="preview-prorrogar" [attr.aria-label]="'Prorrogar o preview de ' + l.fatia.codigo" [disabled]="ocupado()" (click)="prorrogarPreview.emit({ fatia: l.fatia, dias: +validade.value })">Prorrogar</button>
                }
                @if (l.pipeline) {
                  <a data-testid="preview-pipeline" [href]="l.pipeline" target="_blank" rel="noopener noreferrer">Ver pipeline<span class="sr-only"> do preview de {{ l.fatia.codigo }} (abre em outra aba)</span></a>
                }
                @if (l.pedir; as p) {
                  <button
                    type="button"
                    class="linkr"
                    data-testid="preview-pedir"
                    [attr.aria-label]="p.rotulo + ' de ' + l.fatia.codigo"
                    [disabled]="!p.pode || ocupado()"
                    [attr.title]="p.motivo"
                    (click)="pedirPreview.emit(l.fatia)"
                  >{{ p.rotulo }}</button>
                }
              </div>
            </td>
            <td>
              @if (l.acoes; as a) {
                <div class="ac">
                  <button type="button" class="btn sm d" data-testid="review-reprovar" [attr.aria-label]="'Reprovar ' + l.fatia.codigo" [disabled]="!a.reprovar.pode || ocupado()" [attr.title]="motivo(a.reprovar.motivo)" (click)="reprovar.emit(l.fatia)">Reprovar</button>
                  <button type="button" class="btn sm p" data-testid="review-aprovar" [attr.aria-label]="'Aprovar ' + l.fatia.codigo" [disabled]="!a.aprovar.pode || ocupado()" [attr.title]="motivo(a.aprovar.motivo)" (click)="aprovar.emit(l.fatia)">Aprovar</button>
                </div>
              }
              @if (l.decisao; as d) {
                <span data-testid="review-decisao" class="stat run dec">{{ d.texto }}</span>
              } @else if (l.acoes && !l.acoes.aprovar.pode && motivo(l.acoes.aprovar.motivo)) {
                <span class="porque">{{ motivo(l.acoes.aprovar.motivo) }}</span>
              }
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class ReviewsListaComponent {
  readonly linhas = input.required<LinhaDeReview[]>();
  /** A Fatia que a URL pede destacada; sem Aplicação, vale o código. */
  readonly destaque = input<{ aplicacaoId: string | null; codigo: string } | null>(null);
  readonly ocupado = input(false);
  readonly pedirPreview = output<FatiaDoPainel>();
  readonly prorrogarPreview = output<{ fatia: FatiaDoPainel; dias: number }>();
  readonly aprovar = output<FatiaDoPainel>();
  readonly reprovar = output<FatiaDoPainel>();

  protected readonly motivo = textoDoMotivo;

  protected readonly vistas = computed(() => {
    const destaque = this.destaque();
    return this.linhas().map(({ fatia, acoes }) => {
      const estado = acoes?.review.estado ?? 'nenhum';
      const podePedir = acoes && (estado === 'nenhum' || estado === 'falhou');
      return {
        chave: `${fatia.aplicacaoId}/${fatia.codigo}`,
        fatia,
        acoes,
        destacada: !!destaque && destaque.codigo.toLowerCase() === fatia.codigo.toLowerCase() && (!destaque.aplicacaoId || destaque.aplicacaoId === fatia.aplicacaoId),
        mrs: (fatia.mrs ?? []).map((m) => ({ repositorio: m.repositorio, iid: m.iid, projeto: rotuloDoProjeto(m.repositorio), link: linkSeguro(m.link), ci: rotuloDoCi(m.ci) })),
        preview: rotuloDoPreview(estado),
        review: estado === 'aberto' ? linkSeguro(acoes?.review.link) : null,
        pipeline: linkSeguro(fatia.pipelineDoReview),
        pedir: podePedir
          ? { rotulo: estado === 'falhou' ? 'Tentar de novo' : 'Pedir preview', pode: acoes.abrirReview.pode, motivo: acoes.abrirReview.pode ? null : textoDoMotivo(acoes.abrirReview.motivo) }
          : null,
        decisao: rotuloDaDecisao(acoes?.decisao),
      };
    });
  });
}
