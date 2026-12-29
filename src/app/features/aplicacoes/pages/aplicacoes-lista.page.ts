import { ChangeDetectionStrategy, Component, OnInit, ViewEncapsulation, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronRight, lucideLayoutGrid, lucidePlus, lucideSearch } from '@ng-icons/lucide';
import { AplicacaoGavetaComponent } from '../components/aplicacao-gaveta.component';
import { AplicacoesService, TAMANHO_DA_PAGINA, type Situacao } from '../aplicacoes.service';
import type { ColunaOrdenavel } from '../aplicacoes.tipos';

const PAPEIS: Record<string, string> = {
  analista: 'Analista', membro: 'Membro', 'aprovador-tecnico': 'Aprovador técnico', 'aprovador-negocio': 'Aprovador de negócio', publicador: 'Publicador',
};

const SITUACOES: { valor: Situacao; rotulo: string }[] = [
  { valor: 'ativas', rotulo: 'Ativas' },
  { valor: 'inativas', rotulo: 'Inativas' },
  { valor: 'todas', rotulo: 'Todas' },
];

@Component({
  selector: 'est-aplicacoes-lista-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [provideIcons({ lucideChevronRight, lucideLayoutGrid, lucidePlus, lucideSearch })],
  encapsulation: ViewEncapsulation.None,
  styleUrl: '../../../../proto/aplicacoes.css',
  imports: [NgIcon, RouterLink, AplicacaoGavetaComponent],
  template: `
    <div class="crumb"><ng-icon class="i" name="lucideLayoutGrid" aria-hidden="true" />Aplicações</div>
    <div class="topo">
      <h1>Aplicações</h1>
      @if (dominio.podeCriar()) {
        <button type="button" class="btn p" (click)="abrirNova()"><ng-icon class="i" name="lucidePlus" aria-hidden="true" />Nova aplicação</button>
      }
    </div>

    <div class="filtrobar">
      <label class="campo">
        <ng-icon class="i" name="lucideSearch" aria-hidden="true" />
        <input type="search" aria-label="Buscar aplicação" placeholder="Buscar por nome, sigla ou grupo" [value]="dominio.busca()" (change)="dominio.buscar($any($event.target).value)" />
      </label>
      <div role="group" aria-label="Situação" class="filtros" style="margin:0">
        @for (s of situacoes; track s.valor) {
          <button type="button" class="f" [class.on]="dominio.situacaoAtual() === s.valor" [attr.aria-pressed]="dominio.situacaoAtual() === s.valor" (click)="dominio.filtrarPorSituacao(s.valor)"
          >{{ s.rotulo }}@if (dominio.contagens?.(); as c) { <span class="n">{{ c[s.valor] }}</span> }
          </button>
        }
      </div>
    </div>

    @if (dominio.indisponivel()) {
      <p class="empty" role="status">Esta área ainda não está disponível neste ambiente.</p>
    } @else if (dominio.falhouAoCarregar()) {
      <p class="erro-tx" role="alert">Não foi possível carregar as aplicações.</p>
    } @else {
      @if (dominio.pagina()?.itens?.length) {
        <div class="lista">
          <div class="cab">
            <button type="button" [attr.aria-label]="'Aplicação: ordenar' + ordemTexto('nome')" (click)="dominio.ordenarPor('nome')">Aplicação</button>
            <button type="button" [attr.aria-label]="'Grupo do GitLab: ordenar' + ordemTexto('grupo')" (click)="dominio.ordenarPor('grupo')">Grupo do GitLab</button>
            <button type="button" [attr.aria-label]="'Projetos: ordenar' + ordemTexto('quantidadeProjetos')" (click)="dominio.ordenarPor('quantidadeProjetos')">Projetos</button>
            <span>Entregas abertas</span><span>Seus papéis</span><span></span>
          </div>
          @for (a of dominio.pagina()!.itens; track a.id) {
            <a class="apl" [class.inativa]="!a.ativa" [routerLink]="['/aplicacoes', a.id]">
              <div>
                <div class="nome">{{ a.nome }}@if (!a.ativa) { <span class="pill">inativa</span> }</div>
                <div class="sub2 mono">{{ a.sigla }}</div>
              </div>
              <span class="mono" style="color:var(--tx2)">{{ a.grupo }}</span>
              <span>{{ a.quantidadeProjetos }}</span>
              <span data-testid="entregas-abertas" [style.color]="a.entregasAbertas ? null : 'var(--di)'">{{ a.entregasAbertas || 'nenhuma' }}</span>
              <span class="papeis" data-testid="seus-papeis">
                @for (p of papeis(a.seusPapeis ?? undefined); track p) { <span class="pill" [class.blue]="p === 'MOR'">{{ p }}</span> } @empty { — }
              </span>
              <ng-icon class="i" name="lucideChevronRight" aria-hidden="true" />
            </a>
          }
        </div>
      } @else if (!dominio.carregando()) {
        <div class="empty">
          @if (dominio.comFiltro()) {
            <b>Nenhuma aplicação com esses filtros</b>
          } @else {
            <p>Nenhuma aplicação cadastrada ainda.@if (dominio.podeCriar()) { Crie a primeira em "Nova aplicação". }</p>
          }
        </div>
      }

      @if (dominio.pagina(); as pg) {
        @if (pg.total) {
          <nav class="pagl" aria-label="Paginação">
            <span>{{ faixa(pg.pagina, pg.total) }}</span>
            @if (pg.totalPaginas > 1) {
              <div class="nums">
                <button type="button" aria-label="Página anterior" [disabled]="pg.pagina <= 1" (click)="irPara(pg.pagina - 1)">‹</button>
                @for (n of janela(pg.pagina, pg.totalPaginas); track n) {
                  <button type="button" [class.on]="n === pg.pagina" [attr.aria-current]="n === pg.pagina ? 'page' : null" (click)="irPara(n)">{{ n }}</button>
                }
                <button type="button" aria-label="Próxima página" [disabled]="pg.pagina >= pg.totalPaginas" (click)="irPara(pg.pagina + 1)">›</button>
              </div>
            }
          </nav>
        }
      }
    }

    <est-aplicacao-gaveta modo="nova" [salvar]="criar" [consultarGrupo]="consultarGrupo" [(aberta)]="gavetaAberta" />
  `,
})
export class AplicacoesListaPage implements OnInit {
  protected readonly dominio = inject(AplicacoesService);
  protected readonly situacoes = SITUACOES;
  protected readonly gavetaAberta = signal(false);
  private readonly gaveta = viewChild.required(AplicacaoGavetaComponent);

