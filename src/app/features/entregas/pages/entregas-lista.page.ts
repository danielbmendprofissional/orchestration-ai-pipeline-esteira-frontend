import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AuditoriaPaginacaoComponent } from '../../auditoria/components/auditoria-paginacao.component';
import { FiltroAplicacoesComponent } from '../../fatias/components/filtro-aplicacoes.component';
import { HotfixesPedidosComponent, type DecisaoPedida } from '../components/hotfixes-pedidos.component';
import { EntregasListaComponent } from '../components/entregas-lista.component';
import { mensagemDoErroDeHotfix } from '../hotfixes-pedidos.apresentacao';
import { HotfixesPedidosService } from '../hotfixes-pedidos.service';
import { ListaDeEntregasService, TAMANHO_DA_PAGINA_DE_ENTREGAS } from '../lista-entregas.service';
import type { GrupoDeEntrega } from '../lista-entregas.tipos';
import { lerConsulta, paraParams, type ConsultaDaLista } from '../lista-entregas.url';

const ABAS: { id: GrupoDeEntrega; rotulo: string }[] = [
  { id: 'abertas', rotulo: 'Abertas' },
  { id: 'concluidas', rotulo: 'Concluídas' },
  { id: 'canceladas', rotulo: 'Canceladas' },
  { id: 'todas', rotulo: 'Todas' },
];

const CHIP =
  'inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong bg-surface-1 px-3 text-xs font-semibold text-fg-2 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-fg aria-pressed:border-brand-hover aria-pressed:bg-brand-soft aria-pressed:text-fg';

const MAXIMO_RECENTES = 5;

/**
 * Lista de Entregas (E1c, `/entregas`): abas com contagem, busca, filtro de Aplicações, páginas e uma linha por Entrega das
 * Aplicações em que a pessoa tem papel. A URL é a fonte: os gestos só navegam, e a mudança da URL é que carrega.
 */
