export { janelaDePaginas } from '../../shared/ui/paginacao/paginar';
/** Regras de exibição do Painel de Fatias, puras (sem Angular): rótulos, janela de páginas, hora e link seguro. */

export type TomDoBadge = 'neutro' | 'azul' | 'ambar' | 'vermelho';

export interface RotuloDeEstado {
  texto: string;
  /** Nome do ícone lucide; o badge sempre leva ícone e texto (nunca só cor). */
  icone: string;
  tom: TomDoBadge;
}

const ESTADOS: Record<string, RotuloDeEstado> = {
  planejada: { texto: 'Planejada', icone: 'lucideCircleDashed', tom: 'neutro' },
  'com-spec': { texto: 'Com spec', icone: 'lucideFileText', tom: 'neutro' },
  'em-execucao': { texto: 'Em execução', icone: 'lucideLoaderCircle', tom: 'azul' },
  'em-revisao': { texto: 'Em revisão', icone: 'lucideGitPullRequest', tom: 'azul' },
  'pronta-para-entrega': { texto: 'Pronta para Entrega', icone: 'lucidePackageCheck', tom: 'ambar' },
  'aguardando-liberacao': { texto: 'Aguardando liberação', icone: 'lucideHourglass', tom: 'ambar' },
  liberada: { texto: 'Liberada', icone: 'lucideCircleCheck', tom: 'neutro' },
  excluida: { texto: 'Excluída', icone: 'lucideTrash2', tom: 'neutro' },
};

/** E7b: o estado da `LiberacaoDaFatia` manda sobre o estado lido do GitLab (a linha `liberada` pode estar liberando ou com falha). */
const ESTADOS_DA_LIBERACAO: Record<string, RotuloDeEstado> = {
  aguardando: { texto: 'Aguardando liberação', icone: 'lucideHourglass', tom: 'ambar' },
  liberando: { texto: 'Liberando…', icone: 'lucideLoaderCircle', tom: 'azul' },
  liberada: { texto: 'Liberada', icone: 'lucideCircleCheck', tom: 'neutro' },
  'falha-ao-liberar': { texto: 'Falha ao liberar', icone: 'lucideTriangleAlert', tom: 'vermelho' },
  'liberada-em-parte': { texto: 'Liberada em parte', icone: 'lucideClock', tom: 'ambar' },
  excluida: { texto: 'Excluída', icone: 'lucideTrash2', tom: 'neutro' },
};

export function rotuloDoEstado(estado: string, emCorrecao: boolean, liberacao: string | null = null): RotuloDeEstado {
  const daLiberacao = liberacao ? ESTADOS_DA_LIBERACAO[liberacao] : undefined;
  if (daLiberacao) return daLiberacao;
  const conhecido = ESTADOS[estado];
  if (!conhecido) return { texto: estado, icone: 'lucideCircleHelp', tom: 'neutro' };
  return estado === 'em-revisao' && emCorrecao ? { ...conhecido, texto: 'Em correção' } : conhecido;
}

export function rotuloDoProjeto(repositorio: string): string {
  return repositorio === 'api' ? 'API' : repositorio === 'frontend' ? 'Front' : repositorio;
}

export interface RotuloDePipeline {
  texto: string;
  icone: string;
}

const PIPELINES: Record<string, RotuloDePipeline> = {
  success: { texto: 'pipeline verde', icone: 'lucideCircleCheck' },
  failed: { texto: 'pipeline falhou', icone: 'lucideCircleX' },
  running: { texto: 'pipeline rodando', icone: 'lucideLoaderCircle' },
  pending: { texto: 'pipeline na fila', icone: 'lucideClock' },
  canceled: { texto: 'pipeline cancelado', icone: 'lucideCircleSlash' },
};

export function rotuloDoPipeline(status: string | null | undefined): RotuloDePipeline {
  if (!status) return { texto: 'sem pipeline', icone: 'lucideCircleDashed' };
  return PIPELINES[status] ?? { texto: `pipeline ${status}`, icone: 'lucideCircleHelp' };
}

