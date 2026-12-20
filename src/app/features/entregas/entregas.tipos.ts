import type { components } from '../../core/api/esteira-api';

/** Tipos da feature: aliases do contrato gerado (nunca interface própria de payload). */
type Esquemas = components['schemas'];

/**
 * O gerador marca todo campo da API como obrigatório, mas ela omite o nulo/ausente (e a API sem `Features:E4` omite os
 * campos da E4): estes ficam opcionais no tipo da feature e `EntregasApiService.obter` os normaliza para o default.
 */
type Opcional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

/**
 * E6: `podeCancelar`, `podeReverter`, `podeVoltarEntrega` e `motivoDeNaoPoder` vêm do contrato gerado (omitidos sem `Features:E6`).
 * TODO(regenerar): a API da E6 (607f852) já devolve `permissoes.podeDesvincular`, `permissoes.podeCancelarEntrega` e `alvoDoRollback`
 * (`AlvoDoRollbackDto`), mas o `esteira-api.d.ts` versionado ainda não os tem, e regenerá-lo só a partir da API da E6 perde campos da
 * E7b/E1a que o front já usa. Quando o `generate:api-types` rodar contra uma API com tudo mergeado, apague `CamposDaE6` e use o gerado.
 */
interface CamposDaE6 { podeDesvincular?: boolean | null; podeCancelarEntrega?: boolean | null }
export type PermissoesDoFluxo = Opcional<Esquemas['PermissoesDoFluxoDto'], 'podeSubstituir' | 'podeReexecutar' | 'podeLiberar' | 'podeDesligar' | 'podeReaplicar'> & CamposDaE6;
/** E7: a API sem `Features:E7` omite `liberacao` e `flagsDeProducao`; `EntregasApiService.obter` os normaliza para `null` e `[]`. */
export type LiberacaoDaFatia = Esquemas['LiberacaoDaFatiaDto'];
export type FlagDeProducao = Esquemas['FlagDeProducaoDto'];
export type EntregaFatia = Opcional<Esquemas['FatiaDaEntregaDto'], 'flagLigadoNoQaAteOProximoDeploy'>;
export type EntregaEtapa = Opcional<Esquemas['EtapaDto'], 'decididaPor' | 'decididaEm' | 'motivoDaDecisao' | 'autoaprovacao' | 'confirmadaEm' | 'tentativas' | 'deploys' | 'podeReexecutar'>;
export type EntregaFluxo = Opcional<Omit<Esquemas['FluxoDaEntregaDto'], 'fatias' | 'etapas' | 'permissoes'>, 'estado' | 'posicaoNaFila' | 'ocupadoPor' | 'superadoPor'> & {
  fatias: EntregaFatia[];
  etapas: EntregaEtapa[];
  permissoes?: PermissoesDoFluxo;
  /** E6 (só com `Features:E6`; omitido sem alvo): o Artefato para onde o Rollback do Fluxo volta. */
  alvoDoRollback?: AlvoDoRollback | null;
};
export type CancelamentoDoFluxo = Esquemas['CancelamentoDoFluxoDto'];
export type RollbackDoFluxo = Esquemas['RollbackDoFluxoDto'];
/** E6: Artefato para o qual o Rollback volta (SHA e versão X.Y.Z), na leitura, antes de pedir. */
export interface AlvoDoRollback { sha: string; versao: string | null }
export type Entrega = Omit<Esquemas['EntregaDto'], 'fluxos'> & { fluxos: EntregaFluxo[] };

/** Valores que a API devolve em `etapa` e `estado` (string solta no OpenAPI): ADR-0023. */
export type NomeDaEtapa = 'abertura' | 'qa' | 'hml' | 'prd';
export type EstadoDaEtapa = 'nao-iniciado' | 'executando' | 'aguardando-aprovacao' | 'concluido' | 'pulada' | 'falhou' | 'bloqueada' | 'reprovada' | 'cancelada';
export type EstadoDaEntrega = 'bloqueada-ou-falha' | 'aguardando-aprovacao' | 'em-andamento' | 'superada' | 'publicada-aguardando-liberacao' | 'concluida' | 'em-rollback';
/** Valores que a API devolve em `vezDe` (string solta no OpenAPI); E7 acrescenta `aprovador-de-negocio`. */
export type VezDe = 'aprovador-tecnico' | 'publicador' | 'aprovador-de-negocio';
export type LiberacaoDecidida = Esquemas['LiberacaoDecididaDto'];
/** E4: ordem da ADR-0023 (o mais urgente primeiro): `superado` e `em-fila` ficam acima do que as Etapas derivam. */
export type EstadoDoFluxo = 'superado' | 'em-rollback' | 'em-fila' | 'bloqueada-ou-falha' | 'aguardando-aprovacao' | 'em-andamento';
export type EstadoDoDeploy = 'executando' | 'concluido' | 'falhou' | 'cancelado';
export type DeployDaEtapa = Esquemas['DeployDto'];

export type ErroDaEntrega = 'nao-encontrada' | 'falha';

export type EtapaDecidida = Esquemas['EtapaDecididaDto'];
export type OrdemDoAtalho = Opcional<Esquemas['AtalhoRequest'], 'validaAte'>;
export type AtalhoDecidido = Esquemas['AtalhoDto'];

/** E6: destino do código e escopo do Cancelamento; corpo do Cancelar Fluxo (escopo só com outro Fluxo vivo), da Entrega e do Rollback. */
export type DestinoDoCodigo = 'reverter' | 'absorver';
export type EscopoDoCancelamento = 'entrega-inteira' | 'desvincular';
export type PedidoDeCancelamentoDeFluxo = Omit<Esquemas['CancelarFluxoRequest'], 'destino' | 'motivo' | 'escopo'> & { destino: DestinoDoCodigo; motivo: string; escopo: EscopoDoCancelamento | null };
export type PedidoDeCancelamentoDeEntrega = Omit<Esquemas['CancelarEntregaRequest'], 'destino' | 'motivo'> & { destino: DestinoDoCodigo; motivo: string };
export type PedidoDeRollback = Omit<Esquemas['RollbackRequest'], 'motivo' | 'ignorarContract' | 'motivoContract'> & { motivo: string; ignorarContract: boolean; motivoContract: string | null };
