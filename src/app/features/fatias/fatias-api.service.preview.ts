import { Injectable } from '@angular/core';
import type {
  AcaoDaFatia,
  AcaoPedida,
  AcoesPedidas,
  AplicacaoDoPainel,
  DecisaoDaFatia,
  EstadoDaFatia,
  FatiaDoPainel,
  FiltroFatias,
  Gaveta,
  FatiaExcluida,
  FatiaLiberadaDepois,
  Hotfixes,
  IssueDeLimpeza,
  LiberacaoDaLinha,
  PainelLista,
  PedidoDePagina,
} from './fatias.tipos';

/**
 * Dados falsos do build `preview` (`docs/agents/padrao-frontend.md`, "Preview da Fatia"): o angular.json troca
 * `fatias-api.service.ts` por este arquivo; a superfície pública é a mesma (conferida em
 * `fatias-api.service.preview.spec.ts`). 2 Aplicações, 300 linhas em todos os estados desta fatia, tipadas pelo
 * contrato gerado e em memória, sem API nem GitLab.
 */
const APLICACOES = [
  { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto', sigla: 'VLT' },
  { id: '019a0000-0000-7000-8000-000000000002', nome: 'Portal do Cliente', sigla: 'PCL' },
];

const ENTREGA_DO_PREVIEW = '019a0000-0000-7000-8000-0000000000e1';
const ESTADOS: EstadoDaFatia[] = ['planejada', 'com-spec', 'em-execucao', 'em-revisao', 'pronta-para-entrega'];
const LETRAS = ['A', 'B', 'C', 'D', 'E', 'P', 'T', 'X'];
const RISCOS = ['baixo', 'medio', 'alto'];
const REPOSITORIOS = [['api'], ['frontend'], ['api', 'frontend']];
const ORDEM_DE_RISCO: Record<string, number> = { baixo: 1, medio: 2, alto: 3 };

function montarFatias(): FatiaDoPainel[] {
  return Array.from({ length: 300 }, (_, i) => {
    const aplicacao = APLICACOES[i % 2];
    const n = Math.floor(i / 2);
    const estado = ESTADOS[n % ESTADOS.length];
    const codigo = `${LETRAS[n % LETRAS.length]}${Math.floor(n / LETRAS.length) + 1}`;
    return {
      aplicacaoId: aplicacao.id,
      aplicacao: aplicacao.nome,
      sigla: aplicacao.sigla,
      codigo,
      // Texto do GitLab com marcação: a tela precisa mostrá-lo como texto.
      titulo: n % 37 === 0 ? `Fatia ${codigo} <b>em negrito</b> & "aspas"` : `Fatia ${codigo} de ${aplicacao.nome}`,
      estado,
      progresso: estado === 'em-execucao' ? `${(n % 6) + 1}/7 tasks` : estado === 'em-revisao' ? '7/7 tasks' : null,
      emCorrecao: estado === 'em-revisao' && n % 2 === 0,
      formatoAnterior: n % 11 === 0,
      risco: RISCOS[n % RISCOS.length],
      status: estado === 'planejada' ? 'planejada' : 'aprovada',
      statusReconhecido: true,
      repositorios: REPOSITORIOS[n % REPOSITORIOS.length],
      specDisponivel: estado !== 'planejada',
      // E1a: nas Prontas, uma a cada 4 é sem flag, uma a cada 9 já está numa Entrega; depende da anterior a cada 6.
      flag: !(estado === 'pronta-para-entrega' && Math.floor(n / 5) % 4 === 1),
      dependeDe: n % 6 === 0 && n > 0 ? [`${LETRAS[(n - 1) % LETRAS.length]}${Math.floor((n - 1) / LETRAS.length) + 1}`] : [],
      entregaId: estado === 'pronta-para-entrega' && Math.floor(n / 5) % 9 === 2 ? ENTREGA_DO_PREVIEW : null,
      // E8: Aprovador de negócio pode excluir a Pronta; uma a cada 3 simula quem só lê (sem botão).
      ...(estado === 'pronta-para-entrega' ? { permissoes: { podeLiberar: false, podeExcluir: n % 3 !== 0 } } : {}),
    } satisfies FatiaDoPainel;
  });
}

/** Cenários da E7b (menu Aguardando liberação): Aprovador de negócio com 3 aguardando, uma sem permissão, e os estados depois da ação. */
function linhaE7b(codigo: string, titulo: string, repositorios: string[], liberacao: LiberacaoDaLinha, podeAgir: boolean): FatiaDoPainel {
  const aplicacao = APLICACOES[0];
  return {
    aplicacaoId: aplicacao.id, aplicacao: aplicacao.nome, sigla: aplicacao.sigla, codigo, titulo,
    estado: liberacao.estado === 'aguardando' ? 'aguardando-liberacao' : liberacao.estado === 'excluida' ? 'excluida' : 'liberada',
    progresso: null, emCorrecao: false, formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true,
    repositorios, specDisponivel: true, liberacao,
    permissoes: { podeLiberar: podeAgir, podeExcluir: podeAgir },
  };
}
const ENTREGA_E7B = '019c0000-0000-7000-8000-000000000001';
const lib = (parcial: Partial<LiberacaoDaLinha>): LiberacaoDaLinha => ({ estado: 'aguardando', idadeDias: 3, liberadaDepois: false, entregaId: ENTREGA_E7B, ...parcial });

function montarFatiasE7b(): FatiaDoPainel[] {
  return [
    linhaE7b('Q1', 'Exportação em CSV', ['api'], lib({ idadeDias: 3 }), true),
    linhaE7b('Q2', 'Filtro <b>avançado</b> de extrato', ['api', 'frontend'], lib({ idadeDias: 12 }), true),
    linhaE7b('Q3', 'Tema escuro', ['frontend'], lib({ idadeDias: 41, vencida: true, prazoDias: 30 }), true),
    linhaE7b('Q4', 'Relatório mensal (sem permissão)', ['api'], lib({ idadeDias: 5 }), false),
    linhaE7b('Q5', 'Atalhos de teclado', ['frontend'], lib({ estado: 'liberando', liberadaDepois: true, decididaPor: 'Rita Alves', pipelineUrl: 'https://gitlab.com/grupo/atalhos-web/-/pipelines/501' }), false),
    linhaE7b('Q6', 'Resumo na tela inicial', ['api'], lib({ estado: 'liberada', liberadaDepois: true, decididaPor: 'Rita Alves' }), false),
    linhaE7b('Q7', 'Busca por CPF', ['api'], lib({ estado: 'falha-ao-liberar', liberadaDepois: true, decididaPor: 'Rita Alves' }), false),
    linhaE7b('Q8', 'Importação legada', ['api'], lib({ estado: 'excluida', excluidaPor: 'Rita Alves', motivoExclusao: 'Escopo cancelado: <i>não vai mais</i> a produção.' }), false),
  ];
}

/** E8: Fatias já excluídas enquanto Pronta, em "Todas" (busca por R1, R2 ou R3): sem flag com issue, sem flag sem issue, com flag. */
function linhaE8(codigo: string, titulo: string, flag: boolean, issueDeLimpeza: IssueDeLimpeza | null): FatiaDoPainel {
  const aplicacao = APLICACOES[0];
  return {
    aplicacaoId: aplicacao.id, aplicacao: aplicacao.nome, sigla: aplicacao.sigla, codigo, titulo, estado: 'excluida',
    progresso: null, emCorrecao: false, formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true,
    repositorios: ['api'], specDisponivel: true, flag, dependeDe: [], entregaId: null,
    permissoes: { podeLiberar: false, podeExcluir: false },
    exclusao: { excluidaPor: 'Rita Alves', motivo: 'Escopo <b>cancelado</b> pela área.', idadeDias: 4, semFlag: !flag, issueDeLimpeza, podePedirLimpeza: issueDeLimpeza === null },
  };
}
const ISSUE_DO_PREVIEW: IssueDeLimpeza = { numero: 312, link: '/workspace/-/issues/312' };
function montarFatiasE8(): FatiaDoPainel[] {
  return [
    linhaE8('R1', 'Módulo legado de boleto', false, ISSUE_DO_PREVIEW),
    linhaE8('R2', 'Exportação antiga', false, null),
    linhaE8('R3', 'Tema experimental', true, ISSUE_DO_PREVIEW),
  ];
}

/** Tela de Reviews: as MRs abertas com o CI e a pipeline do review pedido. */
function comRevisao(f: FatiaDoPainel): FatiaDoPainel {
  const base = `https://gitlab.exemplo.local/${f.sigla.toLowerCase()}`;
  const ci = f.acoes?.podeAprovar.motivo === 'ci-nao-verde' ? 'failed' : 'success';
  return {
    ...f,
    mrs: f.repositorios.map((repositorio, i) => ({ repositorio, iid: 7 + i, link: `${base}/${repositorio}/-/merge_requests/${7 + i}`, ci })),
    ...(f.review?.estado === 'pedido' ? { pipelineDoReview: `${base}/frontend/-/pipelines/501` } : {}),
  };
}

/** E8b: Fatias excluídas com limpeza pendente (vencida com issue, dentro do prazo, vencida sem issue). Só entram na leitura grande que a aba Limpeza pendente faz. */
function linhaE8b(codigo: string, titulo: string, idadeDias: number, vencida: boolean, issueDeLimpeza: IssueDeLimpeza | null): FatiaDoPainel {
  const base = linhaE8(codigo, titulo, true, issueDeLimpeza);
  return { ...base, exclusao: { ...base.exclusao!, idadeDias, vencida, prazoDias: 30, limpezaPendente: true, podePedirLimpeza: issueDeLimpeza === null } };
}
function montarFatiasE8b(): FatiaDoPainel[] {
  return [
    linhaE8b('S1', 'Painel antigo de cobrança', 45, true, ISSUE_DO_PREVIEW),
    linhaE8b('S2', 'Relatório descontinuado', 5, false, ISSUE_DO_PREVIEW),
    linhaE8b('S3', 'Tela de testes A/B', 33, true, null),
  ];
}
const TAMANHO_DA_LEITURA_DE_LIMPEZA = 100;

const NOVAS_ABAS = ['aguardando', 'liberadas'];
const ABA_DA_LINHA = (f: FatiaDoPainel): string => (f.liberacao?.estado === 'aguardando' ? 'aguardando' : f.liberacao?.estado === 'excluida' ? 'excluida' : 'liberadas');

/** Situações da P2 nas Fatias Em revisão, ciclando a cada 8 linhas. */
const SITUACOES = ['ci-verde', 'ci-vermelho', 'review-pedido', 'review-aberto', 'aprovando', 'reprovando', 'api-e-front', 'falhou', 'reexecutada', 'em-correcao', 'reabrindo'] as const;
type Situacao = (typeof SITUACOES)[number];
const COMENTARIO_COM_MARCACAO = '<b>Falta</b> teste do erro & "aspas"';

const chave = (aplicacaoId: string, codigo: string) => `${aplicacaoId}/${codigo}`;

function hash(texto: string): number {
  return [...texto].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
}

function acaoDeExemplo(f: FatiaDoPainel, tipo: string, estado: string, repositorio: string | null, extra: Partial<AcaoDaFatia> = {}): AcaoDaFatia {
  const sufixo = String(Math.abs(hash(`${f.aplicacaoId}${f.codigo}${tipo}${repositorio}${extra.pedidaEm ?? ''}`))).padStart(12, '0').slice(0, 12);
  return {
    id: `019b0000-0000-7000-8000-${sufixo}`,
    tipo,
    estado,
    repositorio,
    mrIid: 7,
    pedidaPor: 'dev',
    pedidaEm: new Date(Date.now() - 10 * 60_000).toISOString(),
    atualizadaEm: new Date(Date.now() - 5 * 60_000).toISOString(),
    codigoErro: null,
    comentario: null,
    podeReexecutar: { pode: false, motivo: 'nao-falhou' },
    ...extra,
  };
}

function acoesIniciais(f: FatiaDoPainel, situacao: Situacao): AcaoDaFatia[] {
  switch (situacao) {
    case 'review-pedido':
      return [acaoDeExemplo(f, 'abrir-review', 'pedida', null)];
    case 'review-aberto':
      return [acaoDeExemplo(f, 'abrir-review', 'confirmada', null)];
    case 'aprovando':
      return f.repositorios.map((r) => acaoDeExemplo(f, 'aprovar', 'pedida', r));
    case 'reprovando':
      return f.repositorios.map((r) => acaoDeExemplo(f, 'reprovar', 'pedida', r, { comentario: COMENTARIO_COM_MARCACAO }));
    case 'falhou':
      return f.repositorios.map((r) => acaoDeExemplo(f, 'aprovar', 'falhou', r, { codigoErro: 'gitlab.merge-recusado', podeReexecutar: { pode: true, motivo: null } }));
    case 'reexecutada':
      // A falha original (já não é a última) e a Ação nova da reexecução, em andamento.
      return f.repositorios.flatMap((r) => [
        acaoDeExemplo(f, 'aprovar', 'falhou', r, { codigoErro: 'gitlab.merge-recusado', podeReexecutar: { pode: false, motivo: 'nao-e-a-ultima' } }),
        acaoDeExemplo(f, 'aprovar', 'pedida', r, { pedidaEm: new Date(Date.now() - 60_000).toISOString() }),
      ]);
    case 'reabrindo':
      // Fatia em correção cuja reabertura já foi pedida: a Ação `reabrir` está em andamento.
      return f.repositorios.map((r) => acaoDeExemplo(f, 'reabrir', 'pedida', r));
    default:
      return [];
  }
}

/** Permissões como a API as devolveria a um MOR; muda quando o preview "aceita" uma decisão. */
function recalcularAcoes(f: FatiaDoPainel, ciVerde: boolean): void {
  const decisao = (f.decisao ?? 'nenhuma') as DecisaoDaFatia;
  const emAndamento = { pode: false, motivo: 'decisao-em-andamento' };
  const comReview = f.review?.estado === 'pedido' || f.review?.estado === 'aberto';
  f.acoes = {
    podeAbrirReview: comReview ? { pode: false, motivo: 'review-ja-pedido' } : decisao !== 'nenhuma' ? emAndamento : { pode: true, motivo: null },
    podeAprovar: decisao !== 'nenhuma' ? emAndamento : ciVerde ? { pode: true, motivo: null } : { pode: false, motivo: 'ci-nao-verde' },
    podeReprovar: decisao !== 'nenhuma' ? emAndamento : { pode: true, motivo: null },
    podeReabrir: decisao !== 'nenhuma' ? emAndamento : f.emCorrecao ? { pode: true, motivo: null } : { pode: false, motivo: 'sem-mr-fechada' },
  };
}

/** Só as Fatias Em revisão levam os campos de decisão (as outras vêm sem eles, como na API). */
function aplicarSituacoes(fatias: FatiaDoPainel[], ci: Map<string, boolean>, pedidas: Map<string, AcaoDaFatia[]>): void {
  let k = 0;
  for (const f of fatias) {
    if (f.estado !== 'em-revisao') continue;
    const situacao: Situacao = SITUACOES[k++ % SITUACOES.length];
    if (situacao === 'api-e-front') f.repositorios = ['api', 'frontend'];
    if (situacao === 'review-aberto') f.repositorios = ['frontend'];
    if (situacao === 'em-correcao' || situacao === 'reabrindo') f.emCorrecao = true;
    f.review = {
      estado: situacao === 'review-pedido' ? 'pedido' : situacao === 'review-aberto' ? 'aberto' : 'nenhum',
      link: situacao === 'review-aberto' ? `https://review.exemplo.local/${f.codigo.toLowerCase()}` : null,
    };
    f.decisao =
      situacao === 'aprovando' || situacao === 'reexecutada' ? 'aprovando' : situacao === 'reprovando' ? 'reprovando' : situacao === 'reabrindo' ? 'reabrindo' : situacao === 'falhou' ? 'falhou' : 'nenhuma';
    ci.set(chave(f.aplicacaoId, f.codigo), situacao !== 'ci-vermelho' && situacao !== 'em-correcao' && situacao !== 'reabrindo');
    pedidas.set(chave(f.aplicacaoId, f.codigo), acoesIniciais(f, situacao));
    recalcularAcoes(f, situacao !== 'ci-vermelho' && situacao !== 'em-correcao' && situacao !== 'reabrindo');
  }
}

const COMPARADORES: Record<NonNullable<FiltroFatias['sort']>, (a: FatiaDoPainel, b: FatiaDoPainel) => number> = {
  aplicacao: (a, b) => a.aplicacao.localeCompare(b.aplicacao),
  codigo: (a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }),
  titulo: (a, b) => a.titulo.localeCompare(b.titulo),
  estado: (a, b) => ESTADOS.indexOf(a.estado as EstadoDaFatia) - ESTADOS.indexOf(b.estado as EstadoDaFatia),
  risco: (a, b) => (ORDEM_DE_RISCO[a.risco ?? ''] ?? 0) - (ORDEM_DE_RISCO[b.risco ?? ''] ?? 0),
  projeto: (a, b) => a.repositorios.join().localeCompare(b.repositorios.join()),
};

