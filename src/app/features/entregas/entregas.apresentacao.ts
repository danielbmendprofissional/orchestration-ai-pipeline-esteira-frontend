import type { EntregaFluxo } from './entregas.tipos';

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

/** Ambiente que o Projeto não tem não aparece: a API não manda a Etapa `hml` dele. */
export const etapasVisiveis = (fluxos: readonly { etapas: readonly { etapa: string }[] }[]) =>
  ETAPAS_DO_FLUXO.filter((nome) => nome !== 'hml' || fluxos.some((f) => f.etapas.some((e) => e.etapa === 'hml')));

const NOMES: Record<string, string> = { abertura: 'Abertura', qa: 'QA', hml: 'HML', prd: 'PRD' };
export const nomeDaEtapa = (etapa: string): string => NOMES[etapa] ?? etapa;

const ETAPA: Record<string, RotuloDeEstado> = {
  'nao-iniciado': { texto: 'Não iniciado', icone: 'lucideCircleDashed', tom: 'neutro' },
  executando: { texto: 'Executando', icone: 'lucideLoader', tom: 'azul', gira: true },
  'aguardando-aprovacao': { texto: 'Aguardando aprovação', icone: 'lucideClock', tom: 'ambar' },
  concluido: { texto: 'Concluído', icone: 'lucideCircleCheck', tom: 'verde' },
  /** Só de tela: já aprovada, a pipeline ainda não começou. */
  iniciando: { texto: 'Aguardando o GitLab', icone: 'lucideLoader', tom: 'ambar', gira: true },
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
  revertida: { texto: 'Concluída com rollback', icone: 'lucideUndo2', tom: 'neutro' },
  /** E6: Entrega encerrada pelo humano; derivada na tela de "todos os Fluxos cancelados". */
  cancelada: { texto: 'Cancelada', icone: 'lucideBan', tom: 'neutro' },
  'bloqueada-ou-falha': { texto: 'Bloqueada ou com falha', icone: 'lucideCircleX', tom: 'vermelho' },
  'aguardando-aprovacao': { texto: 'Aguardando aprovação', icone: 'lucideClock', tom: 'ambar' },
  'em-andamento': { texto: 'Em andamento', icone: 'lucideLoader', tom: 'azul', gira: true },
  superada: { texto: 'Superada', icone: 'lucideSkipForward', tom: 'neutro' },
  excluida: { texto: 'Excluída', icone: 'lucideTrash2', tom: 'neutro' },
  /** E7c: publicada em produção, a Liberação espera o Aprovador de negócio. */
  'publicada-aguardando-liberacao': { texto: 'Aguardando Liberação', icone: 'lucideClock', tom: 'ambar' },
  concluida: { texto: 'Concluída', icone: 'lucideCircleCheck', tom: 'verde' },
};

const VEZ: Record<string, string> = { 'aprovador-tecnico': 'Aprovador técnico', publicador: 'Publicador', 'aprovador-de-negocio': 'Aprovador de negócio' };
/** Quem tem a vez de agir (E7c traz `aprovador-de-negocio`); o que não é conhecido aparece como veio. */
export const rotuloDaVez = (vez: string): string => VEZ[vez] ?? vez;

/** Texto sob o estado da Entrega `superada` (ADR-0025): a API só devolve esse estado com `Features:E4`. */
export const TEXTO_DA_ENTREGA_SUPERADA = 'Entrega superada: um Artefato mais novo tomou o QA; as Fatias voltaram a Prontas para Entrega.';
/** Etapas que um Fluxo Superado ainda não concluiu: aparecem como canceladas. */
export const ETAPAS_PENDENTES = ['nao-iniciado', 'executando', 'aguardando-aprovacao', 'bloqueada'];
const DESCONHECIDO = (texto: string): RotuloDeEstado => ({ texto, icone: 'lucideCircleHelp', tom: 'neutro' });

interface FluxoQueInicia {
  estado?: string;
  aguardaProjeto?: string | null;
  etapas: readonly { etapa: string; estado: string; confirmadaEm?: string | null; decididaEm?: string | null }[];
}

