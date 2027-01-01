import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideLoader } from '@ng-icons/lucide';
import { linkSeguro, rotuloDaDecisao, rotuloDoCi, rotuloDoPreview, rotuloDoProjeto, textoDoMotivo } from '../fatias.apresentacao';
import type { AcoesDaLinha } from '../fatias.service';
import type { FatiaDoPainel } from '../fatias.tipos';

export interface LinhaDeReview {
  fatia: FatiaDoPainel;
  acoes: AcoesDaLinha | null;
}

/**
 * Lista de Reviews (burro): um cartão por Fatia Em revisão, com o código (MRs e CI), o preview e a decisão.
 * Link da API só vira `href` se for http/https.
 */
@Component({
  selector: 'est-reviews-lista',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, NgIcon],
  providers: [provideIcons({ lucideLoader })],
  template: `
    @for (l of vistas(); track l.chave) {
      <article class="cartao" data-testid="review-linha" [attr.data-codigo]="l.fatia.codigo" [class.foco]="l.destacada" [attr.aria-current]="l.destacada ? 'true' : null">
        <header class="cab">
          <span class="chip">{{ l.fatia.codigo }}</span>
          <div class="nome">
            <h2>{{ l.fatia.titulo }}</h2>
            <span class="app">{{ l.fatia.aplicacao }}</span>
          </div>
          <div class="ac">
            @if (l.acoes; as a) {
              <button type="button" class="btn sm d" data-testid="review-reprovar" [attr.aria-label]="'Reprovar ' + l.fatia.codigo" [disabled]="!a.reprovar.pode || ocupado()" [attr.title]="motivo(a.reprovar.motivo)" (click)="reprovar.emit(l.fatia)">Reprovar</button>
              <button type="button" class="btn sm p" data-testid="review-aprovar" [attr.aria-label]="'Aprovar ' + l.fatia.codigo" [disabled]="!a.aprovar.pode || ocupado()" [attr.title]="motivo(a.aprovar.motivo)" (click)="aprovar.emit(l.fatia)">Aprovar</button>
            }
          </div>
          @if (l.decisao; as d) {
            <span data-testid="review-decisao" class="stat run dec">{{ d.texto }}</span>
          } @else if (l.acoes && !l.acoes.aprovar.pode && motivo(l.acoes.aprovar.motivo)) {
            <span class="porque">{{ motivo(l.acoes.aprovar.motivo) }}</span>
          }
        </header>
        <div class="corpo">
          <section class="bloco" [attr.aria-label]="'Código de ' + l.fatia.codigo">
            <h3>Código</h3>
            @for (m of l.mrs; track m.repositorio + m.iid) {
              <div class="mr">
                <span>{{ m.projeto }}</span>
                @if (m.link) {
                  <a [href]="m.link" target="_blank" rel="noopener noreferrer" [attr.aria-label]="'Merge request !' + m.iid + ' de ' + m.projeto + ' (abre em outra aba)'">!{{ m.iid }}</a>
                } @else {
                  <span>!{{ m.iid }}</span>
                }
                <span class="ci">@if (m.ci.tom === 'run') {<ng-icon name="lucideLoader" class="spin text-run-fg" aria-hidden="true" />} @else {<i class="pt" [class]="m.ci.tom" aria-hidden="true"></i>}{{ m.ci.texto }}</span>
              </div>
            }
          </section>
          <section class="bloco" [attr.aria-label]="'Preview de ' + l.fatia.codigo">
            <h3>Preview</h3>
            <p class="estado">@if (l.preview.tom === 'run') {<ng-icon name="lucideLoader" class="spin text-run-fg" aria-hidden="true" />} @else {<i class="pt" [class]="l.preview.tom" aria-hidden="true"></i>}<span data-testid="preview-estado">{{ l.preview.texto }}</span>@if (l.expiraEm; as quando) {<span data-testid="preview-expira" class="text-fg-muted">· apaga em <time [attr.datetime]="quando">{{ quando | date: 'dd/MM/yyyy' }}</time></span>}</p>
            <div class="pv">
              @if (l.review) {
                <a class="btn sm p" data-testid="preview-link" [href]="l.review" target="_blank" rel="noopener noreferrer">Abrir preview ↗<span class="sr-only"> de {{ l.fatia.codigo }} (abre em outra aba)</span></a>
              }
              @if (l.noAr) {
                <button type="button" class="btn sm g" data-testid="preview-prorrogar" [attr.aria-label]="'Prorrogar o preview de ' + l.fatia.codigo" [disabled]="!l.podeMexer || ocupado()" [attr.title]="l.motivoDoPreview" (click)="prorrogarPreview.emit(l.fatia)">Prorrogar…</button>
                <button type="button" class="btn sm d" data-testid="preview-apagar" [attr.aria-label]="'Apagar o preview de ' + l.fatia.codigo" [disabled]="!l.podeMexer || ocupado()" [attr.title]="l.motivoDoPreview" (click)="apagarPreview.emit(l.fatia)">Apagar preview</button>
              }
              @if (l.pedir; as p) {
                <button type="button" class="btn sm g" data-testid="preview-pedir" [attr.aria-label]="p.rotulo + ' de ' + l.fatia.codigo" [disabled]="!p.pode || ocupado()" [attr.title]="p.motivo" (click)="pedirPreview.emit(l.fatia)">{{ p.rotulo }}</button>
              }
              @if (l.pipeline) {
                <a data-testid="preview-pipeline" [href]="l.pipeline" target="_blank" rel="noopener noreferrer">Pipeline do preview<span class="sr-only"> de {{ l.fatia.codigo }} (abre em outra aba)</span></a>
              }
            </div>
          </section>
        </div>
      </article>
    }
  `,
})
export class ReviewsListaComponent {
  readonly linhas = input.required<LinhaDeReview[]>();
  /** A Fatia que a URL pede destacada; sem Aplicação, vale o código. */
  readonly destaque = input<{ aplicacaoId: string | null; codigo: string } | null>(null);
  readonly ocupado = input(false);
  readonly pedirPreview = output<FatiaDoPainel>();
  readonly prorrogarPreview = output<FatiaDoPainel>();
  readonly apagarPreview = output<FatiaDoPainel>();
  readonly aprovar = output<FatiaDoPainel>();
  readonly reprovar = output<FatiaDoPainel>();