/** E8 em memória: a Pronta vira Excluída (sai de Prontas, aparece em Todas). Motivo com "sem issue" simula o GitLab fora do ar. */
function excluirPronta(f: FatiaDoPainel, motivo: string): Promise<FatiaExcluida> {
  if (f.entregaId) return Promise.reject(new Error('Fatia do preview está numa Entrega.'));
  if (!f.permissoes?.podeExcluir) return Promise.reject(new Error('Sem permissão no preview.'));
  const semFlag = f.flag === false;
  const issueDeLimpeza = motivo.toLowerCase().includes('sem issue') ? null : (() => { const numero = 400 + (hash(f.codigo) % 100); return { numero, link: `/workspace/-/issues/${numero}` }; })();
  f.estado = 'excluida';
  f.exclusao = { excluidaPor: 'Você', motivo, idadeDias: 0, semFlag, issueDeLimpeza, podePedirLimpeza: issueDeLimpeza === null };
  return Promise.resolve({ codigoFatia: f.codigo, estado: 'excluida', semFlag, issueDeLimpeza });
}

@Injectable({ providedIn: 'root' })
export class FatiasApiService {
  private readonly fatias = montarFatias();
  private readonly fatiasE7b = montarFatiasE7b();
  private readonly fatiasE8 = montarFatiasE8();
  private readonly fatiasE8b = montarFatiasE8b();
  private readonly ciVerde = new Map<string, boolean>();
  private readonly pedidas = new Map<string, AcaoDaFatia[]>();
  private geradoEm = new Date(Date.now() - 3 * 60_000).toISOString();

