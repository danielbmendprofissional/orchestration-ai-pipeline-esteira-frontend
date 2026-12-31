import type { TomDoEstado } from '../entregas/entregas.apresentacao';
import type { AchadoParaPedido, Excecao, ExcecaoDetalhe, GrupoDeExcecao, OndeAparece, PermissoesDaAplicacao, TipoDeExcecao } from './excecoes.tipos';

/** Apresentação das Exceções (E2b): rótulo, ícone e tom de cada estado, prazos e regra de exibição das ações. Texto e ícone sempre; a cor só reforça. */

/** Ordem das abas do protótipo; `id` é o `grupo` da query. */
export const GRUPOS: readonly { id: GrupoDeExcecao; rotulo: string }[] = [
  { id: 'pendentes', rotulo: 'Aguardando aprovação' },
  { id: 'ativas', rotulo: 'Ativas' },
  { id: 'vencendo', rotulo: 'Vencendo' },
  { id: 'vencidas', rotulo: 'Vencidas' },
  { id: 'encerradas', rotulo: 'Encerradas' },
  { id: 'todas', rotulo: 'Todas' },
];

export const GRUPO_PADRAO: GrupoDeExcecao = 'pendentes';
export const grupoValido = (valor: string | undefined): GrupoDeExcecao =>
  GRUPOS.find((g) => g.id === valor)?.id ?? GRUPO_PADRAO;

/** Prazo máximo por tipo (protótipo): falso positivo 180 dias, risco aceito 90. */
export const TIPOS: readonly { id: TipoDeExcecao; rotulo: string; maxDias: number; dica: string }[] = [
  { id: 'falso-positivo', rotulo: 'Falso positivo', maxDias: 180, dica: 'Explique por que o achado não é real neste código.' },
  { id: 'risco-aceito', rotulo: 'Risco aceito', maxDias: 90, dica: 'Explique a mitigação e até quando corrige.' },
];
export const rotuloDoTipo = (tipo: string): string => TIPOS.find((t) => t.id === tipo)?.rotulo ?? tipo;

/** O Ambiente `review` não existe aqui: a Política dele só avisa. */
export const AMBIENTES: readonly { id: string; rotulo: string }[] = [
  { id: 'qa', rotulo: 'QA' },
  { id: 'hml', rotulo: 'HML' },
  { id: 'producao', rotulo: 'PRD' },
];
export const rotuloDoAmbiente = (id: string): string => AMBIENTES.find((a) => a.id === id)?.rotulo ?? id;

export const MOTIVO_MINIMO_DA_DECISAO = 10;
export const MOTIVO_MINIMO_DO_PEDIDO = 20;

const dois = (n: number) => String(n).padStart(2, '0');
const aoMeioDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** `yyyy-MM-dd` (data pura da API) como dia local; sem fuso, então nunca escorrega de dia. */
function diaLocal(data: string): Date {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(a, m - 1, d);
}

/** Dias de calendário entre hoje e a data (negativo = já passou). */
export function diasAte(validaAte: string, hoje: Date): number {
  return Math.round((diaLocal(validaAte).getTime() - aoMeioDia(hoje).getTime()) / 86_400_000);
}

