import { ChangeDetectionStrategy, Component, computed, input, output, signal, type Signal } from '@angular/core';

export type Sentido = 'asc' | 'desc';
export interface Ordem<C extends string = string> {
  coluna: C;
  sentido: Sentido;
}

/** Ordem seguinte ao clique, para a lista que a API ordena: crescente e, clicando de novo, decrescente. */
export function proximaOrdem<C extends string>(atual: Ordem<C> | null, coluna: C): Ordem<C> {
  return { coluna, sentido: atual?.coluna === coluna && atual.sentido === 'asc' ? 'desc' : 'asc' };
}

export const sentidoDe = (ordem: Ordem | null, coluna: string): Sentido | null => (ordem?.coluna === coluna ? ordem.sentido : null);

export const ariaDe = (ordem: Ordem | null, coluna: string): 'ascending' | 'descending' | null => {
  const s = sentidoDe(ordem, coluna);
  return s ? (s === 'asc' ? 'ascending' : 'descending') : null;
};

const texto = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/** Números por valor e texto em ordem natural (B2 antes de B10); o que não tem valor fica sempre no fim. */
function comparar(a: unknown, b: unknown, sentido: Sentido): number {
  const vazioA = a === null || a === undefined || a === '';
  const vazioB = b === null || b === undefined || b === '';
  if (vazioA || vazioB) return vazioA && vazioB ? 0 : vazioA ? 1 : -1;
  const r = typeof a === 'number' && typeof b === 'number' ? a - b : texto.compare(String(a), String(b));
  return sentido === 'asc' ? r : -r;
}

/**
 * Ordenação na tela, para a lista que a API devolve inteira; entra antes da paginação. `inicial` é a ordem de quem abre
 * (o mais recente primeiro); sem ela, fica a ordem da API. O clique alterna entre crescente e decrescente.
 */
export function ordenar<T, C extends string>(itens: Signal<readonly T[]>, colunas: Record<C, (item: T) => unknown>, inicial?: Ordem<NoInfer<C>>) {
  const ordem = signal<Ordem<C> | null>(inicial ?? null);
  return {
    linhas: computed(() => {
      const o = ordem();
      return o ? [...itens()].sort((a, b) => comparar(colunas[o.coluna](a), colunas[o.coluna](b), o.sentido)) : itens();
    }),
    sentido: (coluna: C): Sentido | null => (ordem()?.coluna === coluna ? ordem()!.sentido : null),
    aria: (coluna: C): 'ascending' | 'descending' | null => (ordem()?.coluna === coluna ? (ordem()!.sentido === 'asc' ? 'ascending' : 'descending') : null),
    por: (coluna: C) => ordem.update((o) => ({ coluna, sentido: o?.coluna === coluna && o.sentido === 'asc' ? 'desc' : 'asc' })),
  };
}

/** Título de coluna clicável, com as duas setas; a ativa fica acesa. O `aria-sort` fica na célula de quem usa. */
@Component({
  selector: 'est-ordenar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="ord" [attr.aria-label]="nomeAcessivel()" (click)="alternar.emit()">
      <ng-content />
      <span class="setas" aria-hidden="true"><span class="sobe" [class.on]="sentido() === 'asc'"></span><span class="desce" [class.on]="sentido() === 'desc'"></span></span>
    </button>
  `,
})
export class OrdenarColuna {
  readonly sentido = input<Sentido | null>(null);
  readonly alternar = output<void>();
  /** Nome da coluna, onde não há célula de tabela para levar o `aria-sort`: o sentido entra no nome do botão. */
  readonly rotulo = input<string>();
  protected readonly nomeAcessivel = computed(() => {
    const nome = this.rotulo();
    if (!nome) return null;
    const s = this.sentido();
    return `${nome}: ordenar${s ? (s === 'asc' ? ' (crescente)' : ' (decrescente)') : ''}`;
  });
}