  constructor() {
    aplicarSituacoes(this.fatias, this.ciVerde, this.pedidas);
  }

  listar(filtro: FiltroFatias, pedido: PedidoDePagina): Promise<PainelLista> {
    const termo = filtro.fatia?.toLowerCase();
    const base = NOVAS_ABAS.includes(filtro.aba)
      ? this.fatiasE7b.filter((f) => ABA_DA_LINHA(f) === filtro.aba)
      : filtro.aba === 'em-revisao'
        ? this.fatias.filter((f) => f.estado === 'em-revisao').map(comRevisao)
      : filtro.aba === 'todas'
        ? [...this.fatias, ...(filtro.fatia ? [...this.fatiasE7b, ...this.fatiasE8] : []), ...(pedido.tamanho === TAMANHO_DA_LEITURA_DE_LIMPEZA ? this.fatiasE8b : [])]
        : filtro.aba === 'em-entrega'
          ? this.fatias.filter((f) => !!f.entregaId)
          : this.fatias.filter((f) => (filtro.aba === 'prontas') === (f.estado === 'pronta-para-entrega'));
    let filtradas = base
      .filter((f) => !filtro.aplicacoes?.length || filtro.aplicacoes.includes(f.aplicacaoId))
      .filter((f) => !filtro.projeto || f.repositorios.includes(filtro.projeto))
      .filter((f) => !termo || `${f.codigo} ${f.titulo}`.toLowerCase().includes(termo));

    if (filtro.sort) {
      const comparar = COMPARADORES[filtro.sort];
      const sinal = filtro.order === 'desc' ? -1 : 1;
      filtradas = [...filtradas].sort((a, b) => sinal * comparar(a, b));
    }

    const inicio = (pedido.pagina - 1) * pedido.tamanho;
    const aplicacoes: AplicacaoDoPainel[] = APLICACOES.map((a, i) => ({
      ...a,
      geradoEm: this.geradoEm,
      desatualizado: i === 1,
    }));
    return Promise.resolve({
      itens: filtradas.slice(inicio, inicio + pedido.tamanho).map((f) => ({ ...f })),
      pagina: pedido.pagina,
      tamanhoPagina: pedido.tamanho,
      total: filtradas.length,
      contagem: {
        andamento: this.fatias.filter((f) => !f.entregaId && f.estado !== 'pronta-para-entrega').length,
        prontas: this.fatias.filter((f) => f.estado === 'pronta-para-entrega').length,
        emEntrega: this.fatias.filter((f) => !!f.entregaId).length,
        aguardando: this.fatiasE7b.filter((f) => ABA_DA_LINHA(f) === 'aguardando').length,
        liberadas: this.fatiasE7b.filter((f) => ABA_DA_LINHA(f) === 'liberadas').length,
        todas: this.fatias.length,
      },
      totalPaginas: Math.ceil(filtradas.length / pedido.tamanho),
      avisos: [
        {
          aplicacaoId: APLICACOES[1].id,
          aplicacao: APLICACOES[1].nome,
          codigo: 'gitlab.indisponivel',
          mensagem: 'O GitLab não respondeu; mostrando o último estado guardado.',
        },
      ],
      aplicacoes,
      geradoEm: this.geradoEm,
      desatualizado: true,
    });
  }

