import type { components } from '../../core/api/esteira-api';

/** Tipos do painel de indicadores (X2): aliases do contrato (`GET /api/v1/entregas/painel`). */
type Esquemas = components['schemas'];

export type PainelDeEntregas = Esquemas['PainelDeEntregasDto'];
export type IndicadoresDoPainel = Esquemas['IndicadoresDoPainelDto'];
export type AmbienteDoPainel = Esquemas['AmbienteDoPainelDto'];
export type ProjetoDoPainel = Esquemas['ProjetoDoPainelDto'];

/** Visão da tela `/entregas`; a URL é a fonte (`?visao=painel`, padrão Lista). */
export type VisaoDasEntregas = 'lista' | 'painel';
/** O que o painel mostra: nunca mistura dado de uma consulta com o estado de outra. */
export type EstadoDoPainel = 'carregando' | 'erro' | 'vazio' | 'ok';
