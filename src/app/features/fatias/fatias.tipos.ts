import type { components } from '../../core/api/esteira-api';
import type { PedidoDePagina } from '../../core/http/paginacao';

/** Tipos da feature: aliases do contrato gerado (nunca interface própria de payload). */
type Esquemas = components['schemas'];

/**
 * E1a: a API passou a devolver `flag`, `dependeDe` e `entregaId` por Fatia (Painel ampliado). Ficam opcionais no tipo da feature
 * até a E1a.6 (caixas e Abrir Entrega na aba Prontas) passar a lê-los; as telas e fixtures anteriores não os conhecem.
 */
type CamposDaE1a = 'flag' | 'dependeDe' | 'entregaId';
export type FatiaDoPainel = Omit<Esquemas['FatiaDoPainelDto'], CamposDaE1a> & Partial<Pick<Esquemas['FatiaDoPainelDto'], CamposDaE1a>>;
export type PainelLista = Omit<Esquemas['PainelListaDto'], 'itens'> & { itens: FatiaDoPainel[] };
export type AvisoDoPainel = Esquemas['AvisoDoPainelDto'];
export type AplicacaoDoPainel = Esquemas['AplicacaoDoPainelDto'];
export type Gaveta = Esquemas['GavetaDto'];
export type GavetaIssue = Esquemas['GavetaIssueDto'];
export type GavetaRepositorio = Esquemas['GavetaRepositorioDto'];
export type GavetaMr = Esquemas['GavetaMrDto'];
export type GavetaTask = Esquemas['GavetaTaskDto'];
export type Hotfixes = Esquemas['HotfixesDto'];
export type Hotfix = Esquemas['HotfixDto'];
export type AcoesDaFatia = Esquemas['AcoesDaFatiaDto'];
export type PermissaoDaAcao = Esquemas['PermissaoDaAcaoDto'];
export type ReviewDaFatia = Esquemas['ReviewDaFatiaDto'];
export type AcaoDaFatia = Esquemas['AcaoDaFatiaDto'];
export type AcaoPedida = Esquemas['AcaoPedidaDto'];
export type AcoesPedidas = Esquemas['AcoesPedidasDto'];
export type PermissoesDaLiberacao = Esquemas['PermissoesDaLiberacaoDto'];
export type LiberacaoDaLinha = NonNullable<FatiaDoPainel['liberacao']>;
export type FatiaLiberadaDepois = Esquemas['FatiaLiberadaDepoisDto'];
export type FatiaExcluida = Esquemas['FatiaExcluidaDto'];
export type ExclusaoDaFatia = Esquemas['ExclusaoDaFatiaDto'];
export type IssueDeLimpeza = Esquemas['IssueDeLimpezaDto'];
export type EstadoDaLiberacao = 'aguardando' | 'liberando' | 'liberada' | 'falha-ao-liberar' | 'excluida';

/** Campos E7b ausentes (flag desligada ou linha de outro estado) viram `null`; nunca `undefined`. */
export function liberacaoDaLinha(f: { liberacao?: LiberacaoDaLinha | null }): LiberacaoDaLinha | null {
  const l = f.liberacao;
  if (!l) return null;
  return { ...l, decididaPor: l.decididaPor ?? null, excluidaPor: l.excluidaPor ?? null, motivoExclusao: l.motivoExclusao ?? null };
}

export function permissoesDaLiberacao(f: { permissoes?: PermissoesDaLiberacao | null }): PermissoesDaLiberacao {
  return { podeLiberar: f.permissoes?.podeLiberar ?? false, podeExcluir: f.permissoes?.podeExcluir ?? false };
}

/** Valores que a API devolve em `estado` (string solta no OpenAPI): ADR-0024/0025. */
export type EstadoDaFatia = 'planejada' | 'com-spec' | 'em-execucao' | 'em-revisao' | 'pronta-para-entrega' | 'aguardando-liberacao' | 'liberada' | 'excluida';
export type EstadoDoReview = 'nenhum' | 'pedido' | 'aberto' | 'falhou';
export type DecisaoDaFatia = 'nenhuma' | 'aprovando' | 'reprovando' | 'reabrindo' | 'falhou';
export type Aba = 'andamento' | 'prontas' | 'aguardando' | 'liberadas' | 'limpeza' | 'todas';
/** Abas que só existem com `Features:E7b`; sem a flag a API responde 400 `painel.aba-invalida`. */
export const ABAS_DA_E7B: readonly Aba[] = ['aguardando', 'liberadas'];
export type ProjetoFiltro = 'api' | 'frontend';
export type ColunaOrdenavel = 'aplicacao' | 'codigo' | 'titulo' | 'estado' | 'risco';

/** Filtro do Painel como a API o entende. */
export interface FiltroFatias {
  aba: Aba;
  fatia?: string;
  projeto?: ProjetoFiltro;
  aplicacoes?: string[];
  sort?: ColunaOrdenavel;
  order?: 'asc' | 'desc';
}

export type { PedidoDePagina };