  atualizar(aplicacaoId: string): Promise<void> {
    void aplicacaoId;
    this.geradoEm = new Date().toISOString();
    return Promise.resolve();
  }

  gaveta(aplicacaoId: string, codigo: string): Promise<Gaveta> {
    const f = this.fatias.find((x) => x.aplicacaoId === aplicacaoId && x.codigo === codigo);
    if (!f) return Promise.reject(new Error('Fatia do preview não encontrada.'));
    const base = `https://gitlab.exemplo.local/${f.sigla.toLowerCase()}`;
    return Promise.resolve({
      aplicacaoId,
      codigo,
      titulo: f.titulo,
      estado: f.estado,
      progresso: f.progresso,
      emCorrecao: f.emCorrecao,
      formatoAnterior: f.formatoAnterior,
      spec: {
        disponivel: f.specDisponivel,
        caminho: f.specDisponivel ? `specs/feature/${codigo.toLowerCase()}.md` : null,
        link: f.specDisponivel ? `${base}/workspace/-/blob/main/specs/${codigo}.md` : null,
        risco: f.risco,
        formatoAnterior: f.formatoAnterior,
      },
      mae: f.estado === 'planejada' ? null : { numero: 100, titulo: `${codigo} — ${f.titulo}`, estado: 'opened', link: `${base}/workspace/-/issues/100` },
      filhas: f.estado === 'planejada' ? [] : [{ numero: 101, titulo: 'Task 1', estado: 'closed', link: `${base}/workspace/-/issues/101` }],
      repositorios: f.repositorios.map((repositorio) => ({
        repositorio,
        branch: `feature/${codigo.toLowerCase()}-slug`,
        linkBranch: `${base}/${repositorio}/-/tree/feature/${codigo.toLowerCase()}-slug`,
        mrs: [
          {
            iid: 7,
            titulo: `${codigo}: ${f.titulo}`,
            estado: 'opened',
            branch: `feature/${codigo.toLowerCase()}-slug`,
            statusPipeline: 'success',
            link: `${base}/${repositorio}/-/merge_requests/7`,
            linkBranch: null,
          },
        ],
      })),
      acoes: f.acoes,
      review: f.review,
      decisao: f.decisao,
      acoesPedidas: f.estado === 'em-revisao' ? [...(this.pedidas.get(chave(aplicacaoId, codigo)) ?? [])] : undefined,
      tasks: [
        {
          codigo: `${codigo}.1`,
          numero: 1,
          issue: 101,
          linkIssue: `${base}/workspace/-/issues/101`,
          feita: true,
          emAndamento: false,
          reviewPass: true,
          sha: 'a1b2c3d',
          executor: 'backend',
          repositorio: f.repositorios[0],
          linkCommit: `${base}/${f.repositorios[0]}/-/commit/a1b2c3d`,
        },
        { codigo: `${codigo}.2`, numero: 2, issue: 102, linkIssue: null, feita: false, emAndamento: true, reviewPass: false, sha: null, executor: null, repositorio: null, linkCommit: null },
      ],
    });
  }

