import type { PedidoDePagina } from '../../core/http/paginacao';

/**
 * Contrato do `GET /api/v1/aguardando` e `/aguardando/contagem` (E3b.2). Ainda não está no `esteira-api.d.ts`: o gerador
 * (`npm run generate:api-types`) precisa da API no ar. Ao regenerar, estes tipos passam a ser aliases de `components['schemas']`
 * (`ItemDaCaixaDto`, `ContagemDaCaixaDto`, `IdNomeDto`) e este arquivo deixa de declarar o payload.
 */
export type SecaoDaCaixa = 'decisoes' | 'para-corrigir' | 'para-acompanhar';

export type TipoDeItem =
  | 'aprovar-etapa' | 'confirmar-producao' | 'liberar-fatias' | 'aprovar-fatia' | 'aprovar-excecao' | 'hotfix-pronto'
  | 'corrigir-gate' | 'corrigir-reprovada'
  | 'excecao-vencendo' | 'excecao-pendente' | 'liberacao-atrasada' | 'pedido-hotfix';

export interface ItemDaCaixa {
  /** `<tipo>:<id do agregado>[:<etapa>]`, estável. */
  id: string;
  secao: SecaoDaCaixa;
  tipo: TipoDeItem;
  titulo: string;
  referencia: string;
  contexto: string;
  evidencias: string[];
  aplicacao: { id: string; nome: string };
  papel: string;
  haMinutos: number;
  /** `/aguardando#item=<id>` (folha de decisão, E3b.6). */
  link: string;
  aviso?: string | null;
  acoes: string[];
}

export interface ContagemDaCaixa {
  total: number;
  decisoes: number;
}

export type { PedidoDePagina };