/**
 * Estado da Etapa como a tela mostra: entre a aprovação (ou a confirmação da produção) e o começo da pipeline, o dado
 * da API ainda é o de antes, e a tela diz "iniciando" para não parecer que falta aprovar.
 */
export function estadoDaEtapaNaTela(fluxo: FluxoQueInicia, nome: string): string {
  const posicao = fluxo.etapas.findIndex((e) => e.etapa === nome);
  const etapa = fluxo.etapas[posicao];
  const estado = etapa?.estado ?? 'nao-iniciado';
  if (nome === 'prd' && estado === 'aguardando-aprovacao' && etapa?.confirmadaEm) return 'iniciando';
  const anterior = fluxo.etapas[posicao - 1];
  const parado = !!fluxo.aguardaProjeto || fluxo.estado === 'em-fila';
  // O qa dispara sozinho na abertura; as outras, depois da aprovação ou do Atalho da anterior.
  const liberada = anterior?.estado === 'pulada' || (anterior?.estado === 'concluido' && (nome === 'qa' || !!anterior.decididaEm));
  return estado === 'nao-iniciado' && !parado && liberada ? 'iniciando' : estado;
}

export const rotuloDaEtapa = (estado: string): RotuloDeEstado => ETAPA[estado] ?? DESCONHECIDO(estado);
export const rotuloDaEntrega = (estado: string): RotuloDeEstado => ENTREGA[estado] ?? DESCONHECIDO(estado);
/** Entrega concluída com o flag de uma Fatia em execução: o que está acontecendo vale mais que "Concluída". */
const FLAG_EM_EXECUCAO: Record<string, RotuloDeEstado> = {
  ligando: { texto: 'Ligando flag', icone: 'lucideLoader', tom: 'azul', gira: true },
  desligando: { texto: 'Desligando flag', icone: 'lucideLoader', tom: 'azul', gira: true },
  falha: { texto: 'Falha no flag', icone: 'lucideCircleX', tom: 'vermelho' },
};
export const rotuloDoFlagEmExecucao = (flag: string | null | undefined): RotuloDeEstado | null => (flag ? (FLAG_EM_EXECUCAO[flag] ?? null) : null);

/** Estado do Fluxo na faixa; só o `em-rollback` (E6) tem rótulo próprio, os demais já aparecem pelas Etapas e pelos selos da E4c. */
export const rotuloDoFluxo = (estado: string): RotuloDeEstado => (estado === 'em-rollback' ? ENTREGA['em-rollback'] : DESCONHECIDO(estado));

export const CLASSES_DO_TOM: Record<TomDoEstado, string> = {
  neutro: 'border-line-strong bg-surface-2 text-fg-2',
  azul: 'border-brand/40 bg-brand-soft text-brand-fg',
  ambar: 'border-run-line bg-run-soft text-run-fg',
  verde: 'border-ok-line bg-ok-soft text-ok-fg',
  vermelho: 'border-bad-line bg-bad-soft text-bad-fg',
};

/** Ícone de cada Etapa no mapa. */
export const ICONE_DA_ETAPA: Record<string, string> = { abertura: 'lucideFilePlus', qa: 'lucideFlaskConical', hml: 'lucideMonitor', prd: 'lucideRocket' };

/** Do que mais precisa de alguém ao que só está esperando: é a ordem em que o mapa escolhe o "você está aqui". */
const ORDEM_DO_FOCO = ['aguardando-aprovacao', 'bloqueada', 'falhou', 'reprovada', 'executando'];
/** Estados em que há uma decisão ou uma ação pendente: a tela já abre o detalhe. */
export const ESTADOS_QUE_PEDEM_ACAO = ['aguardando-aprovacao', 'bloqueada', 'falhou'];

interface FluxoNoMapa { id: string; estado?: string; cancelamento?: unknown; aguardaProjeto?: string | null; etapas: readonly { etapa: string; estado: string; pipelineUrl?: string | null }[] }
export interface FocoDoMapa { fluxoId: string; etapa: string; estado: string; pipelineUrl: string | null }

