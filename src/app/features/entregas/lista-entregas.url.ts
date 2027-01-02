import type { ParamMap, Params } from '@angular/router';
import type { GrupoDeEntrega } from './lista-entregas.tipos';
import type { VisaoDasEntregas } from './painel-entregas.tipos';

/** O que a pessoa está vendo em `/entregas`; a URL é a fonte (`aba`, `busca`, `aplicacaoId` repetido, `pagina`). */
export interface ConsultaDaLista {
  grupo: GrupoDeEntrega;
  busca: string;
  aplicacaoIds: string[];
  pagina: number;
}

export const CONSULTA_PADRAO: ConsultaDaLista = { grupo: 'abertas', busca: '', aplicacaoIds: [], pagina: 1 };

const GRUPOS: string[] = ['abertas', 'concluidas', 'canceladas', 'rollback', 'hotfix', 'todas'] satisfies GrupoDeEntrega[];
const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Parâmetro inválido (link editado à mão) cai no padrão em vez de virar erro da API. */
export function lerConsulta(params: ParamMap): ConsultaDaLista {
  const aba = params.get('aba') ?? '';
  const pagina = Number(params.get('pagina'));
  return {
    grupo: GRUPOS.includes(aba) ? (aba as GrupoDeEntrega) : CONSULTA_PADRAO.grupo,
    busca: params.get('busca')?.trim() ?? '',
    aplicacaoIds: params.getAll('aplicacaoId').filter((id) => GUID.test(id)),
    pagina: Number.isSafeInteger(pagina) && pagina > 0 ? pagina : 1,
  };
}

/** O que é padrão fica fora da URL. */
export function paraParams({ grupo, busca, aplicacaoIds, pagina }: ConsultaDaLista): Params {
  return {
    ...(grupo !== CONSULTA_PADRAO.grupo && { aba: grupo }),
    ...(busca && { busca }),
    ...(aplicacaoIds.length && { aplicacaoId: aplicacaoIds }),
    ...(pagina > 1 && { pagina }),
  };
}

/** `?visao=painel` (X2); qualquer outro valor é a Lista, que é o padrão e fica fora da URL. */
export function lerVisao(params: ParamMap): VisaoDasEntregas {
  return params.get('visao') === 'painel' ? 'painel' : 'lista';
}

export function visaoParaParams(visao: VisaoDasEntregas): Params {
  return visao === 'painel' ? { visao } : {};
}