/** Só http/https vindos da API viram `href`; qualquer outro esquema (javascript:, data:), relativo ou vazio é ignorado. */
export function linkSeguro(valor: string | null | undefined): string | null {
  const texto = valor?.trim();
  if (!texto) return null;
  try {
    const url = new URL(texto);
    return url.protocol === 'https:' || url.protocol === 'http:' ? texto : null;
  } catch {
    return null;
  }
}

/**
 * Link da issue de limpeza (E8): a API manda o caminho a partir da raiz do GitLab (`/<workspace>/-/issues/<n>`); a base vem da
 * configuração de runtime. Sem base segura ou com caminho estranho (`//host`, esquema perigoso) não há link.
 */
export function linkDaIssue(link: string | null | undefined, base: string | null | undefined): string | null {
  const caminho = link?.trim();
  if (!caminho) return null;
  if (!caminho.startsWith('/')) return linkSeguro(caminho);
  if (caminho.startsWith('//')) return null;
  const raiz = linkSeguro(base)?.replace(/\/+$/, '');
  return raiz ? raiz + caminho : null;
}

/** `1 2 … 5 6 7 … 59 60`: duas primeiras, a atual com vizinhas e duas últimas (páginas de 1 a `total`). */
/** "HH:MM" do instante, no fuso do navegador; nulo se faltar ou for inválido. */
export function horaDosDados(instante: string | null | undefined): string | null {
  if (!instante) return null;
  const data = new Date(instante);
  if (Number.isNaN(data.getTime())) return null;
  return `${String(data.getHours()).padStart(2, '0')}:${String(data.getMinutes()).padStart(2, '0')}`;
}

const MOTIVOS: Record<string, string> = {
  papel: 'Seu papel não permite esta ação.',
  'sem-mr-aberta': 'A Fatia não tem merge request aberta.',
  'sem-mr-fechada': 'A Fatia não tem merge request fechada para reabrir.',
  'ci-nao-verde': 'Todas as MRs abertas precisam estar com o CI verde.',
  'repositorio-sem-cadastro': 'A Fatia pede um repositório que a aplicação não tem cadastrado. Cadastre o projeto antes de aprovar.',
  'decisao-em-andamento': 'Já há uma decisão em andamento para esta Fatia.',
  'review-ja-pedido': 'O review já foi pedido.',
  'nao-falhou': 'Só uma Ação que falhou pode ser reexecutada.',
  'nao-e-a-ultima': 'Já existe uma Ação mais recente do mesmo tipo nesta MR.',
};

/** Texto do `title` do botão desativado: a API manda o código do motivo; desconhecido volta como veio. */
export function textoDoMotivo(motivo: string | null | undefined): string | null {
  if (!motivo) return null;
  return MOTIVOS[motivo] ?? motivo;
}

export interface RotuloDeDecisao {
  texto: string;
  icone: string;
}

const DECISOES: Record<string, RotuloDeDecisao> = {
  aprovando: { texto: 'aprovação pedida', icone: 'lucideClock' },
  reprovando: { texto: 'reprovação pedida', icone: 'lucideClock' },
  reabrindo: { texto: 'reabrindo a MR', icone: 'lucideClock' },
  falhou: { texto: 'falhou — reexecutar na gaveta', icone: 'lucideCircleX' },
};

/** Estado da decisão na linha; `nenhuma` (ou campo ausente, flag desligada) não mostra nada. */
export function rotuloDaDecisao(decisao: string | null | undefined): RotuloDeDecisao | null {
  return (decisao && DECISOES[decisao]) || null;
}

export interface RotuloDeReview extends RotuloDeDecisao {
  /** Só `aberto` com http/https vira link; texto da API nunca vira HTML. */
  link: string | null;
}

export function rotuloDoReview(review: { estado: string; link: string | null } | null | undefined): RotuloDeReview | null {
  switch (review?.estado) {
    case 'pedido':
      return { texto: 'review pedido…', icone: 'lucideClock', link: null };
    case 'aberto':
      return { texto: 'review aberto', icone: 'lucideExternalLink', link: linkSeguro(review.link) };
    case 'falhou':
      return { texto: 'review falhou', icone: 'lucideCircleX', link: null };
    default:
      return null;
  }
}