  protected readonly motivo = textoDoMotivo;

  protected readonly vistas = computed(() => {
    const destaque = this.destaque();
    return this.linhas().map(({ fatia, acoes }) => {
      const estado = acoes?.review.estado ?? 'nenhum';
      const podePedir = acoes && (estado === 'nenhum' || estado === 'falhou');
      // prorrogar e apagar pedem o mesmo papel do pedido; "já pedido" é justamente o caso em que há o que mexer
      const podeMexer = !!acoes && (acoes.abrirReview.pode || acoes.abrirReview.motivo === 'review-ja-pedido');
      return {
        chave: `${fatia.aplicacaoId}/${fatia.codigo}`,
        fatia,
        acoes,
        destacada: !!destaque && destaque.codigo.toLowerCase() === fatia.codigo.toLowerCase() && (!destaque.aplicacaoId || destaque.aplicacaoId === fatia.aplicacaoId),
        mrs: (fatia.mrs ?? []).map((m) => ({ repositorio: m.repositorio, iid: m.iid, projeto: rotuloDoProjeto(m.repositorio), link: linkSeguro(m.link), ci: rotuloDoCi(m.ci) })),
        preview: rotuloDoPreview(estado),
        expiraEm: estado === 'aberto' ? (fatia.previewExpiraEm ?? null) : null,
        review: estado === 'aberto' ? linkSeguro(acoes?.review.link) : null,
        noAr: estado === 'aberto' && fatia.repositorios.includes('frontend'),
        podeMexer,
        motivoDoPreview: podeMexer ? null : textoDoMotivo(acoes?.abrirReview.motivo),
        pipeline: linkSeguro(fatia.pipelineDoReview),
        pedir: podePedir
          ? { rotulo: estado === 'falhou' ? 'Tentar de novo' : 'Pedir preview', pode: acoes.abrirReview.pode, motivo: acoes.abrirReview.pode ? null : textoDoMotivo(acoes.abrirReview.motivo) }
          : null,
        decisao: rotuloDaDecisao(acoes?.decisao),
      };
    });
  });
}