  protected readonly consultarGrupo = (caminho: string) => this.dominio.consultarGrupo(caminho);
  protected readonly criar = (v: { nome: string; sigla: string; grupoGitLab: string }) => this.dominio.criar(v);

  ngOnInit(): void {
    void this.dominio.carregarLista();
    void this.dominio.carregarContagens?.();
  }

  /** Sem papel nenhum e mesmo assim na lista: só o MOR vê Aplicação em que não tem papel. */
  protected papeis(lidos: string[] | undefined): string[] {
    if (!lidos) return [];
    return lidos.length ? lidos.map((p) => PAPEIS[p] ?? p) : ['MOR'];
  }

  protected abrirNova(): void {
    this.gaveta().preparar();
    this.gavetaAberta.set(true);
  }

  protected irPara(pagina: number): void {
    void this.dominio.irParaPagina(pagina);
  }

  protected faixa(pagina: number, total: number): string {
    const inicio = (pagina - 1) * TAMANHO_DA_PAGINA;
    return `${inicio + 1}–${Math.min(total, inicio + TAMANHO_DA_PAGINA)} de ${total}`;
  }

  protected janela(atual: number, paginas: number): number[] {
    return Array.from({ length: paginas }, (_, i) => i + 1).filter((n) => n === 1 || n === paginas || Math.abs(n - atual) <= 2);
  }

  protected ordemTexto(coluna: ColunaOrdenavel): string {
    const o = this.dominio.ordenacao();
    return o?.sort === coluna ? (o.order === 'asc' ? ' (crescente)' : ' (decrescente)') : '';
  }
}
