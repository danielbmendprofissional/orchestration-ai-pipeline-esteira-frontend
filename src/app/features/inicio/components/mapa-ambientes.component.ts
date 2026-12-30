import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';
import type { ProjetoDoPainel } from '../../entregas/painel-entregas.tipos';

/** Do mais calmo ao mais urgente: a posição é o peso usado para juntar os Projetos de uma Aplicação e para ordenar. */
const ESTADOS = [
  { id: 'livre', rotulo: 'Nada em andamento' },
  { id: 'ocupado', rotulo: 'Publicando ou esperando aprovação' },
  { id: 'em-fila', rotulo: 'Na fila' },
  { id: 'bloqueado', rotulo: 'Com problema' },
] as const;
const AMBIENTES = [
  { id: 'qa', rotulo: 'QA' },
  { id: 'hml', rotulo: 'Homologação' },
  { id: 'prd', rotulo: 'Produção' },
] as const;
type Ambiente = (typeof AMBIENTES)[number]['id'];

interface Celula {
  peso: number;
  texto: string;
  entregaId: string | null;
  detalhes: string[];
}
interface Linha {
  id: string;
  nome: string;
  peso: number;
  celulas: Record<Ambiente, Celula | null>;
}

function celula(projetos: ProjetoDoPainel[], ambiente: Ambiente): Celula | null {
  const itens = projetos.flatMap((p) => {
    const a = p[ambiente];
    return a ? [{ projeto: p.projeto?.nome ?? '', a, peso: Math.max(0, ESTADOS.findIndex((e) => e.id === a.estado)) }] : [];
  });
  if (!itens.length) return null;
  const pior = itens.reduce((x, y) => (y.peso > x.peso ? y : x));
  const versoes = [...new Set(itens.flatMap((i) => (i.a.versao ? [`v${i.a.versao}`] : [])))];
  return {
    peso: pior.peso,
    texto: pior.peso ? ESTADOS[pior.peso].rotulo : versoes.join(' · '),
    entregaId: pior.a.entregaId ?? null,
    detalhes: itens.map((i) => [i.projeto, ESTADOS[i.peso].rotulo, i.a.entregaNome, i.a.versao ? `v${i.a.versao}` : ''].filter(Boolean).join(' · ')),
  };
}

/**
 * "Quem está em cada ambiente" na tela Início: uma barra por ambiente com todas as Aplicações e, embaixo, só as que têm algo
 * acontecendo (as paradas aparecem pelo botão ou pela busca). Estado sempre em texto; célula com Entrega abre `/entregas/<id>`.
 */