  /** Decisões em memória: mudam a linha como o backend a mudaria depois do 202 (sem GitLab e sem executor). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real
  prorrogarPreview(_aplicacaoId: string, _codigo: string, _dias: number): Promise<void> {
    return Promise.resolve();
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real
  apagarPreview(_aplicacaoId: string, _codigo: string): Promise<void> {
    return Promise.resolve();
  }

  abrirReview(aplicacaoId: string, codigo: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'abrir-review', null);
  }

  aprovar(aplicacaoId: string, codigo: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'aprovar', null);
  }

  reprovar(aplicacaoId: string, codigo: string, comentario: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'reprovar', comentario);
  }

  /** Reabrir em memória (P2c): uma Ação por MR fechada e a decisão em `reabrindo`, como a API depois do 202. */
  reabrir(aplicacaoId: string, codigo: string): Promise<AcoesPedidas> {
    return this.decidir(aplicacaoId, codigo, 'reabrir', null);
  }

  private decidir(aplicacaoId: string, codigo: string, tipo: 'abrir-review' | 'aprovar' | 'reprovar' | 'reabrir', comentario: string | null): Promise<AcoesPedidas> {
    const f = this.fatias.find((x) => x.aplicacaoId === aplicacaoId && x.codigo === codigo);
    if (!f?.acoes) return Promise.reject(new Error('Fatia do preview sem ações.'));
    const agora = new Date().toISOString();
    // API primeiro (ADR-0025): uma Ação por MR aberta, na ordem api, frontend.
    const repositorios = tipo === 'abrir-review' ? [null] : [...f.repositorios].sort((a) => (a === 'api' ? -1 : 1));
    const novas = repositorios.map((r) => acaoDeExemplo(f, tipo, 'pedida', r, { comentario, pedidaEm: agora, atualizadaEm: agora }));
    if (tipo === 'abrir-review') f.review = { estado: 'pedido', link: null };
    else f.decisao = tipo === 'aprovar' ? 'aprovando' : tipo === 'reabrir' ? 'reabrindo' : 'reprovando';
    recalcularAcoes(f, this.ciVerde.get(chave(aplicacaoId, codigo)) ?? true);
    this.pedidas.set(chave(aplicacaoId, codigo), [...(this.pedidas.get(chave(aplicacaoId, codigo)) ?? []), ...novas]);
    const acoes: AcaoPedida[] = novas.map((a) => ({ id: a.id, tipo: a.tipo, estado: a.estado, repositorio: a.repositorio ?? 'workspace', mrIid: a.mrIid }));
    return Promise.resolve({ acoes });
  }

