import type { DecisaoDeHotfix } from './hotfixes-pedidos.tipos';

/** Texto do estado do pedido; estado desconhecido da API aparece como veio. */
export const ESTADO_DO_HOTFIX: Record<string, string> = {
  'aguardando-a-correcao': 'Aguardando a correção',
  'mr-aberta': 'MR aberta',
  'pronto-para-entrega': 'Pronto para Entrega',
};

export const rotuloDoEstadoDoHotfix = (estado: string): string => ESTADO_DO_HOTFIX[estado] ?? estado;

/** Decisão já pedida ao bot e ainda não refletida na MR. */
export function rotuloDaDecisaoEmAndamento(decisao: string | null): string | null {
  switch (decisao as DecisaoDeHotfix | null) {
    case 'aprovar': return 'Aprovação em andamento';
    case 'reprovar': return 'Reprovação em andamento';
    case 'reabrir': return 'Reabertura em andamento';
    default: return decisao ? 'Decisão em andamento' : null;
  }
}

export const COMENTARIO_MAXIMO_DO_HOTFIX = 2000;

const MENSAGENS: Record<string, string> = {
  'hotfix.sem-mr-aberta': 'A MR não está mais aberta. A lista foi atualizada.',
  'hotfix.sem-mr-fechada': 'Não há MR fechada para reabrir. A lista foi atualizada.',
  'hotfix.ci-nao-verde': 'O CI da MR ainda não está verde. Espere o pipeline e tente de novo.',
  'hotfix.decisao-em-andamento': 'Já há uma decisão em andamento para este pedido.',
  'hotfix.nao-encontrado': 'O pedido não existe mais. A lista foi atualizada.',
  'hotfix.comentario-invalido': `Escreva um comentário de 1 a ${COMENTARIO_MAXIMO_DO_HOTFIX} caracteres.`,
};

/** Mensagem da decisão pelo `code` da API (nunca pelo status). */
export const mensagemDoErroDeHotfix = (codigo: string | null): string => (codigo && MENSAGENS[codigo]) || 'Não foi possível concluir. Tente de novo.';