@Component({
  selector: 'est-mapa-ambientes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PaginacaoComponent],
  host: { '(document:keydown.escape)': 'dica.set(null)' },
  styles: `
    :host { display: block; }
    .m-resumo { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 22px; margin-bottom: 12px; }
    h3 { display: flex; justify-content: space-between; gap: 8px; margin: 0 0 8px; font-size: 13px; font-weight: 600; }
    h3 span { color: var(--mu); font-weight: 400; }
    .m-barra { display: flex; gap: 2px; height: 14px; border-radius: 4px; overflow: hidden; }
    .m-barra button { min-width: 6px; border: 0; padding: 0; cursor: pointer; }
    .m-legenda { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-bottom: 16px; color: var(--tx2); font-size: 12.5px; }
    .m-legenda > span { display: flex; align-items: center; gap: 7px; }
    .m-q { width: 12px; height: 12px; border-radius: 3px; }
    .m-livre { background: #3a3a41; color: #e4e4e7; }
    .m-ocupado { background: #1d5fc4; color: #fff; }
    .m-em-fila { background: #fab219; color: #201600; }
    .m-bloqueado { background: #b92d2d; color: #fff; }
    .m-ferr { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
    .m-ferr input { min-width: 16rem; border: 1px solid var(--ln2); border-radius: 9px; background: var(--s1); color: var(--tx); padding: 7px 11px; font: inherit; }
    .m-grade { display: grid; gap: 6px; align-items: center; font-size: 13px; overflow-x: auto; }
    .m-cab { color: var(--mu); font-size: 12px; }
    .m-cel { display: flex; align-items: center; min-width: 0; height: 30px; border-radius: 6px; padding: 0 10px; font-size: 12px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; text-decoration: none; }
    .m-sem { border: 1px dashed var(--ln2); color: var(--mu); }
    .m-dica { position: fixed; z-index: 30; max-width: min(24rem, calc(100vw - 24px)); pointer-events: none; border: 1px solid var(--ln2); border-radius: 10px; background: var(--s2); box-shadow: 0 12px 32px #000c; padding: 10px 12px; font-size: 12.5px; color: var(--tx2); }
    .m-dica b { display: block; color: var(--tx); font-size: 13.5px; }
    .m-dica span { display: block; margin-top: 4px; }
  `,
  template: `
    <section data-testid="mapa-ambientes" aria-labelledby="t-amb" class="panel">
      <div class="ph"><h2 id="t-amb">Quem está em cada ambiente</h2></div>
      @if (!linhas().length) {
        <p class="py-6 text-center text-sm text-fg-muted">Nenhum Projeto para mostrar.</p>
      } @else {
        <p data-testid="mapa-total" class="mb-4 text-sm text-fg-muted">
          {{ linhas().length }} aplicações: {{ movimentadas() }} com algo acontecendo, {{ linhas().length - movimentadas() }} paradas.
        </p>

        <div class="m-resumo">
          @for (r of resumo(); track r.id) {
            <div>
              <h3>{{ r.rotulo }} <span>{{ r.comAlgo }} de {{ r.total }} com algo</span></h3>
              <div class="m-barra">
                @for (p of r.partes; track p.id) {
                  <button
                    type="button"
                    data-testid="mapa-barra"
                    [class]="'m-' + p.id"
                    [style.flex]="p.n"
                    [attr.aria-label]="r.rotulo + ': ' + p.n + ' ' + p.rotulo"
                    (click)="filtrar(r.id, p.peso)"
                    (mouseenter)="mostrar($event, r.rotulo, [p.n + ' · ' + p.rotulo])"
                    (focus)="mostrar($event, r.rotulo, [p.n + ' · ' + p.rotulo])"
                    (mouseleave)="dica.set(null)"
                    (blur)="dica.set(null)"
                  ></button>
                }
              </div>
            </div>
          }
        </div>

        <div class="m-legenda">
          @for (e of estados; track e.id) {
            <span><i [class]="'m-q m-' + e.id" aria-hidden="true"></i>{{ e.rotulo }}</span>
          }
          @if (rotuloDoFiltro(); as f) {
            <button type="button" data-testid="mapa-limpar" class="btn g sm" (click)="limpar()">Filtro: {{ f }} ✕</button>
          }
        </div>

        <div class="m-ferr">
          <input type="search" data-testid="mapa-busca" aria-label="Buscar aplicação" placeholder="Buscar qualquer aplicação" [value]="busca()" (input)="buscar($any($event.target).value)" />
          <button type="button" data-testid="mapa-todas" class="btn g sm" [attr.aria-pressed]="todas()" (click)="alternarTodas()">
            {{ todas() ? 'Esconder as paradas' : 'Mostrar também as paradas' }}
          </button>
        </div>

        @if (!paginas.total()) {
          <p data-testid="mapa-vazio" class="py-6 text-center text-sm text-fg-muted">{{ busca().trim() ? 'Nenhuma aplicação com esse nome.' : 'Nada acontecendo em nenhum ambiente.' }}</p>
        } @else {
          <div role="table" aria-labelledby="t-amb" class="m-grade" [style.grid-template-columns]="'minmax(7rem, 1fr) repeat(' + colunas().length + ', minmax(8rem, 1.4fr))'">
            <div role="row" class="contents m-cab">
              <span role="columnheader">Aplicação</span>
              @for (a of colunas(); track a.id) { <span role="columnheader">{{ a.rotulo }}</span> }
            </div>
            @for (l of paginas.visiveis(); track l.id) {
              <div role="row" class="contents" data-testid="mapa-linha">
                <span role="rowheader" class="truncate text-fg">{{ l.nome }}</span>
                @for (a of colunas(); track a.id) {
                  <span role="cell" class="min-w-0">
                    @if (l.celulas[a.id]; as c) {
                      @if (c.entregaId) {
                        <a [class]="'m-cel m-' + estados[c.peso].id" [routerLink]="['/entregas', c.entregaId]" (mouseenter)="mostrar($event, l.nome + ' · ' + a.rotulo, c.detalhes)" (focus)="mostrar($event, l.nome + ' · ' + a.rotulo, c.detalhes)" (mouseleave)="dica.set(null)" (blur)="dica.set(null)">{{ c.texto || estados[c.peso].rotulo }}</a>
                      } @else {
                        <span tabindex="0" [class]="'m-cel m-' + estados[c.peso].id" (mouseenter)="mostrar($event, l.nome + ' · ' + a.rotulo, c.detalhes)" (focus)="mostrar($event, l.nome + ' · ' + a.rotulo, c.detalhes)" (mouseleave)="dica.set(null)" (blur)="dica.set(null)">
                          <span [class.sr-only]="!c.texto">{{ c.texto || estados[0].rotulo }}</span>
                        </span>
                      }
                    } @else {
                      <span class="m-cel m-sem">não tem</span>
                    }
                  </span>
                }
              </div>
            }
          </div>
          <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
        }
      }

      @if (dica(); as d) {
        <div class="m-dica" role="tooltip" [style.left.px]="d.x" [style.top.px]="d.y">
          <b>{{ d.titulo }}</b>
          @for (t of d.textos; track $index) { <span>{{ t }}</span> }
        </div>
      }
    </section>
  `,
})
export class MapaAmbientesComponent {
  readonly projetos = input.required<ProjetoDoPainel[]>();

