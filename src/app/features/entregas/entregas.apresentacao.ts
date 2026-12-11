import type { EstadoTempoReal } from '../../core/tempo-real/tempo-real.tipos';

/** Apresentação da tela da Entrega (E1b): rótulo, ícone e tom de cada estado. Texto e ícone sempre; a cor só reforça. */
export type TomDoEstado = 'neutro' | 'azul' | 'ambar' | 'verde' | 'vermelho';
export interface RotuloDeEstado {
  texto: string;
  icone: string;
  tom: TomDoEstado;
  gira?: boolean;
}

/** Ordem fixa das Etapas na faixa (ADR-0023). */
export const ETAPAS_DO_FLUXO = ['abertura', 'qa', 'hml', 'prd'] as const;

const NOMES: Record<string, string> = { abertura: 'Abertura', qa: 'QA', hml: 'HML', prd: 'PRD' };
export const nomeDaEtapa = (etapa: string): string => NOMES[etapa] ?? etapa;

const ETAPA: Record<string, RotuloDeEstado> = {
  'nao-iniciado': { texto: 'Não iniciado', icone: 'lucideCircleDashed', tom: 'neutro' },
  executando: { texto: 'Executando', icone: 'lucideLoaderCircle', tom: 'azul', gira: true },
  'aguardando-aprovacao': { texto: 'Aguardando aprovação', icone: 'lucideClock', tom: 'ambar' },
  concluido: { texto: 'Concluído', icone: 'lucideCircleCheck', tom: 'verde' },
  pulada: { texto: 'Pulada', icone: 'lucideSkipForward', tom: 'neutro' },
  falhou: { texto: 'Falhou', icone: 'lucideCircleX', tom: 'vermelho' },
  bloqueada: { texto: 'Bloqueada', icone: 'lucideLock', tom: 'vermelho' },
  reprovada: { texto: 'Reprovada', icone: 'lucideBan', tom: 'vermelho' },
  /** Etapa pendente de um Fluxo Superado (E4c). */
  cancelada: { texto: 'Cancelada', icone: 'lucideBan', tom: 'neutro' },
};
const ENTREGA: Record<string, RotuloDeEstado> = {
  'bloqueada-ou-falha': { texto: 'Bloqueada ou com falha', icone: 'lucideCircleX', tom: 'vermelho' },
  'aguardando-aprovacao': { texto: 'Aguardando aprovação', icone: 'lucideClock', tom: 'ambar' },
  'em-andamento': { texto: 'Em andamento', icone: 'lucideLoaderCircle', tom: 'azul', gira: true },
  superada: { texto: 'Superada', icone: 'lucideSkipForward', tom: 'neutro' },
};

/** Texto sob o estado da Entrega `superada` (ADR-0025): a API só devolve esse estado com `Features:E4`. */
export const TEXTO_DA_ENTREGA_SUPERADA = 'Entrega superada: um Artefato mais novo tomou o QA; as Fatias voltaram a Prontas para Entrega.';
/** Etapas que um Fluxo Superado ainda não concluiu: aparecem como canceladas. */
export const ETAPAS_PENDENTES = ['nao-iniciado', 'executando', 'aguardando-aprovacao', 'bloqueada'];
const DESCONHECIDO = (texto: string): RotuloDeEstado => ({ texto, icone: 'lucideCircleHelp', tom: 'neutro' });

export const rotuloDaEtapa = (estado: string): RotuloDeEstado => ETAPA[estado] ?? DESCONHECIDO(estado);
export const rotuloDaEntrega = (estado: string): RotuloDeEstado => ENTREGA[estado] ?? DESCONHECIDO(estado);

export const CLASSES_DO_TOM: Record<TomDoEstado, string> = {
  neutro: 'border-line-strong bg-surface-2 text-fg-2',
  azul: 'border-brand/40 bg-brand-soft text-brand-fg',
  ambar: 'border-run-line bg-run-soft text-run-fg',
  verde: 'border-ok-line bg-ok-soft text-ok-fg',
  vermelho: 'border-bad-line bg-bad-soft text-bad-fg',
};