  /** Reexecutar em memória: cria a Ação nova (tentativa + 1), tira a permissão da falhada e põe a decisão em andamento. */
  reexecutar(aplicacaoId: string, codigo: string, acaoId: string): Promise<AcoesPedidas> {
    const f = this.fatias.find((x) => x.aplicacaoId === aplicacaoId && x.codigo === codigo);
    const k = chave(aplicacaoId, codigo);
    const lista = this.pedidas.get(k) ?? [];
    const falhada = lista.find((a) => a.id === acaoId);
    if (!f || !falhada || falhada.estado !== 'falhou' || !falhada.podeReexecutar.pode) {
      return Promise.reject(new Error('Ação do preview não reexecutável.'));
    }
    const agora = new Date().toISOString();
    const nova = acaoDeExemplo(f, falhada.tipo, 'pedida', falhada.repositorio, { pedidaEm: agora, atualizadaEm: agora });
    falhada.podeReexecutar = { pode: false, motivo: 'nao-e-a-ultima' };
    if (falhada.tipo === 'abrir-review') f.review = { estado: 'pedido', link: null };
    else f.decisao = falhada.tipo === 'aprovar' ? 'aprovando' : falhada.tipo === 'reabrir' ? 'reabrindo' : 'reprovando';
    recalcularAcoes(f, this.ciVerde.get(k) ?? true);
    this.pedidas.set(k, [...lista, nova]);
    return Promise.resolve({ acoes: [{ id: nova.id, tipo: nova.tipo, estado: nova.estado, repositorio: nova.repositorio ?? 'workspace', mrIid: nova.mrIid }] });
  }