  protected readonly estados = ESTADOS;
  protected readonly busca = signal('');
  protected readonly todas = signal(false);
  private readonly filtro = signal<{ ambiente: Ambiente; peso: number } | null>(null);
  protected readonly dica = signal<{ x: number; y: number; titulo: string; textos: string[] } | null>(null);

  protected readonly linhas = computed<Linha[]>(() => {
    const porAplicacao = new Map<string, ProjetoDoPainel[]>();
    for (const p of this.projetos()) {
      const id = p.aplicacao?.id ?? '';
      porAplicacao.set(id, [...(porAplicacao.get(id) ?? []), p]);
    }
    return [...porAplicacao]
      .map(([id, projetos]) => {
        const celulas = { qa: celula(projetos, 'qa'), hml: celula(projetos, 'hml'), prd: celula(projetos, 'prd') };
        return { id, nome: projetos[0].aplicacao?.nome ?? '', celulas, peso: Math.max(...AMBIENTES.map((a) => celulas[a.id]?.peso ?? 0)) };
      })
      .sort((a, b) => b.peso - a.peso || a.nome.localeCompare(b.nome, 'pt-BR'));
  });
  protected readonly movimentadas = computed(() => this.linhas().filter((l) => l.peso > 0).length);
  /** HML que ninguém tem não aparece (ADR-0023). */
  protected readonly colunas = computed(() => AMBIENTES.filter((a) => this.linhas().some((l) => l.celulas[a.id])));
  protected readonly resumo = computed(() =>
    this.colunas().map((a) => {
      const celulas = this.linhas().flatMap((l) => l.celulas[a.id] ?? []);
      const partes = ESTADOS.map((e, peso) => ({ ...e, peso, n: celulas.filter((c) => c.peso === peso).length })).filter((p) => p.n);
      return { ...a, total: celulas.length, comAlgo: celulas.filter((c) => c.peso > 0).length, partes };
    }));
  protected readonly rotuloDoFiltro = computed(() => {
    const f = this.filtro();
    return f ? `${AMBIENTES.find((a) => a.id === f.ambiente)!.rotulo}, ${ESTADOS[f.peso].rotulo}` : null;
  });
  /** A busca acha qualquer Aplicação; sem busca vale o filtro da barra e, sem ele, só quem tem algo acontecendo. */
  private readonly filtradas = computed(() => {
    const termo = this.busca().trim().toLowerCase();
    const filtro = this.filtro();
    return this.linhas().filter((l) => {
      if (termo) return l.nome.toLowerCase().includes(termo);
      if (filtro) return l.celulas[filtro.ambiente]?.peso === filtro.peso;
      return this.todas() || l.peso > 0;
    });
  });
  protected readonly paginas = paginar(this.filtradas);

  protected buscar(texto: string): void {
    this.busca.set(texto);
    this.paginas.irPara(1);
  }

  protected filtrar(ambiente: Ambiente, peso: number): void {
    this.busca.set('');
    this.filtro.set({ ambiente, peso });
    this.paginas.irPara(1);
  }

  protected limpar(): void {
    this.filtro.set(null);
    this.paginas.irPara(1);
  }

  protected alternarTodas(): void {
    this.filtro.set(null);
    this.todas.update((v) => !v);
    this.paginas.irPara(1);
  }

  protected mostrar(evento: Event, titulo: string, textos: string[]): void {
    const r = (evento.target as HTMLElement).getBoundingClientRect();
    const altura = 40 + textos.length * 22;
    this.dica.set({ titulo, textos, x: Math.max(8, Math.min(r.left, window.innerWidth - 392)), y: r.bottom + altura > window.innerHeight ? r.top - altura : r.bottom + 8 });
  }
}
