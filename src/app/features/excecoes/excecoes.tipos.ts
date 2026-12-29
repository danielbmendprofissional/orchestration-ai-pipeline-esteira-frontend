import type { components } from '../../core/api/esteira-api';
import type { PedidoDePagina } from '../../core/http/paginacao';

/** Tipos da feature: aliases do contrato gerado (nunca interface própria de payload). */
type Esquemas = components['schemas'];

/** O OpenAPI marca tudo como opcional; estes campos a API sempre devolve (só os `null` chegam omitidos). */
type Sempre =
  | 'id' | 'aplicacaoId' | 'aplicacaoNome' | 'chaveDoTipo' | 'achadoTitulo' | 'achadoFonte' | 'achadoSeveridade' | 'tipo' | 'ambientes'
  | 'validaAte' | 'motivo' | 'estado' | 'vencida' | 'vencendo' | 'origem' | 'pedidaPorNome' | 'pedidaEm' | 'autoaprovacao';

export type Excecao = Esquemas['ExcecaoDto'] & Required<Pick<Esquemas['ExcecaoDto'], Sempre>>;
export type ExcecaoDetalhe = Esquemas['ExcecaoDetalheDto'] & Required<Pick<Esquemas['ExcecaoDetalheDto'], Sempre>>;
export type OndeAparece = Esquemas['OcorrenciaDoAchadoDto'];
export type Contagens = Esquemas['ContagensDeExcecaoDto'];
export type PedidoDeExcecao = Esquemas['PedirExcecaoRequest'];
export type MotivoDaDecisao = Esquemas['MotivoDaExcecaoRequest'];
export type PermissoesDaAplicacao = Esquemas['PermissoesAplicacao'];
export type AplicacaoDaLista = Esquemas['AplicacaoListaDto'];

/** Valores que a API devolve em `grupo` (query), `estado`, `tipo`, `ambientes[]` e `origem` (string solta no OpenAPI). */
export type GrupoDeExcecao = 'pendentes' | 'ativas' | 'vencendo' | 'vencidas' | 'encerradas' | 'todas';
export type TipoDeExcecao = 'falso-positivo' | 'risco-aceito';
export type AmbienteDeExcecao = 'qa' | 'hml' | 'producao';

/** Filtro da consulta (a aba é o `grupo`). */
export interface FiltroDeExcecoes {
  grupo: GrupoDeExcecao;
  aplicacaoId?: string;
  busca?: string;
}

/** O que o pedido recebe do lugar de onde nasce (Achado da Entrega ou renovação). */
export interface AchadoParaPedido {
  aplicacaoId: string;
  aplicacaoNome: string;
  chaveDoTipo: string;
  titulo: string;
  fonte: string;
  regraId?: string | null;
  severidade: string;
  entregaId?: string | null;
  fluxoId?: string | null;
  /** Renovação: o pedido novo nasce ligado a esta Exceção, já com tipo e Ambientes dela. */
  renova?: { id: string; tipo: string; ambientes: string[] };
}

export type { PedidoDePagina };

/** Exceção em lote (`POST /entregas/{id}/fluxos/{id}/etapas/{etapa}/excecoes-em-lote`): aliases do contrato. */
export type OrdemDeLote = Record<Exclude<keyof Esquemas['ExcecaoEmLoteRequest'], 'ambientes'>, string> & { ambientes: string[] };
/** Um tipo de Achado que o lote cobriria (GET da Etapa). */
export type TipoDoLoteDaApi = Esquemas['TipoDoLoteDto'];
export type ResultadoDoLote = { [K in keyof Esquemas['ResultadoDoLote']]: K extends 'etapaLiberada' ? boolean : number };