const TIPOS_DE_ACAO: Record<string, string> = { 'abrir-review': 'Abrir review', aprovar: 'Aprovar', reprovar: 'Reprovar', reabrir: 'Reabrir MR' };
const ICONES_DE_ACAO: Record<string, string> = {
  pedida: 'lucideClock',
  executando: 'lucideLoaderCircle',
  confirmada: 'lucideCircleCheck',
  falhou: 'lucideCircleX',
  cancelada: 'lucideCircleSlash',
};

/** Linha da seção "Ações do bot" na gaveta: tipo e estado em texto, com ícone. */
export function rotuloDaAcao(acao: { tipo: string; estado: string }): { tipo: string; estado: string; icone: string } {
  return { tipo: TIPOS_DE_ACAO[acao.tipo] ?? acao.tipo, estado: acao.estado, icone: ICONES_DE_ACAO[acao.estado] ?? 'lucideCircleHelp' };
}

/** "há N dias" desde a publicação (E7b); 0 vira "hoje". */
export function textoDaIdade(dias: number): string {
  if (dias <= 0) return 'hoje';
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`;
}

/** E8b: a Fatia vencida (exclusão com limpeza pendente ou aguardando liberação) além do prazo da Aplicação; sem o campo (flag desligada) = não vencida. */
export function vencidaDaLinha(f: {
  exclusao?: { vencida?: boolean; idadeDias: number; prazoDias?: number } | null;
  liberacao?: { vencida?: boolean; idadeDias: number; prazoDias?: number } | null;
}): { dias: number; prazoDias: number | null } | null {
  const origem = f.exclusao?.vencida ? f.exclusao : f.liberacao?.vencida ? f.liberacao : null;
  return origem ? { dias: origem.idadeDias, prazoDias: origem.prazoDias ?? null } : null;
}

export function textoDaVencida(v: { dias: number; prazoDias: number | null }): { rotulo: string; apoio: string | null } {
  return {
    rotulo: `Vencida há ${v.dias} ${v.dias === 1 ? 'dia' : 'dias'}`,
    apoio: v.prazoDias == null ? null : `Prazo da Aplicação: ${v.prazoDias} ${v.prazoDias === 1 ? 'dia' : 'dias'}`,
  };
}

/** O que falta na Fatia, em uma frase; sem nada a dizer, o progresso que a API leu (tasks). */
export function textoDoProgresso(f: {
  estado: string; progresso?: string | null; emCorrecao?: boolean; acoes?: { podeAprovar: { pode: boolean; motivo?: string | null } } | null;
}): string {
  if (f.estado === 'com-spec') return f.progresso ?? 'spec aprovada, execução não começou';
  if (f.estado === 'em-revisao') {
    if (f.emCorrecao) return 'reprovada, em correção';
    if (f.acoes?.podeAprovar.pode) return 'CI verde, aguardando você';
    if (f.acoes?.podeAprovar.motivo === 'ci-nao-verde') return 'aguardando o CI ficar verde';
    if (f.acoes?.podeAprovar.motivo === 'repositorio-sem-cadastro') return 'falta cadastrar um projeto da Fatia';
  }
  return f.progresso ?? '';
}

/** CI da MR na tela de Reviews: tom do selo (`.pill`) e texto. */
export function rotuloDoCi(status: string | null | undefined): { tom: string; texto: string } {
  switch (status) {
    case 'success':
      return { tom: 'ok', texto: 'CI verde' };
    case 'running':
    case 'pending':
    case 'created':
      return { tom: 'run', texto: 'CI rodando' };
    case 'failed':
      return { tom: 'bad', texto: 'CI falhou' };
    default:
      return { tom: '', texto: status ? `CI ${status}` : 'Sem CI' };
  }
}

/** Estado do preview na tela de Reviews, a partir do estado do review que a API deriva. */
export function rotuloDoPreview(estado: string | null | undefined): { tom: string; texto: string } {
  switch (estado) {
    case 'aberto':
      return { tom: 'ok', texto: 'Preview no ar' };
    case 'pedido':
      return { tom: 'run', texto: 'Montando o preview' };
    case 'falhou':
      return { tom: 'bad', texto: 'O preview falhou' };
    default:
      return { tom: '', texto: 'Sem preview' };
  }
}