/** Código de falha da pipeline (ADR-0013) em português; o que não é conhecido aparece como veio (sempre escapado). */
export function falhaTraduzida(codigo: string): string {
  switch (codigo) {
    case 'pipeline.falhou':
      return 'A pipeline falhou.';
    case 'pipeline.cancelada':
      return 'A pipeline foi cancelada.';
    default:
      return `Falha: ${codigo}`;
  }
}

export function rotuloDoTempoReal(estado: EstadoTempoReal | null): string | null {
  switch (estado) {
    case 'ao-vivo':
      return 'Ao vivo';
    case 'reconectando':
      return 'Reconectando…';
    case 'consulta':
      return 'Atualização a cada 30 s';
    default:
      return null;
  }
}

/** Só http(s) vira link: o endereço vem da pipeline e nunca vai a `javascript:`. */
export const urlSegura = (url: string | null): url is string => !!url && /^https?:\/\//i.test(url);

export const MOTIVO_MINIMO_DA_APROVACAO = 10;
export const MOTIVO_MAXIMO_DA_APROVACAO = 2000;

/** Papel que a ação exige (ADR-0023), para dizer no `title` do botão desativado; quem decide se pode é só a API (`permissoes`). */
export function motivoDoBotaoDesativado(etapa: string): string {
  const papel = etapa === 'prd' ? 'Publicador' : 'Aprovador técnico';
  return `Requer o papel ${papel}; quem abriu a Entrega não decide (exceto o MOR).`;
}

export const MOTIVO_MINIMO_DO_ATALHO = 10;
export const MOTIVO_MAXIMO_DO_ATALHO = 1000;
export const NOME_MAXIMO_DO_ATALHO = 200;
/** Prazo máximo da Exceção em lote feita junto com o Atalho. */
export const PRAZO_MAXIMO_DO_ATALHO = 90;
export const MOTIVO_DO_ATALHO_DESATIVADO = 'Requer o papel Publicador (ou MOR) na Aplicação.';

export const MOTIVO_MAXIMO_DO_SUBSTITUIR = 1000;
export const MOTIVO_DO_SUBSTITUIR_DESATIVADO = 'Requer o papel Publicador (ou MOR) na Aplicação.';

/**
 * E4c: Ambiente em que um Fluxo `em-fila` espera, derivado na tela (a API não o devolve): a primeira Etapa `hml`/`prd` ainda
 * `nao-iniciado` cuja anterior está `concluido` (para o `hml`, o `qa` concluído). `null` se nenhuma bate.
 */
export function ambienteDaFila(etapas: readonly { etapa: string; estado: string }[]): 'hml' | 'prd' | null {
  const estado = (n: string) => etapas.find((e) => e.etapa === n)?.estado;
  if (estado('hml') === 'nao-iniciado' && estado('qa') === 'concluido') return 'hml';
  if (estado('prd') === 'nao-iniciado' && estado('hml') === 'concluido') return 'prd';
  return null;
}

/** E4c: Reexecutar a Etapa que falhou; a opção de reconstruir a imagem não tem permissão própria no contrato (a API recusa com 403). */
export const MOTIVO_DO_REEXECUTAR_DESATIVADO = 'Requer o papel Publicador (ou MOR) na Aplicação.';

const DEPLOY: Record<string, RotuloDeEstado> = {
  executando: { texto: 'Executando', icone: 'lucideLoaderCircle', tom: 'azul', gira: true },
  concluido: { texto: 'Concluído', icone: 'lucideCircleCheck', tom: 'verde' },
  falhou: { texto: 'Falhou', icone: 'lucideCircleX', tom: 'vermelho' },
  cancelado: { texto: 'Cancelado', icone: 'lucideBan', tom: 'neutro' },
};
/** Estado do Deploy de um Destino (E4c): ícone + texto + tom. */
export const rotuloDoDeploy = (estado: string): RotuloDeEstado => DEPLOY[estado] ?? DESCONHECIDO(estado);
