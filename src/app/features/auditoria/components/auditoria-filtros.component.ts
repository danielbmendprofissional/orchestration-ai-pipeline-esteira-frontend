import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideFlag, lucideLayers, lucideLayoutGrid, lucideListChecks, lucideRocket, lucideSearch, lucideShield, lucideShieldCheck, lucideUserCheck, lucideUsers, lucideX,
} from '@ng-icons/lucide';
import type { MudancaDeFiltro } from '../auditoria.service';
import { CATEGORIAS } from '../auditoria.apresentacao';
import { encurtar } from '../auditoria.textos';
import type { AplicacaoDoRegistro, CategoriaContagem, FiltroAuditoria, PessoaDoFiltro } from '../auditoria.tipos';

const ATRASO_DA_BUSCA_MS = 300;
/**
 * Filtros da Auditoria: busca, Aplicação, Quem, período, chips de categoria com contagem e o chip "Só <código>".
 * Os filtros são do pai (`filtro`); este componente só emite a mudança. A API só devolve as Aplicações em que a pessoa
 * tem papel, então um `select` basta (não é a lista inteira do cadastro).
 */
@Component({
  selector: 'est-auditoria-filtros',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon],
  providers: [
    provideIcons({ lucideFlag, lucideLayers, lucideLayoutGrid, lucideListChecks, lucideRocket, lucideSearch, lucideShield, lucideShieldCheck, lucideUserCheck, lucideUsers, lucideX }),
  ],
  template: `
    <div class="filtrobar">
      <label class="campo">
        <ng-icon name="lucideSearch" size="16" aria-hidden="true" />
        <input
          type="search"
          data-testid="filtro-busca"
          aria-label="Buscar na auditoria"
          placeholder="Buscar por pessoa, código ou texto"
          [value]="filtro().busca ?? ''"
          (input)="digitou($any($event.target).value)"
        />
      </label>
      <select data-testid="filtro-aplicacao" aria-label="Aplicação" class="sel" (change)="filtrar.emit({ aplicacaoId: valor($event) || undefined })">
        <option value="" [selected]="!filtro().aplicacaoId">Todas as aplicações</option>
        @for (a of aplicacoes(); track a.id) {
          <option [value]="a.id" [selected]="a.id === filtro().aplicacaoId">{{ a.nome }}</option>
        }
      </select>
      <select data-testid="filtro-quem" aria-label="Quem" class="sel" (change)="filtrar.emit({ quem: valor($event) || undefined })">
        <option value="" [selected]="!filtro().quem">Qualquer pessoa</option>
        @for (p of pessoas(); track p.id) {
          <option [value]="p.id" [selected]="p.id === filtro().quem">{{ p.nome }}</option>
        }
      </select>
      <select data-testid="filtro-periodo" aria-label="Período" class="sel" (change)="mudouPeriodo(valor($event))">
        @for (o of periodos; track o.valor) {
          <option [value]="o.valor" [selected]="o.valor === periodoAtual()">{{ o.rotulo }}</option>
        }
      </select>
    </div>

    <div role="group" aria-label="Tipo de registro" class="filtros">
      <button type="button" data-testid="categoria" class="f" [class.on]="!filtro().categoria" [attr.aria-pressed]="!filtro().categoria" (click)="filtrar.emit({ categoria: undefined })">
        Todos <span class="n">{{ totalGeral() }}</span>
      </button>
      @for (c of categorias_; track c.chave) {
        <button type="button" data-testid="categoria" class="f" [class.on]="filtro().categoria === c.chave" [attr.aria-pressed]="filtro().categoria === c.chave" (click)="filtrar.emit({ categoria: c.chave })">
          {{ c.rotulo }} <span class="n">{{ contagem(c.chave) }}</span>
        </button>
      }
    </div>

    @if (filtro().objeto; as objeto) {
      <span data-testid="chip-objeto" class="ativo">
        Só <span class="mono" [attr.title]="objeto">{{ curto(objeto) }}</span>
        <button type="button" data-testid="chip-objeto-limpar" [attr.aria-label]="'Tirar o filtro do objeto ' + curto(objeto)" (click)="limparObjeto.emit()">
          <ng-icon name="lucideX" size="12" aria-hidden="true" />
        </button>
      </span>
    }
  `,
})
export class AuditoriaFiltrosComponent {
  readonly filtro = input.required<FiltroAuditoria>();
  readonly aplicacoes = input<AplicacaoDoRegistro[]>([]);
  readonly pessoas = input<PessoaDoFiltro[]>([]);
  readonly categorias = input<CategoriaContagem[]>([]);
  readonly filtrar = output<MudancaDeFiltro>();
  readonly limparObjeto = output<void>();

  protected readonly curto = encurtar;
  protected readonly categorias_ = CATEGORIAS;
  protected readonly periodos = [
    { valor: '7', rotulo: 'Últimos 7 dias' },
    { valor: '30', rotulo: 'Últimos 30 dias' },
    { valor: '90', rotulo: 'Últimos 90 dias' },
    { valor: 'tudo', rotulo: 'Tudo' },
  ];
  protected readonly periodoAtual = computed(() => (this.filtro().periodoDias === null ? 'tudo' : String(this.filtro().periodoDias ?? 30)));
  protected readonly totalGeral = computed(() => this.categorias().reduce((soma, c) => soma + c.total, 0));

  private temporizador: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
  }

  protected contagem(chave: string): number {
    return this.categorias().find((c) => c.categoria === chave)?.total ?? 0;
  }

  protected valor(evento: Event): string {
    return (evento.target as HTMLSelectElement).value;
  }

  protected mudouPeriodo(valor: string): void {
    this.filtrar.emit({ periodoDias: valor === 'tudo' ? null : (Number(valor) as 7 | 30 | 90) });
  }

  /** A busca espera a pessoa parar de digitar; uma consulta por pausa, não por tecla. */
  protected digitou(texto: string): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.filtrar.emit({ busca: texto }), ATRASO_DA_BUSCA_MS);
  }
}
