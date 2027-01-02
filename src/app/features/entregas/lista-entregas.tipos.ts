import type { components } from '../../core/api/esteira-api';
import type { PedidoDePagina } from '../../core/http/paginacao';

/** Tipos da lista de Entregas (E1c): aliases do contrato gerado. */
type Esquemas = components['schemas'];

/** A API omite `liberacao` quando é nula (sem `Features:E7`); o gerador a marca como obrigatória. */
export type EntregaNaLista = Omit<Esquemas['EntregaNaListaDto'], 'liberacao'> & { liberacao?: string | null };
export type FluxoNaLista = Esquemas['FluxoNaListaDto'];
export type ContagensDeEntrega = Esquemas['ContagensDeEntregaDto'];
export type GrupoDeEntrega = 'abertas' | 'concluidas' | 'canceladas' | 'rollback' | 'hotfix' | 'todas';
/** `rollback` e `hotfix` só vêm da API com `Features:E6` e `Features:E3c`. */
export type ContagemDasAbasDeEntrega = Record<Exclude<GrupoDeEntrega, 'rollback' | 'hotfix'>, number> & { rollback?: number; hotfix?: number };

/** Busca e Aplicações: valem para a lista e para as contagens. Vazio = sem filtro. */
export interface FiltroDaLista {
  busca?: string;
  aplicacaoIds?: string[];
}
export type PedidoDaLista = PedidoDePagina & FiltroDaLista;
