import { computed, signal, type Signal } from '@angular/core';

export const TAMANHOS_DE_PAGINA = [5, 10, 20];
export const TAMANHO_INICIAL_DA_PAGINA = 10;

export function janelaDePaginas(atual: number, total: number): (number | '…')[] {
  const visiveis = [...new Set([1, 2, atual - 1, atual, atual + 1, total - 1, total].filter((p) => p >= 1 && p <= total))].sort((a, b) => a - b);
  const janela: (number | '…')[] = [];
  visiveis.forEach((p, i) => {
    if (i > 0 && p - visiveis[i - 1] > 1) janela.push('…');
    janela.push(p);
  });
  return janela;
}

/** Paginação na tela, para a lista que a API devolve inteira. A página pedida nunca passa da última (a lista encolhe). */
export function paginar<T>(itens: Signal<readonly T[]>) {
  const tamanho = signal(TAMANHO_INICIAL_DA_PAGINA);
  const pedida = signal(1);
  const total = computed(() => itens().length);
  const totalPaginas = computed(() => Math.max(1, Math.ceil(total() / tamanho())));
  const pagina = computed(() => Math.min(pedida(), totalPaginas()));
  return {
    tamanho: tamanho.asReadonly(),
    total,
    totalPaginas,
    pagina,
    visiveis: computed(() => itens().slice((pagina() - 1) * tamanho(), pagina() * tamanho())),
    irPara: (p: number) => pedida.set(Math.max(1, Math.trunc(p))),
    mudarTamanho: (t: number) => {
      tamanho.set(t);
      pedida.set(1);
    },
  };
}