export function dataEmDias(dias: number, hoje: Date): string {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

/** `2027-01-20` → `20/01/2027`. Valor fora do formato volta como veio. */
export function dataBr(data: string): string {
  const [a, m, d] = data.split('-');
  return a && m && d ? `${d}/${m}/${a}` : data;
}

const plural = (n: number, unidade: string) => `${n} ${unidade}${Math.abs(n) === 1 ? '' : 's'}`;

export interface EstadoApresentado {
  texto: string;
  icone: string;
  tom: TomDoEstado;
}

export function estadoDaExcecao(e: Excecao, hoje: Date): EstadoApresentado {
  switch (e.estado) {
    case 'pendente':
      return { texto: 'Aguardando aprovação', icone: 'lucideClock', tom: 'ambar' };
    case 'reprovada':
      return { texto: 'Reprovada', icone: 'lucideCircleX', tom: 'neutro' };
    case 'revogada':
      return { texto: 'Revogada', icone: 'lucideCircleX', tom: 'neutro' };
    case 'cancelada':
      return { texto: 'Cancelada', icone: 'lucideCircleX', tom: 'neutro' };
    case 'excluida':
      return { texto: 'Excluída', icone: 'lucideCircleX', tom: 'neutro' };
    case 'ativa':
      if (e.vencida) return { texto: 'Vencida · bloqueia de novo', icone: 'lucideCircleX', tom: 'vermelho' };
      if (e.vencendo) return { texto: `Vence em ${plural(diasAte(e.validaAte, hoje), 'dia')}`, icone: 'lucideTriangleAlert', tom: 'ambar' };
      return { texto: 'Ativa', icone: 'lucideCircleCheck', tom: 'verde' };
    default:
      return { texto: e.estado, icone: 'lucideCircleHelp', tom: 'neutro' };
  }
}

/** Coluna "Validade" da lista. */
export function textoDaValidade(e: Excecao, hoje: Date): { texto: string; tom: TomDoEstado } {
  if (e.estado === 'pendente') return { texto: `pedida até ${dataBr(e.validaAte)}`, tom: 'neutro' };
  if (e.estado !== 'ativa') return { texto: '—', tom: 'neutro' };
  const dias = diasAte(e.validaAte, hoje);
  if (e.vencida) return { texto: `venceu há ${plural(-dias, 'dia')}`, tom: 'vermelho' };
  if (e.vencendo) return { texto: `vence em ${plural(dias, 'dia')}`, tom: 'ambar' };
  return { texto: `até ${dataBr(e.validaAte)}`, tom: 'neutro' };
}

export interface AcoesDaExcecao {
  aprovar: boolean;
  reprovar: boolean;
  cancelar: boolean;
  revogar: boolean;
  renovar: boolean;
  /** Quem pediu e é MOR aprova a própria: a confirmação pede motivo. */
  autoaprovacao: boolean;
}

export interface QuemEstaVendo {
  nome: string;
  perfis: readonly string[];
}

/**
 * O que aparece na gaveta, por papel (`permissoes` da Aplicação da Exceção) e estado. O que o papel não pode não existe
 * (a API recusa de qualquer forma). "Quem pediu" é conferido pelo nome: a lista não traz o identificador da pessoa.
 */
export function acoesDaExcecao(e: Excecao, permissoes: PermissoesDaAplicacao | null, eu: QuemEstaVendo): AcoesDaExcecao {
  const nenhuma: AcoesDaExcecao = { aprovar: false, reprovar: false, cancelar: false, revogar: false, renovar: false, autoaprovacao: false };
  const mor = eu.perfis.includes('mor');
  const meu = e.pedidaPorNome === eu.nome;
  const decide = permissoes?.podeDecidirExcecao === true;
  const pede = permissoes?.podePedirExcecao === true;

  if (e.estado === 'pendente') {
    const decidePedido = decide && (!meu || mor);
    return { ...nenhuma, cancelar: meu, aprovar: decidePedido, reprovar: decidePedido, autoaprovacao: decidePedido && meu };
  }
  if (e.estado === 'ativa') return { ...nenhuma, revogar: decide && !e.vencida, renovar: pede };
  return nenhuma;
}

/** Atalhos de prazo da tela de pedido: 30, 90 e 180, dentro do máximo do tipo. */
export const atalhosDePrazo = (tipo: string): number[] => {
  const max = TIPOS.find((t) => t.id === tipo)?.maxDias ?? 0;
  return [30, 90, 180].filter((d) => d <= max);
};

export interface DadosDoPedido {
  tipo: string;
  ambientes: readonly string[];
  validaAte: string;
  motivo: string;
}

export interface AvaliacaoDoPedido {
  /** Para o botão desabilitado dizer o que falta (`Falta: …`). */
  faltam: string[];
  erroDaData: string;
  avisoDaData: string;
  faltamNoMotivo: number;
}

export function avaliarPedido(dados: DadosDoPedido, hoje: Date): AvaliacaoDoPedido {
  const tipo = TIPOS.find((t) => t.id === dados.tipo);
  const max = tipo?.maxDias ?? 0;
  const dias = dados.validaAte ? diasAte(dados.validaAte, hoje) : NaN;
  let erroDaData = '';
  if (!dados.validaAte) erroDaData = 'Escolha a data';
  else if (dias < 1) erroDaData = 'Precisa ser depois de hoje';
  else if (dias > max) erroDaData = `${tipo?.rotulo ?? dados.tipo}: no máximo ${max} dias (até ${dataBr(dataEmDias(max, hoje))})`;

  const faltamNoMotivo = Math.max(0, MOTIVO_MINIMO_DO_PEDIDO - dados.motivo.trim().length);
  const faltam = [
    dados.ambientes.length === 0 && 'marque ao menos um ambiente',
    erroDaData && 'ajuste a validade',
    faltamNoMotivo > 0 && 'escreva o motivo',
  ].filter((f): f is string => !!f);

  return {
    faltam,
    erroDaData,
    avisoDaData: erroDaData ? '' : `vence em ${plural(dias, 'dia')}; depois disso o achado volta a bloquear`,
    faltamNoMotivo,
  };
}

/** Link da Etapa onde o Achado aparece: a tela da Entrega (a Etapa fica na faixa dela). */
export const linkDaEtapa = (o: Pick<OndeAparece, 'entregaId'> & Partial<OndeAparece>): string[] => ['/entregas', o.entregaId ?? ''];

/** "Ver na auditoria": o histórico da Exceção é a categoria `excecao`, com o objeto igual à chave do tipo do Achado. */
export function linkDaAuditoria(e: Pick<Excecao, 'aplicacaoId' | 'chaveDoTipo'>): { rota: string[]; query: Record<string, string> } {
  return { rota: ['/auditoria'], query: { app: e.aplicacaoId, cat: 'excecao', objeto: e.chaveDoTipo, periodo: 'tudo' } };
}

/** Classes do protótipo (`.pill`, `.stat`, `.val`) para cada tom e severidade. */
export const CLASSE_DO_TOM: Record<TomDoEstado, string> = { verde: 'ok', ambar: 'run', vermelho: 'bad', azul: 'blue', neutro: 'none' } as Record<TomDoEstado, string>;
export const classeDaPilula = (severidade: string): string => (severidade === 'critica' ? 'pill bad' : severidade === 'alta' ? 'pill run' : 'pill');
export const iniciais = (nome: string): string =>
  nome.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/** Renovar é um pedido novo, com o tipo e os Ambientes da Exceção, ligado a ela. */
export function achadoParaRenovar(d: ExcecaoDetalhe): AchadoParaPedido {
  return {
    aplicacaoId: d.aplicacaoId, aplicacaoNome: d.aplicacaoNome, chaveDoTipo: d.chaveDoTipo, titulo: d.achadoTitulo, fonte: d.achadoFonte,
    regraId: d.achadoRegraId, severidade: d.achadoSeveridade, entregaId: d.entregaId, fluxoId: d.fluxoId,
    renova: { id: d.id, tipo: d.tipo, ambientes: d.ambientes },
  };
}
