import type { ItemDaCaixa, TipoDeItem } from './aguardando.tipos';

export interface SecoesDaCaixa {
  decisoes: ItemDaCaixa[];
  paraCorrigir: ItemDaCaixa[];
  paraAcompanhar: ItemDaCaixa[];
}

/** Agrupa mantendo a ordem recebida: a API já manda do mais antigo. */
export function separarPorSecao(itens: readonly ItemDaCaixa[]): SecoesDaCaixa {
  return {
    decisoes: itens.filter((i) => i.secao === 'decisoes'),
    paraCorrigir: itens.filter((i) => i.secao === 'para-corrigir'),
    paraAcompanhar: itens.filter((i) => i.secao === 'para-acompanhar'),
  };
}

/** "2 decisões · 1 para corrigir"; sem nada, o texto do estado vazio. */
export function resumoDaCaixa(itens: readonly ItemDaCaixa[]): string {
  const s = separarPorSecao(itens);
  const partes = [
    s.decisoes.length ? `${s.decisoes.length} ${s.decisoes.length === 1 ? 'decisão' : 'decisões'}` : '',
    s.paraCorrigir.length ? `${s.paraCorrigir.length} para corrigir` : '',
    s.paraAcompanhar.length ? `${s.paraAcompanhar.length} para acompanhar` : '',
  ].filter(Boolean);
  return partes.length ? partes.join(' · ') : 'Nada esperando por você';
}

/** "há 5 min", "há 2 h", "há 3 dias". */
export function haQuanto(minutos: number): string {
  if (minutos < 1) return 'agora há pouco';
  if (minutos < 60) return `há ${Math.floor(minutos)} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

export interface RotaDoItem {
  caminho: string[];
  queryParams?: Record<string, string>;
}

/**
 * Para onde o item leva no computador. O id é `<tipo>:<id>[:<etapa>]`; a folha de decisão (`item.link`, E3b.6) é outro caminho.
 * Só o formato do id é lido aqui; a regra de quem pode decidir continua da API.
 */
export function rotaDoItem(item: Pick<ItemDaCaixa, 'id' | 'tipo'>): RotaDoItem {
  const [, id = '', resto = ''] = item.id.split(':');
  switch (item.tipo) {
    case 'aprovar-excecao':
    case 'excecao-vencendo':
    case 'excecao-pendente':
      return { caminho: ['/excecoes', id] };
    case 'aprovar-fatia':
      return { caminho: ['/fatias'] };
    case 'hotfix-pronto':
      return { caminho: ['/entregas/abrir'], queryParams: { hotfix: resto, aplicacao: id } };
    case 'pedido-hotfix':
      return { caminho: ['/entregas'] };
    default:
      return { caminho: ['/entregas', id] };
  }
}

const ACAO: Partial<Record<TipoDeItem, string>> = {
  'aprovar-fatia': 'Revisar', 'aprovar-excecao': 'Decidir', 'liberar-fatias': 'Ler notas e liberar', 'hotfix-pronto': 'Abrir Entrega',
  'corrigir-gate': 'Ver o bloqueio', 'corrigir-reprovada': 'Ver o comentário', 'excecao-vencendo': 'Renovar ou corrigir', 'liberacao-atrasada': 'Liberar',
};
/** Texto do botão da linha; aprovar Etapa e confirmar produção repetem o título, que já é a ação ("Aprovar QA"). */
export function acaoDoItem(item: Pick<ItemDaCaixa, 'tipo' | 'titulo'>): string {
  if (item.tipo === 'aprovar-etapa' || item.tipo === 'confirmar-producao') return item.titulo;
  return ACAO[item.tipo] ?? 'Abrir';
}

const ICONE: Record<TipoDeItem, string> = {
  'aprovar-etapa': 'lucideFlaskConical', 'confirmar-producao': 'lucideRocket', 'liberar-fatias': 'lucideBriefcase', 'aprovar-fatia': 'lucideGitPullRequest',
  'aprovar-excecao': 'lucideShield', 'hotfix-pronto': 'lucideTriangleAlert', 'corrigir-gate': 'lucideCircleX', 'corrigir-reprovada': 'lucideCircleX',
  'excecao-vencendo': 'lucideTriangleAlert', 'excecao-pendente': 'lucideClock', 'liberacao-atrasada': 'lucideClock', 'pedido-hotfix': 'lucideClock',
};
export const iconeDoItem = (tipo: TipoDeItem): string => ICONE[tipo] ?? 'lucideClock';

/** Item parado há um dia ou mais chama atenção no tempo. */
export const MINUTOS_PARA_ATRASADO = 24 * 60;

/** Abaixo disto o toque no item abre a folha de decisão em vez de levar à tela de origem (E3b.6). */
export const LARGURA_DO_COMPUTADOR_PX = 760;

export function telaEstreita(): boolean {
  return typeof matchMedia === 'function' && matchMedia(`(max-width: ${LARGURA_DO_COMPUTADOR_PX - 0.02}px)`).matches;
}

/** `item=<id>` do fragmento do e-mail (`:` literal, o resto percent-encoded). Fragmento sem id ou malformado = `null`. */
export function idDoFragmento(fragmento: string | null): string | null {
  const m = /^item=(.+)$/.exec(fragmento ?? '');
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}
