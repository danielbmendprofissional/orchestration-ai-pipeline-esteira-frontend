import type { components } from '../../core/api/esteira-api';

/** Tipos da feature: aliases do contrato gerado (nunca interface própria de payload). */
type Esquemas = components['schemas'];

/**
 * A API omite o campo nulo/ausente (e a API sem `Features:E4` omite os campos da E4). `EntregasApiService.obter` normaliza para o
 * default: onde o default é `null`, o tipo da feature aceita `null` além do que o contrato gerado declara.
 */
type Opcional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type PermissoesDoFluxo = Opcional<Esquemas['PermissoesDoFluxoDto'], 'podeSubstituir' | 'podeReexecutar' | 'podeLiberar' | 'podeDesligar' | 'podeReaplicar' | 'podeExcluir' | 'podeReexecutarLiberacao'>;
/** E7: a API sem `Features:E7` omite `liberacao` e `flagsDeProducao`; `EntregasApiService.obter` os normaliza para `null` e `[]`. */
export type LiberacaoDaFatia = Esquemas['LiberacaoDaFatiaDto'];
export type FlagDeProducao = Esquemas['FlagDeProducaoDto'];
export type EntregaFatia = Opcional<Omit<Esquemas['FatiaDaEntregaDto'], 'liberacao'>, 'flagLigadoNoQaAteOProximoDeploy'> & { liberacao?: LiberacaoDaFatia | null };
export type EntregaEtapa = Opcional<Esquemas['EtapaDto'], 'decididaPor' | 'decididaEm' | 'motivoDaDecisao' | 'autoaprovacao' | 'confirmadaEm' | 'tentativas' | 'deploys' | 'podeReexecutar' | 'linkDaAplicacao' | 'linkDaDocumentacao'>;
export type EntregaFluxo = Opcional<Omit<Esquemas['FluxoDaEntregaDto'], 'fatias' | 'etapas' | 'permissoes' | 'cancelamento' | 'rollback'>, 'estado' | 'posicaoNaFila' | 'ocupadoPor' | 'superadoPor'> & {
  fatias: EntregaFatia[];
  etapas: EntregaEtapa[];
  permissoes?: PermissoesDoFluxo;
  cancelamento?: CancelamentoDoFluxo | null;
  rollback?: RollbackDoFluxo | null;
  /** E6 (só com `Features:E6`; omitido sem alvo): o Artefato para onde o Rollback do Fluxo volta. */
  alvoDoRollback?: AlvoDoRollback | null;
  /** Há Ação na fila do bot, ou o GitLab ainda não avisou a Etapa. */
  aguardandoGitLab?: boolean;
};
export type CancelamentoDoFluxo = Esquemas['CancelamentoDoFluxoDto'];
export type RollbackDoFluxo = Esquemas['RollbackDoFluxoDto'];
/** E6: Artefato para o qual o Rollback volta (SHA e versão X.Y.Z), na leitura, antes de pedir. */
export type AlvoDoRollback = Esquemas['AlvoDoRollbackDto'];
export type Entrega = Omit<Esquemas['EntregaDto'], 'fluxos'> & { fluxos: EntregaFluxo[] };

/** Valores que a API devolve em `etapa` e `estado` (string solta no OpenAPI): ADR-0023. */
export type NomeDaEtapa = 'abertura' | 'qa' | 'hml' | 'prd';
export type EstadoDaEtapa = 'nao-iniciado' | 'executando' | 'aguardando-aprovacao' | 'concluido' | 'pulada' | 'falhou' | 'bloqueada' | 'reprovada' | 'cancelada';
export type EstadoDaEntrega = 'bloqueada-ou-falha' | 'aguardando-aprovacao' | 'em-andamento' | 'superada' | 'publicada-aguardando-liberacao' | 'concluida' | 'em-rollback' | 'revertida' | 'excluida';
/** Valores que a API devolve em `vezDe` (string solta no OpenAPI); E7 acrescenta `aprovador-de-negocio`. */
export type VezDe = 'aprovador-tecnico' | 'publicador' | 'aprovador-de-negocio';
export type LiberacaoDecidida = Esquemas['LiberacaoDecididaDto'];
/** E4: ordem da ADR-0023 (o mais urgente primeiro): `superado` e `em-fila` ficam acima do que as Etapas derivam. */
export type EstadoDoFluxo = 'superado' | 'em-rollback' | 'em-fila' | 'bloqueada-ou-falha' | 'aguardando-aprovacao' | 'em-andamento';
export type EstadoDoDeploy = 'executando' | 'concluido' | 'falhou' | 'cancelado';
export type DeployDaEtapa = Esquemas['DeployDto'];

export type ErroDaEntrega = 'nao-encontrada' | 'falha';

export type EtapaDecidida = Esquemas['EtapaDecididaDto'];
export type OrdemDoAtalho = Opcional<Esquemas['AtalhoDaEntregaRequest'], 'validaAte'>;
export type AtalhoDecidido = Esquemas['AtalhoDto'];

/** E6: destino do código e escopo do Cancelamento; corpo do Cancelar Fluxo (escopo só com outro Fluxo vivo), da Entrega e do Rollback. */
export type DestinoDoCodigo = 'reverter' | 'absorver';
export type EscopoDoCancelamento = 'entrega-inteira' | 'desvincular';
export type PedidoDeCancelamentoDeFluxo = Omit<Esquemas['CancelarFluxoRequest'], 'destino' | 'motivo' | 'escopo'> & { destino: DestinoDoCodigo; motivo: string; escopo: EscopoDoCancelamento | null };
export type PedidoDeCancelamentoDeEntrega = Omit<Esquemas['CancelarEntregaRequest'], 'destino' | 'motivo'> & { destino: DestinoDoCodigo; motivo: string };
export type PedidoDeRollback = Omit<Esquemas['RollbackRequest'], 'motivo' | 'ignorarContract' | 'motivoContract'> & { motivo: string; ignorarContract: boolean; motivoContract: string | null };
