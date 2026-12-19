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
  /** E6: o primeiro da ordem (ADR-0023); só com `Features:E6`. */
  'em-rollback': { texto: 'Em rollback', icone: 'lucideUndo2', tom: 'vermelho' },
  /** E6: Entrega encerrada pelo humano; derivada na tela de "todos os Fluxos cancelados". */
  cancelada: { texto: 'Cancelada', icone: 'lucideBan', tom: 'neutro' },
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
/** Estado do Fluxo na faixa; só o `em-rollback` (E6) tem rótulo próprio, os demais já aparecem pelas Etapas e pelos selos da E4c. */
export const rotuloDoFluxo = (estado: string): RotuloDeEstado => (estado === 'em-rollback' ? ENTREGA['em-rollback'] : DESCONHECIDO(estado));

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

/** E6: motivo do Cancelamento e do Rollback, de 10 a 2000 caracteres. */
export const MOTIVO_MINIMO_DO_CANCELAMENTO = 10;
export const MOTIVO_MAXIMO_DO_CANCELAMENTO = 2000;
export const MOTIVO_MINIMO_DO_ROLLBACK = 10;
export const MOTIVO_MAXIMO_DO_ROLLBACK = 2000;

/** E6: "Cancelado, código revertido|absorvido" (CONTEXT-MAP, Cancelamento). */
export function textoDoCancelamento(destino: string): string {
  return destino === 'reverter' ? 'Cancelado, código revertido' : destino === 'absorver' ? 'Cancelado, código absorvido' : 'Cancelado';
}

/** E6: a Entrega cancelada não vem da API como estado: é a Entrega cuja totalidade de Fluxos foi cancelada (e só com `Features:E6`). */
export function estadoDaEntregaNaTela(entrega: { estado: string; fluxos: readonly { cancelamento?: unknown }[] }, e6: boolean): string {
  return e6 && entrega.estado !== 'em-rollback' && entrega.fluxos.length > 0 && entrega.fluxos.every((f) => !!f.cancelamento) ? 'cancelada' : entrega.estado;
}

const PAPEL_DA_REVERSAO = 'Requer o papel Publicador (ou MOR) na Aplicação.';
const MOTIVOS_DE_NAO_PODER: Record<string, string> = {
  'acesso.papel-insuficiente': PAPEL_DA_REVERSAO,
  'cancelamento.fluxo-invalido': 'Este Fluxo não pode mais ser cancelado: já está cancelado, Superado, revertido ou com a produção concluída ou em execução.',
  'rollback.fluxo-invalido': 'Só a produção concluída ou que falhou, e ainda não revertida, pode voltar.',
  'rollback.ja-em-rollback': 'O Projeto já está em rollback: espere a correção ser publicada.',
};
/** E6: texto do `title` de um botão desativado; o código vem de `permissoes.motivoDeNaoPoder` (a API decide), o padrão cobre o código que o front não conhece. */
export function motivoDoBotao(motivos: Record<string, string> | null | undefined, chave: 'cancelar' | 'reverter' | 'voltarEntrega', padrao: string): string {
  return MOTIVOS_DE_NAO_PODER[motivos?.[chave] ?? ''] ?? padrao;
}
export const MOTIVO_DO_CANCELAR_DESATIVADO = 'Não é possível cancelar agora.';
export const MOTIVO_DO_ROLLBACK_DESATIVADO = 'Não é possível fazer o rollback agora.';
export const MOTIVO_DO_VOLTAR_DESATIVADO = 'Não é possível voltar a Entrega agora: ao menos dois Projetos precisam estar publicados.';
