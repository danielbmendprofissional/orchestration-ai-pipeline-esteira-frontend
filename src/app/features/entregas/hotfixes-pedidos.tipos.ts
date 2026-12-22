import type { components } from '../../core/api/esteira-api';

/** Tipos do bloco "Hotfixes pedidos" (E3c): aliases do contrato. */
type Esquemas = components['schemas'];

export type HotfixPedido = Esquemas['HotfixNaListaDto'];
export type MrDoHotfixPedido = Esquemas['MrDaListaDeHotfixDto'];
export type PermissoesDoHotfixPedido = Esquemas['PermissoesDoHotfixDto'];
export type AvisoDeHotfixPedido = Esquemas['AvisoDaListaDeHotfixDto'];
export type ListaDeHotfixesPedidos = Esquemas['ListaDeHotfixesDto'];
export type AcoesPedidas = Esquemas['AcoesPedidasDto'];
export type PedidoDeHotfix = Esquemas['PedirHotfixRequest'];
export type HotfixPedidoCriado = Omit<Esquemas['HotfixPedidoDto'], 'linkIssue' | 'issue'> & { issue: number; linkIssue: string | null };
export type DecisaoDeHotfix = 'aprovar' | 'reprovar' | 'reabrir';
