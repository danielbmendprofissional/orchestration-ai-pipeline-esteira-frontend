import { TIPOS } from './excecoes.apresentacao';
import type { Excecao, PedidoDeExcecao } from './excecoes.tipos';

/** Ações sobre várias Exceções de uma vez (lista destravada): quem entra em cada uma e o pedido de renovação. */
export type AcaoEmLote = 'renovar' | 'revogar' | 'excluir';

export interface OrdemEmLote {
  acao: AcaoEmLote;
  motivo: string;
  /** Só na renovação: `yyyy-MM-dd`. */
  validaAte?: string;
}

export interface ResultadoDoItem {
  item: Excecao;
  ok: boolean;
}

const ENTRA: Record<AcaoEmLote, (e: Excecao) => boolean> = {
  renovar: (e) => e.estado === 'ativa',
  revogar: (e) => e.estado === 'ativa' && !e.vencida,
  excluir: (e) => e.estado !== 'excluida',
};

export const POR_QUE_FICA_DE_FORA: Record<AcaoEmLote, string> = {
  renovar: 'só uma Exceção ativa pode ser renovada',
  revogar: 'só uma Exceção ativa e dentro da validade pode ser revogada',
  excluir: 'já foi excluída',
};

export const elegiveis = (acao: AcaoEmLote, itens: readonly Excecao[]): Excecao[] => itens.filter(ENTRA[acao]);

/** Prazo que vale para todas: o menor máximo entre os tipos selecionados. */
export const prazoMaximoDe = (itens: readonly Excecao[]): number =>
  Math.min(...itens.map((e) => TIPOS.find((t) => t.id === e.tipo)?.maxDias ?? 90), 180);

/** A renovação é um pedido novo, com o tipo e os Ambientes da Exceção, ligado a ela. */
export const pedidoDeRenovacao = (e: Excecao, motivo: string, validaAte: string): PedidoDeExcecao => ({
  aplicacaoId: e.aplicacaoId,
  entregaId: e.entregaId ?? null,
  fluxoId: e.fluxoId ?? null,
  achado: { chaveDoTipo: e.chaveDoTipo },
  tipo: e.tipo,
  ambientes: e.ambientes,
  validaAte,
  motivo,
  renovaId: e.id,
});
