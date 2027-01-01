import type { DecisaoDaEtapa, SeveridadeDoAchado } from './analises.tipos';
import type { TomDoEstado } from './entregas.apresentacao';

/** Apresentação das Análises (E2): rótulos em português; texto desconhecido aparece como veio (sempre escapado). */
export const SEVERIDADES: readonly { id: SeveridadeDoAchado; rotulo: string; plural: string; classe: string }[] = [
  { id: 'critica', rotulo: 'Crítica', plural: 'críticas', classe: 'text-bad-fg' },
  { id: 'alta', rotulo: 'Alta', plural: 'altas', classe: 'text-run-fg' },
  { id: 'media', rotulo: 'Média', plural: 'médias', classe: 'text-sev-media' },
  { id: 'baixa', rotulo: 'Baixa', plural: 'baixas', classe: 'text-sev-baixa' },
];

export const FILTROS_DE_SEVERIDADE = [...SEVERIDADES, { id: 'info' as const, rotulo: 'Info' }];

export const rotuloDaSeveridade = (s: string): string => FILTROS_DE_SEVERIDADE.find((x) => x.id === s)?.rotulo ?? s;
export const classeDaSeveridade = (s: string): string => SEVERIDADES.find((x) => x.id === s)?.classe ?? 'text-fg-2';

const VEREDITOS: Record<string, { texto: string; tom: TomDoEstado }> = {
  aprovado: { texto: 'Aprovado', tom: 'verde' },
  reprovado: { texto: 'Reprovado', tom: 'vermelho' },
  erro: { texto: 'Erro na análise', tom: 'ambar' },
};
export const rotuloDoVeredito = (v: string): { texto: string; tom: TomDoEstado } => VEREDITOS[v] ?? { texto: v, tom: 'neutro' };

type Contagem = Partial<Record<SeveridadeDoAchado, number | string>>;

/** "1 crítica · 2 altas"; sem nenhum Achado, "sem Achados". */
export function resumoDaContagem(c: Contagem): string {
  const partes = SEVERIDADES.flatMap((s) => {
    const n = Number(c[s.id] ?? 0);
    return n > 0 ? [`${n} ${n === 1 ? s.rotulo.toLowerCase() : s.plural}`] : [];
  });
  const info = Number((c as Record<string, number | string | undefined>)['info'] ?? 0);
  if (info > 0) partes.push(`${info} ${info === 1 ? 'informativo' : 'informativos'}`);
  return partes.length ? partes.join(' · ') : 'sem Achados';
}

const FONTES: Record<string, { nome: string; icone: string }> = {
  opengrep: { nome: 'SAST (Opengrep)', icone: 'lucideShield' },
  'trivy-fs': { nome: 'SCA (Trivy)', icone: 'lucideBox' },
  'trivy-image': { nome: 'Imagem (Trivy)', icone: 'lucideBox' },
  betterleaks: { nome: 'Segredos (Betterleaks)', icone: 'lucideKeyRound' },
  checkov: { nome: 'Infraestrutura (Checkov)', icone: 'lucideServer' },
  zap: { nome: 'DAST (ZAP)', icone: 'lucideBug' },
  smoke: { nome: 'Smoke', icone: 'lucideFlaskConical' },
  'agent-code-review': { nome: 'code-review (agente)', icone: 'lucideCode' },
  'agent-security': { nome: 'security (agente)', icone: 'lucideShield' },
  'agent-qa': { nome: 'qa-agent', icone: 'lucideBot' },
};

/** Nome e ícone da ferramenta ou agente; o que a tela não conhece aparece como a pipeline mandou. */
export function fonteDaAnalise(fonte: string): { nome: string; icone: string } {
  // A pipeline nomeia o scan de imagem como "trivy-image-<imagem>".
  const imagem = /^trivy-image-(.+)$/.exec(fonte)?.[1];
  if (imagem) return { nome: `Imagem ${imagem} (Trivy)`, icone: 'lucideBox' };
  return FONTES[fonte] ?? { nome: fonte, icone: 'lucideShieldCheck' };
}

/** Os cartões da Visão geral: o que o gate conta (sem Exceção) mais o que uma Exceção cobre. */
export const CARTOES_DE_SEVERIDADE: readonly { id: SeveridadeDoAchado; rotulo: string; classe: string; cor: string; icone: string }[] = SEVERIDADES.map((s) => ({
  id: s.id,
  rotulo: s.rotulo,
  classe: s.classe,
  cor: { critica: 'var(--bad)', alta: 'var(--run)', media: '#C9B458', baixa: 'var(--low)', info: 'var(--low)' }[s.id],
  icone: s.id === 'critica' || s.id === 'alta' ? 'lucideTriangleAlert' : 'lucideBug',
}));

export function cobertosPorSeveridade(liberados: readonly { severidade: string; achados: number | string }[], severidade: SeveridadeDoAchado): number {
  return liberados.filter((l) => l.severidade === severidade).reduce((soma, l) => soma + Number(l.achados), 0);
}

export function legendaDoCartao(severidade: SeveridadeDoAchado, quantos: number, decisao: string, cobertos = 0): string {
  if (cobertos > 0) {
    const coberta = `${cobertos} ${cobertos === 1 ? 'coberta' : 'cobertas'} por Exceção`;
    return quantos === 0 ? coberta : `${quantos} sem Exceção · ${coberta}`;
  }
  if (quantos === 0) return 'nenhuma';
  if (severidade === 'baixa') return 'informativas';
  if (severidade === 'media' && decisao !== 'bloqueado' && decisao !== 'bloqueou') return 'não bloqueiam';
  return 'sem Exceção';
}

export const custoEmDolar = (valor: number | string): string => `US$ ${Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Linha "Gate de segurança": Liberado / Avisou / Bloqueou, com o motivo que a API devolveu. */
export function textoDoGate(g: DecisaoDaEtapa): { texto: string; tom: TomDoEstado } {
  if (g.decisao === 'liberado') return { texto: 'Liberado', tom: 'verde' };
  if (g.decisao === 'avisou') return { texto: 'Avisou', tom: 'ambar' };
  if (g.decisao === 'bloqueado' || g.decisao === 'bloqueou') {
    const c = g.contagem;
    const detalhe = resumoDaContagem({ critica: c.critica, alta: c.alta });
    return { texto: `Bloqueou: ${detalhe === 'sem Achados' ? (g.motivo ?? 'motivo não informado') : detalhe}`, tom: 'vermelho' };
  }
  return { texto: g.decisao, tom: 'neutro' };
}
