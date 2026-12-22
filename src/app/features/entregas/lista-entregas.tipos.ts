import type { components } from '../../core/api/esteira-api';

/** Tipos da lista de Entregas (E1c): aliases do contrato gerado. */
type Esquemas = components['schemas'];

/** A API omite `liberacao` quando é nula (sem `Features:E7`); o gerador a marca como obrigatória. */
export type EntregaNaLista = Omit<Esquemas['EntregaNaListaDto'], 'liberacao'> & { liberacao?: string | null };
export type FluxoNaLista = Esquemas['FluxoNaListaDto'];
export type ContagensDeEntrega = Esquemas['ContagensDeEntregaDto'];
export type GrupoDeEntrega = 'abertas' | 'concluidas' | 'canceladas' | 'todas';
export type ContagemDasAbasDeEntrega = Record<GrupoDeEntrega, number>;