/** A Etapa em que a Entrega está agora: um só marcador no mapa inteiro. `null` quando nada está em andamento. */
export function focoDoMapa(fluxos: readonly FluxoNoMapa[]): FocoDoMapa | null {
  // Quem está esperando outro Projeto (o front, a API) não leva o "você está aqui" (ADR-0028).
  const andando = fluxos.filter((f) => !f.cancelamento && f.estado !== 'superado');
  const vivos = andando.some((f) => !f.aguardaProjeto) ? andando.filter((f) => !f.aguardaProjeto) : andando;
  for (const estado of ORDEM_DO_FOCO) {
    for (const nome of ETAPAS_DO_FLUXO) {
      const fluxo = vivos.find((f) => f.etapas.some((e) => e.etapa === nome && e.estado === estado));
      if (fluxo) return { fluxoId: fluxo.id, etapa: nome, estado, pipelineUrl: fluxo.etapas.find((e) => e.etapa === nome)?.pipelineUrl ?? null };
    }
  }
  return null;
}

/** Código de falha da pipeline (ADR-0013) em português; o que não é conhecido aparece como veio (sempre escapado). */
export function falhaTraduzida(codigo: string): string {
  switch (codigo) {
    case 'pipeline.falhou':
      return 'A pipeline falhou.';
    case 'pipeline.cancelada':
      return 'A pipeline foi cancelada.';
    case 'gitlab.pipeline-recusada':
      return 'O GitLab recusou criar a pipeline. No projeto, confira Settings › CI/CD › Variables › “Minimum role to use pipeline variables” (Maintainer) e o .gitlab-ci.yml.';
    case 'gitlab.indisponivel':
      return 'A Esteira não conseguiu falar com o GitLab. Reexecute a Etapa.';
    case 'gitlab.sem-permissao':
      return 'O bot do GitLab não tem permissão no projeto.';
    case 'gitlab.bot-nao-configurado':
      return 'O grupo não tem o token do bot configurado na Esteira.';
    case 'acao-bot.sem-trigger-token':
      return 'O bot não conseguiu criar o trigger token no projeto.';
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

const ETAPAS_PULAVEIS = ['nao-iniciado', 'executando', 'aguardando-aprovacao', 'bloqueada', 'falhou'];

/** Um Projeto na gaveta do Atalho: o que ainda dá para pular nele. */
export interface ProjetoDoAtalho { fluxoId: string; nome: string; temHml: boolean; qa: boolean; hml: boolean; pode: boolean }

/** Os Projetos da Entrega com qa ou hml por decidir. Fluxo cancelado, superado, revertido ou reprovado fica de fora. */
export function projetosDoAtalho(fluxos: readonly EntregaFluxo[]): ProjetoDoAtalho[] {
  return fluxos.flatMap((f) => {
    if (f.estado === 'cancelado' || f.estado === 'superado' || !!f.cancelamento || !!f.rollback) return [];
    const estado = (etapa: string) => f.etapas.find((x) => x.etapa === etapa)?.estado ?? '';
    const temHml = etapasVisiveis([f]).includes('hml');
    if (estado('qa') === 'reprovada' || estado('hml') === 'reprovada') return [];
    const qa = ETAPAS_PULAVEIS.includes(estado('qa'));
    const hml = temHml && ETAPAS_PULAVEIS.includes(estado('hml'));
    return qa || hml ? [{ fluxoId: f.id, nome: f.projeto.nome, temHml, qa, hml, pode: !!f.permissoes?.podeUsarAtalho }] : [];
  });
}

export const MOTIVO_MAXIMO_DO_SUBSTITUIR = 1000;
export const MOTIVO_DO_SUBSTITUIR_DESATIVADO = 'Requer o papel Publicador (ou MOR) na Aplicação.';

/**
 * E4c: Ambiente em que um Fluxo `em-fila` espera, derivado na tela (a API não o devolve): a primeira Etapa `hml`/`prd` ainda
 * `nao-iniciado` cuja anterior está `concluido` (para o `hml`, o `qa` concluído). `null` se nenhuma bate.
 */
export function ambienteDaFila(etapas: readonly { etapa: string; estado: string }[]): 'hml' | 'prd' | null {
  const estado = (n: string) => etapas.find((e) => e.etapa === n)?.estado;
  if (estado('hml') === 'nao-iniciado' && estado('qa') === 'concluido') return 'hml';
  if (estado('prd') === 'nao-iniciado' && (estado('hml') ?? estado('qa')) === 'concluido') return 'prd';
  return null;
}

/** E4c: Reexecutar a Etapa que falhou; a opção de reconstruir a imagem não tem permissão própria no contrato (a API recusa com 403). */
export const MOTIVO_DO_REEXECUTAR_DESATIVADO = 'Requer o papel Publicador (ou MOR) na Aplicação.';

const DEPLOY: Record<string, RotuloDeEstado> = {
  executando: { texto: 'Executando', icone: 'lucideLoader', tom: 'azul', gira: true },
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
  return e6 && entrega.estado !== 'em-rollback' && entrega.estado !== 'revertida' && entrega.fluxos.length > 0 && entrega.fluxos.every((f) => !!f.cancelamento) ? 'cancelada' : entrega.estado;
}

const PAPEL_DA_REVERSAO = 'Requer o papel Publicador (ou MOR) na Aplicação.';
const MOTIVOS_DE_NAO_PODER: Record<string, string> = {
  'acesso.papel-insuficiente': PAPEL_DA_REVERSAO,
  'cancelamento.fluxo-invalido': 'Este Fluxo não pode mais ser cancelado: já está cancelado, Superado, revertido ou com a produção concluída ou em execução.',
  'rollback.fluxo-invalido': 'Só a produção concluída ou que falhou, e ainda não revertida, pode voltar.',
  'cancelamento.dependente': 'O outro Fluxo da Entrega depende deste: a Entrega inteira será cancelada, com o mesmo destino e motivo.',
  'rollback.ja-em-rollback': 'O Projeto já está em rollback: espere a correção ser publicada.',
  'rollback.sem-versao-anterior': 'Não há Artefato anterior em produção para voltar: o rollback não pode ser confirmado.',
  'rollback.projeto-da-esteira': 'O Projeto da própria Esteira não tem rollback por aqui: ele não pode ser revertido pela Esteira.',
  'rollback.contract-aplicado': 'Uma migração contract já aplicada bloqueia este rollback.',
  'rollback.producao-ocupada': 'Há outro Fluxo deste Projeto ocupando ou executando a produção: espere terminar para pedir o rollback.',
};
export const CODIGO_SEM_VERSAO_ANTERIOR = 'rollback.sem-versao-anterior';

/** E6: texto do `title` de um botão desativado; o código vem de `permissoes.motivoDeNaoPoder` (a API decide), o padrão cobre o código que o front não conhece. */
export function motivoDoBotao(motivos: Record<string, string> | null | undefined, chave: 'cancelar' | 'reverter' | 'voltarEntrega' | 'cancelarEntrega' | 'desvincular', padrao: string): string {
  return MOTIVOS_DE_NAO_PODER[motivos?.[chave] ?? ''] ?? padrao;
}
export const MOTIVO_DO_CANCELAR_DESATIVADO = 'Não é possível cancelar agora.';
export const MOTIVO_DO_ROLLBACK_DESATIVADO = 'Não é possível fazer o rollback agora.';
export const MOTIVO_DO_DESVINCULAR_DESATIVADO = 'Não é possível desvincular este Fluxo agora.';
export const MOTIVO_DO_VOLTAR_DESATIVADO = 'Não é possível voltar a Entrega agora: ao menos dois Projetos precisam estar publicados.';

/** E7c: estado do flag de uma Fatia em um Ambiente: ícone + texto + tom (nunca só cor). */
export interface EstadoDoFlagNoAmbiente extends RotuloDeEstado {
  ambiente: 'qa' | 'hml' | 'prd';
  ligado: boolean;
}
interface FluxoComFlags { etapas: readonly { etapa: string; estado: string }[]; flagsDeProducao?: readonly { fatia: string; ligado: boolean; estado: string; divergente: boolean }[] | null }

const LIGADO: RotuloDeEstado = { texto: 'Ligado', icone: 'lucideToggleRight', tom: 'verde' };
const DESLIGADO: RotuloDeEstado = { texto: 'Desligado', icone: 'lucideToggleLeft', tom: 'neutro' };
const SEM_FLAG: RotuloDeEstado = { texto: 'Sem flag', icone: 'lucideMinus', tom: 'neutro' };

/**
 * E7c: `qa` e `hml` são derivados do Fluxo (Fatia selecionada nele + Etapa concluída, sem campo novo); `prd` vem de
 * `flagsDeProducao` (`ligado`, `estado`, `divergente`). Fatia sem flag aparece "Sem flag" nos três.
 */
export function estadoDoFlagPorAmbiente(fluxo: FluxoComFlags, fatia: { codigo: string; comFlag: boolean }): EstadoDoFlagNoAmbiente[] {
  const ambientes = ['qa', 'hml', 'prd'] as const;
  if (!fatia.comFlag) return ambientes.map((ambiente) => ({ ambiente, ligado: false, ...SEM_FLAG }));
  const concluida = (n: string) => fluxo.etapas.find((e) => e.etapa === n)?.estado === 'concluido';
  const derivado = (ambiente: 'qa' | 'hml'): EstadoDoFlagNoAmbiente => ({ ambiente, ligado: concluida(ambiente), ...(concluida(ambiente) ? LIGADO : DESLIGADO) });
  const flag = fluxo.flagsDeProducao?.find((f) => f.fatia === fatia.codigo);
  let prd: RotuloDeEstado = DESLIGADO;
  if (flag) {
    if (flag.estado === 'aplicando') prd = { texto: 'Aplicando', icone: 'lucideLoader', tom: 'azul', gira: true };
    else if (flag.estado === 'falhou') prd = { texto: 'Falhou', icone: 'lucideCircleX', tom: 'vermelho' };
    else if (flag.ligado) prd = LIGADO;
    if (flag.divergente) prd = { texto: `${prd.texto}, divergente`, icone: 'lucideTriangleAlert', tom: 'ambar' };
  }
  const hml = fluxo.etapas.some((e) => e.etapa === 'hml') ? [derivado('hml')] : [];
  return [derivado('qa'), ...hml, { ambiente: 'prd', ligado: !!flag?.ligado, ...prd }];
}

interface FatiaMarcavel { codigo: string; comFlag: boolean; liberacao?: { estado: string; semFlag: boolean } | null }
interface EntregaMarcavel { fluxos: readonly { estado?: string; fatias: readonly FatiaMarcavel[]; etapas: readonly { etapa: string; estado: string }[] }[] }

/**
 * E7c: códigos das Fatias que a caixa deixa marcar, na ordem da Entrega: com flag, `liberacao.estado = aguardando` e, se a
 * Fatia está em mais de um Fluxo vivo (`api + frontend`), todos com o `prd` concluído. Só estado visível; a ordem e as
 * travas de dependência são da API.
 */
export function fatiasMarcaveis(entrega: EntregaMarcavel): string[] {
  const vivos = entrega.fluxos.filter((f) => f.estado !== 'superado');
  const prontoEmPrd = (f: { etapas: readonly { etapa: string; estado: string }[] }) => f.etapas.find((e) => e.etapa === 'prd')?.estado === 'concluido';
  const codigos: string[] = [];
  for (const fluxo of vivos) {
    for (const fatia of fluxo.fatias) {
      if (codigos.includes(fatia.codigo)) continue;
      if (!fatia.comFlag || fatia.liberacao?.semFlag || fatia.liberacao?.estado !== 'aguardando') continue;
      const fluxosDaFatia = vivos.filter((f) => f.fatias.some((x) => x.codigo === fatia.codigo));
      if (fluxosDaFatia.every(prontoEmPrd)) codigos.push(fatia.codigo);
    }
  }
  return codigos;
}
