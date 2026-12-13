import type { components } from '../../core/api/esteira-api';

/** E5: aliases do contrato gerado (nunca interface própria de payload). */
type Esquemas = components['schemas'];

/** A API manda `versao` como inteiro; o gerador a tipa `number | string`, e o serviço de API a entrega como número. */
export type NotaDeEntrega = Omit<Esquemas['NotaDto'], 'versao'> & { versao: number };
export type MudancasTecnicas = Esquemas['MudancasTecnicasDto'];
export type PermissoesDasNotas = Esquemas['PermissoesDasNotasDto'];
export type NotasDoFluxo = Omit<Esquemas['NotasDoFluxoDto'], 'notas'> & { notas: NotaDeEntrega[] };

/** Valores que a API devolve em `estado` (string solta no OpenAPI). */
export type EstadoDasNotas = 'indisponivel' | 'pendente' | 'pronta';
/** Valores que a API devolve em `origem`. */
export type OrigemDaNota = 'gerada' | 'editada';

/** Estado entregue ao componente da seção (o componente não injeta serviço). */
export interface VisaoDasNotas {
  dados: NotasDoFluxo | null;
  carregando: boolean;
  /** Mensagem do último erro de leitura; `null` sem erro. */
  erro: string | null;
  /** Edição, Regeneração ou Geração em andamento. */
  ocupado: boolean;
  /** Mensagem da API do último erro de ação (edição, regeneração, geração). */
  erroDaAcao: string | null;
  /** Aviso de conflito: a Nota mudou, a tela já recarregou. */
  aviso: string | null;
}