  /** Liberar depois em memória: a linha sai de Aguardando e vira Liberando (como a API depois do 202). */
  liberarDepois(aplicacaoId: string, codigo: string, motivoAutoaprovacao?: string | null): Promise<FatiaLiberadaDepois> {
    void motivoAutoaprovacao;
    const f = this.fatiasE7b.find((x) => x.aplicacaoId === aplicacaoId && x.codigo === codigo && x.liberacao?.estado === 'aguardando' && x.permissoes?.podeLiberar);
    if (!f?.liberacao) return Promise.reject(new Error('Fatia do preview não pode ser liberada.'));
    f.estado = 'liberada';
    f.liberacao = { ...f.liberacao, estado: 'liberando', liberadaDepois: true, decididaPor: 'Você' };
    f.permissoes = { podeLiberar: false, podeExcluir: false };
    return Promise.resolve({ codigoFatia: codigo, estado: 'liberando' });
  }

  excluir(aplicacaoId: string, codigo: string, motivo: string): Promise<FatiaExcluida> {
    const pronta = this.fatias.find((x) => x.aplicacaoId === aplicacaoId && x.codigo === codigo && x.estado === 'pronta-para-entrega');
    if (pronta) return excluirPronta(pronta, motivo);
    const f = this.fatiasE7b.find((x) => x.aplicacaoId === aplicacaoId && x.codigo === codigo && x.liberacao?.estado === 'aguardando' && x.permissoes?.podeExcluir);
    if (!f?.liberacao) return Promise.reject(new Error('Fatia do preview não pode ser excluída.'));
    f.estado = 'excluida';
    f.liberacao = { ...f.liberacao, estado: 'excluida', excluidaPor: 'Você', motivoExclusao: motivo };
    f.permissoes = { podeLiberar: false, podeExcluir: false };
    return Promise.resolve({ codigoFatia: codigo, estado: 'excluida' });
  }

