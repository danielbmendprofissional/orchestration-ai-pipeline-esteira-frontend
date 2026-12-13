import type { components } from '../../core/api/esteira-api';

export const MOTIVO_DAS_NOTAS_SEM_PERMISSAO = 'Requer o papel Membro, Aprovador técnico (ou MOR) na Aplicação.';
export const TEXTO_DE_ESPERA_DAS_NOTAS = 'As Notas saem quando o Fluxo chega ao HML.';

/** Só `https` vira link; qualquer outra coisa (javascript:, data:, http:) fica como texto. */
export const urlHttps = (url: string | null | undefined): url is string => !!url && /^https:\/\/\S+$/i.test(url);

export interface GrupoDeMudancas<T> {
  mudanca: string;
  itens: T[];
}

/** Agrupa por `mudanca`, na ordem em que cada valor aparece. */
export function agruparPorMudanca<T extends { mudanca: string }>(itens: readonly T[]): GrupoDeMudancas<T>[] {
  const grupos = new Map<string, T[]>();
  for (const i of itens) grupos.set(i.mudanca, [...(grupos.get(i.mudanca) ?? []), i]);
  return [...grupos].map(([mudanca, lista]) => ({ mudanca, itens: lista }));
}

export type EndpointMudado = components['schemas']['EndpointMudadoDto'];
export type RotaMudada = components['schemas']['RotaMudadaDto'];