@Component({
  selector: 'est-entregas-lista-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, HlmButtonImports, EntregasListaComponent, HotfixesPedidosComponent, FiltroAplicacoesComponent, AuditoriaPaginacaoComponent],
  template: `
    <section data-testid="entregas-page" class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-3xl font-semibold tracking-tight text-fg">Entregas</h1>
        <div class="flex flex-wrap items-center gap-2">
          @if (comHotfixes) {
            <a hlmBtn variant="outline" data-testid="pedir-hotfix" routerLink="/entregas/pedir-hotfix">Pedir hotfix</a>
          }
          @if (temPainelDeFatias) {
            <a hlmBtn data-testid="escolher-fatias" routerLink="/fatias">Escolher Fatias</a>
          }
        </div>
      </div>

      @if (comHotfixes) {
        <est-hotfixes-pedidos
          [itens]="hotfixes.itens()"
          [avisos]="hotfixes.avisos()"
          [carregando]="hotfixes.carregando()"
          [falhou]="hotfixes.falhou()"
          [ocupados]="hotfixes.decidindo()"
          [erro]="erroDeHotfix()"
          (decidir)="decidirHotfix($event)"
          (tentarDeNovo)="hotfixes.carregar()"
        />
      }

      <div role="group" aria-label="Situação da Entrega" class="flex flex-wrap items-center gap-2">
        @for (a of abas; track a.id) {
          <button type="button" data-testid="aba" [class]="chip" [attr.aria-pressed]="entregas.grupo() === a.id" (click)="ir({ grupo: a.id })">
            {{ a.rotulo }}
            @if (entregas.contagens(); as c) { <span class="font-mono font-normal text-fg-muted">{{ c[a.id] }}</span> }
          </button>
        }
      </div>

      <div role="search" aria-label="Filtros das Entregas" class="flex flex-wrap items-center gap-2">
        <est-filtro-aplicacoes
          [aplicacoes]="entregas.aplicacoes()"
          [selecionadas]="entregas.consulta().aplicacaoIds"
          [recentes]="recentes()"
          (mudou)="escolherAplicacoes($event)"
        />
        <input
          type="search"
          class="h-9 min-w-56 rounded-lg border border-line-strong bg-surface-1 px-3 text-sm text-fg placeholder:text-fg-dim focus-visible:border-brand-hover focus-visible:shadow-focus focus-visible:outline-none"
          aria-label="Buscar Entrega"
          placeholder="Nome, Fatia ou versão"
          [value]="entregas.consulta().busca"
          (change)="ir({ busca: $any($event.target).value.trim() })"
        />
        @if (entregas.comFiltro()) {
          <button hlmBtn type="button" size="sm" variant="ghost" data-testid="limpar-filtros" (click)="ir({ busca: '', aplicacaoIds: [] })">Limpar filtros</button>
        }
        @if (entregas.falhouAplicacoes()) {
          <span role="alert" data-testid="aplicacoes-falhou" class="text-sm text-bad-fg">Não foi possível carregar as Aplicações.</span>
        }
      </div>

      <est-entregas-lista
        [itens]="entregas.itens()"
        [grupo]="entregas.grupo()"
        [carregando]="entregas.carregando()"
        [falhou]="entregas.falhou()"
        [vazio]="entregas.vazio()"
        [comFiltro]="entregas.comFiltro()"
        (tentarDeNovo)="entregas.carregar()"
      />

      <est-auditoria-paginacao
        [pagina]="entregas.consulta().pagina"
        [totalPaginas]="entregas.totalPaginas()"
        [total]="entregas.total()"
        [tamanho]="tamanho"
        (irPara)="ir({ pagina: $event })"
      />
    </section>
  `,
})
export class EntregasListaPage {
  protected readonly entregas = inject(ListaDeEntregasService);
  private readonly flags = inject(FeatureFlagsService);
  protected readonly hotfixes = inject(HotfixesPedidosService);
  protected readonly temPainelDeFatias = this.flags.isEnabled('P1');
  /** E3c: sem a flag não há pedido de leitura nem bloco. */
  protected readonly comHotfixes = this.flags.isEnabled('E3c');
  protected readonly erroDeHotfix = computed(() => {
    const chave = this.hotfixes.erroEm();
    return chave ? { chave, mensagem: mensagemDoErroDeHotfix(this.hotfixes.erroDaDecisao()) } : null;
  });
  protected readonly abas = ABAS;
  protected readonly chip = CHIP;
  protected readonly tamanho = TAMANHO_DA_PAGINA_DE_ENTREGAS;
  /** Aplicações escolhidas há pouco, só nesta visita (nada no navegador). */
  protected readonly recentes = signal<string[]>([]);

  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  constructor() {
    this.entregas.reiniciar();
    void this.entregas.carregarAplicacoes();
    if (this.comHotfixes) {
      this.hotfixes.reiniciar();
      void this.hotfixes.carregar();
    }
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => void this.entregas.aplicar(lerConsulta(params)));
    // Link antigo ou lista que encolheu: a página além da última vai para a última, sem entrar no histórico.
    effect(() => {
      const ultima = this.entregas.totalPaginas();
      if (ultima > 0 && this.entregas.consulta().pagina > ultima) void this.ir({ pagina: ultima }, true);
    });
  }

  /** Põe a escolha na URL; o que não for pedir página volta à 1. */
  protected ir(mudanca: Partial<ConsultaDaLista>, replaceUrl = false): Promise<boolean> {
    const consulta = { ...this.entregas.consulta(), pagina: 1, ...mudanca };
    return this.router.navigate([], { relativeTo: this.rota, queryParams: paraParams(consulta), replaceUrl });
  }

  protected decidirHotfix({ hotfix, decisao, texto }: DecisaoPedida): void {
    void this.hotfixes.decidir(hotfix, decisao, texto);
  }

  protected escolherAplicacoes(ids: string[]): void {
    this.recentes.update((atuais) => [...new Set([...ids.filter((id) => !atuais.includes(id)), ...atuais])].slice(0, MAXIMO_RECENTES));
    void this.ir({ aplicacaoIds: ids });
  }
}