  /** Reenvio da issue de limpeza (E8): idempotente; devolve a mesma issue se já existe. */
  pedirLimpeza(aplicacaoId: string, codigo: string): Promise<FatiaExcluida> {
    const f = [...this.fatias, ...this.fatiasE8].find((x) => x.aplicacaoId === aplicacaoId && x.codigo === codigo && x.exclusao);
    if (!f?.exclusao) return Promise.reject(new Error('Fatia do preview não foi excluída.'));
    f.exclusao = { ...f.exclusao, issueDeLimpeza: f.exclusao.issueDeLimpeza ?? ISSUE_DO_PREVIEW, podePedirLimpeza: false };
    return Promise.resolve({ codigoFatia: codigo, estado: 'excluida', semFlag: f.exclusao.semFlag, issueDeLimpeza: f.exclusao.issueDeLimpeza });
  }

  hotfixes(aplicacaoId: string): Promise<Hotfixes> {
    const base = 'https://gitlab.exemplo.local/workspace/-';
    return Promise.resolve({
      aplicacaoId,
      itens: [
        { issue: 201, motivo: 'Cálculo de juros errado em produção', estado: 'aguardando-a-correcao', linkIssue: `${base}/issues/201`, mr: null },
        {
          issue: 202,
          motivo: 'Tela em branco no login',
          estado: 'mr-aberta',
          linkIssue: `${base}/issues/202`,
          mr: { repositorio: 'frontend', iid: 12, titulo: 'hotfix: login', estado: 'opened', branch: 'hotfix/login', link: `${base}/merge_requests/12` },
        },
        {
          issue: 203,
          motivo: 'Timeout na listagem',
          estado: 'pronto-para-entrega',
          linkIssue: `${base}/issues/203`,
          mr: { repositorio: 'api', iid: 13, titulo: 'hotfix: timeout', estado: 'merged', branch: 'hotfix/timeout', link: `${base}/merge_requests/13` },
        },
      ],
      aviso: null,
    });
  }
}
