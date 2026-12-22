import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface SerieDoGrafico { nome: string; cor: string }
export interface PontoDoGrafico { semana: string; valores: number[] }

const L = 320, A = 150, TOPO = 14, BASE = 24, ESQ = 8;

const rotuloSemana = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
let proximoId = 0;

/**
 * Gráfico de colunas por semana em SVG puro (X2), reutilizado nas publicações e no gate. Valor e rótulo em texto (não só cor), svg `role="group"` com colunas `role="img"` focáveis (nada focável dentro de `role="img"`),
 * tabela equivalente só para leitor de tela e tooltip também no foco do teclado.
 */
@Component({
  selector: 'est-grafico-colunas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vazio()) {
      <p class="py-10 text-center text-sm text-fg-muted">{{ mensagemVazia() }}</p>
    } @else {
      <div class="relative">
        <svg [attr.viewBox]="'0 0 ' + largura + ' ' + altura" role="group" [attr.aria-label]="rotuloAria()" class="h-auto w-full">
          <line [attr.x1]="esq" [attr.x2]="largura" [attr.y1]="altura - base" [attr.y2]="altura - base" style="stroke: var(--color-line-strong)" />
          @for (g of grupos(); track g.semana; let i = $index) {
            <g data-testid="coluna" role="img" tabindex="0" [attr.aria-describedby]="ativa() === i ? idDica : null" class="outline-none focus-visible:[&>rect.foco]:opacity-100" [attr.aria-label]="g.texto"
               (focus)="ativa.set(i)" (blur)="ativa.set(null)" (mouseenter)="ativa.set(i)" (mouseleave)="ativa.set(null)">
              <rect class="foco" [attr.x]="g.x - 1" y="0" [attr.width]="g.largura + 2" [attr.height]="altura" opacity="0" fill="none" style="stroke: var(--color-ring)" stroke-width="1.5" rx="3" />
              @for (b of g.barras; track $index) {
                <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.largura" [attr.height]="b.altura" rx="2" [style.fill]="b.cor" />
                @if (b.valor > 0) {
                  <text [attr.x]="b.x + b.largura / 2" [attr.y]="b.y - 3" text-anchor="middle" font-size="9" style="fill: var(--color-fg-2)">{{ b.valor }}</text>
                }
              }
              <text [attr.x]="g.x + g.largura / 2" [attr.y]="altura - 8" text-anchor="middle" font-size="9" style="fill: var(--color-fg-muted)">{{ g.rotulo }}</text>
            </g>
          }
        </svg>
        @if (dicaAtiva(); as dica) {
          <div role="tooltip" [id]="idDica" class="pointer-events-none absolute right-0 top-0 rounded-md border border-line-strong bg-surface-2 px-2 py-1 text-xs text-fg shadow-md">{{ dica }}</div>
        }
        <table class="sr-only">
          <caption>{{ titulo() }}</caption>
          <thead><tr><th scope="col">Semana</th>@for (s of series(); track s.nome) { <th scope="col">{{ s.nome }}</th> }</tr></thead>
          <tbody>
            @for (p of pontos(); track p.semana) {
              <tr><th scope="row">Semana de {{ rotulo(p.semana) }}</th>@for (v of p.valores; track $index) { <td>{{ v }}</td> }</tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class GraficoColunasComponent {
  protected readonly idDica = `grafico-dica-${proximoId++}`;
  readonly titulo = input.required<string>();
  readonly series = input.required<SerieDoGrafico[]>();
  readonly pontos = input.required<PontoDoGrafico[]>();
  readonly mensagemVazia = input.required<string>();

  protected readonly largura = L;
  protected readonly altura = A;
  protected readonly base = BASE;
  protected readonly esq = ESQ;
  protected readonly ativa = signal<number | null>(null);
  protected readonly rotulo = rotuloSemana;

  protected readonly vazio = computed(() => this.pontos().every((p) => p.valores.every((v) => v === 0)));
  protected readonly rotuloAria = computed(() => `${this.titulo()}: ${this.pontos().map((p) => `${rotuloSemana(p.semana)} ${this.descreve(p)}`).join('; ')}`);

  protected readonly grupos = computed(() => {
    const pontos = this.pontos();
    const max = Math.max(1, ...pontos.flatMap((p) => p.valores));
    const util = A - TOPO - BASE;
    const passo = (L - ESQ) / pontos.length;
    const largura = passo * 0.78;
    return pontos.map((p, i) => {
      const x = ESQ + i * passo + (passo - largura) / 2;
      const lb = largura / p.valores.length;
      return {
        semana: p.semana, x, largura, rotulo: rotuloSemana(p.semana), texto: `Semana de ${rotuloSemana(p.semana)}: ${this.descreve(p)}`,
        barras: p.valores.map((valor, j) => {
          const altura = (valor / max) * util;
          return { x: x + j * lb + 1, largura: lb - 2, altura, y: A - BASE - altura, valor, cor: this.series()[j].cor };
        }),
      };
    });
  });

  protected readonly dicaAtiva = computed(() => {
    const i = this.ativa();
    return i === null ? null : (this.grupos()[i]?.texto ?? null);
  });

  private descreve(p: PontoDoGrafico): string {
    return this.series().map((s, j) => `${s.nome} ${p.valores[j]}`).join(', ');
  }
}
