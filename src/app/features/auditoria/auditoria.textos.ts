import type { ObjetoDoRegistro } from './auditoria.tipos';

/**
 * Texto em pt-BR do que a API grava na trilha (`esteira-api`, chamadas de `IAuditoria.Registrar`): tipos de entidade,
 * verbos, nomes de campo e valores de enum. O que não está aqui aparece legível, nunca escondido.
 */
const ENTIDADES: Record<string, string> = {
  Aplicacao: 'Aplicação', Projeto: 'Projeto', AmbienteProjeto: 'Ambiente do Projeto', Destino: 'Destino', Documentacao: 'Documentação', ScanDast: 'Scan DAST', PoliticaSeveridade: 'Política de severidade',
  PapelAplicacao: 'Papel na Aplicação', AcaoBot: 'Tarefa do bot', Entrega: 'Entrega', EtapaFluxo: 'Etapa', Fluxo: 'Fluxo', PedidoDeHotfix: 'Pedido de hotfix',
  Fatia: 'Fatia', FatiaExcluida: 'Fatia excluída', LiberacaoDaFatia: 'Liberação da Fatia', DivergenciaDeFlag: 'Divergência de flag',
  NotaDeEntrega: 'Nota de entrega', Excecao: 'Exceção',
};
export const nomeDaEntidade = (entidade: string): string => ENTIDADES[entidade] ?? separar(entidade);

const separar = (texto: string): string => {
  const t = texto.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const GUID = /\b([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const SHA = /\b([0-9a-f]{8})[0-9a-f]{32}\b/gi;
/** SHA de 40 e GUID viram os 8 primeiros; o resto do texto não muda. */
export const encurtar = (texto: string): string => texto.replace(GUID, '$1').replace(SHA, '$1');

const AMBIENTES: Record<string, string> = { qa: 'QA', hml: 'HML', prd: 'PRD', producao: 'produção', review: 'review' };

/** Como o objeto é citado na frase. `codigo` nulo = o registro não tem um código que ajude a ler. */
export function codigoDoObjeto(objeto: ObjetoDoRegistro): string | null {
  const { codigo, entidade } = objeto;
  if (!codigo || codigo === entidade || codigo === 'atalho' || codigo === 'Rollback.ContractIgnorado') return null;
  if (codigo === 'reverter' || codigo === 'absorver') return null;
  if (entidade === 'EtapaFluxo' || entidade === 'Fluxo') return AMBIENTES[codigo] ?? encurtar(codigo);
  return encurtar(codigo).replace(/,/g, ', ');
}

/** Linha de apoio e da gaveta: tipo do objeto e o nome, quando há. */
export const descricaoDoObjeto = (objeto: ObjetoDoRegistro): string =>
  objeto.nome ? `${nomeDaEntidade(objeto.entidade)} · ${objeto.nome}` : nomeDaEntidade(objeto.entidade);

const FLUXO: [RegExp, string][] = [
  [/^saiu da fila ao Substituir$/, 'tirou o Fluxo da fila, ao substituir, em'],
  [/^saiu da fila$/, 'tirou o Fluxo da fila de'],
  [/^entrou na fila$/, 'colocou o Fluxo na fila de'],
  [/^promoveu$/, 'promoveu o Fluxo para'],
  [/^pulou \(desligado no cadastro\)$/, 'pulou (desligado no cadastro) o ambiente'],
  [/^disparou o Fluxo \(Atalho\)$/, 'disparou o Fluxo pelo Atalho em'],
  [/^cancelou a pipeline do qa \(Atalho\)$/, 'cancelou a pipeline (Atalho) em'],
  [/^cancelou a pipeline \(Cancelamento\)$/, 'cancelou a pipeline (Cancelamento) em'],
  [/^foi Superado ao Substituir pelo Fluxo (.+)$/, 'marcou como superado, ao substituir pelo Fluxo $1, o Fluxo em'],
  [/^foi Superado pelo Fluxo (.+)$/, 'marcou como superado, pelo Fluxo $1, o Fluxo em'],
  [/^reexecutou \((.+)\), (.+)$/, 'reexecutou o Fluxo ($1, $2) em'],
  [/^reprovou sem bloquear, em$/, 'reprovou, sem bloquear, o resultado em'],
  [/^Substituiu o ocupante do hml$/, 'substituiu o ocupante de'],
];

/** A ação como se lê depois do nome de quem agiu e antes do código do objeto. */
export function fraseDaAcao(verbo: string, objeto: ObjetoDoRegistro): string {
  const fatia = codigoDoObjeto(objeto) !== null && !objeto.codigo.startsWith('#');
  if (objeto.entidade === 'AcaoBot') {
    if (verbo === 'criou a Ação do bot') return fatia ? 'pediu uma tarefa ao bot na Fatia' : 'pediu uma tarefa ao bot';
    if (verbo === 'alterou a Ação do bot') return fatia ? 'atualizou a tarefa do bot da Fatia' : 'atualizou uma tarefa do bot';
  }
  if (verbo === 'criou o Papel na Aplicação') return 'deu um papel na Aplicação';
  if (verbo === 'removeu o Papel na Aplicação') return 'tirou um papel na Aplicação';
  if (verbo === 'alterou EtapaFluxo') return 'reavaliou a Etapa';
  const padrao = /^(criou|alterou|removeu) (\w+)$/.exec(verbo);
  if (padrao && ENTIDADES[padrao[2]]) return `${padrao[1]}: ${ENTIDADES[padrao[2]]}`;
  for (const [de, para] of FLUXO) if (de.test(verbo)) return encurtar(verbo.replace(de, para));
  return encurtar(verbo.charAt(0).toLowerCase() + verbo.slice(1));
}

const CAMPOS: Record<string, string> = {
  acao: 'Ação', alta: 'Altas (máx. sem Exceção)', ambiente: 'Ambiente', ambientes: 'Ambiente', aplicacaoId: 'Aplicação (número interno)', ativa: 'Ativa',
  ativo: 'Ativo', autoaprovacao: 'Autoaprovação', baixa: 'Baixas (máx. sem Exceção)', caminho: 'Caminho no GitLab', chaveIdempotencia: 'Chave do pedido',
  codigoErro: 'Código do erro', codigoFalha: 'Código da falha', codigoFatia: 'Fatia', configuracao: 'Configuração', confirmada: 'Produção confirmada',
  contagem: 'Achados', contractIgnorado: 'Contract ignorado', critica: 'Críticas (máx. sem Exceção)', decisao: 'Decisão do gate', dependeDe: 'Depende de',
  destino: 'Destino do código', entregaDeOrigem: 'Entrega de origem', entregaOrigem: 'Entrega de origem', escopo: 'Alcance', esperado: 'Flag esperado',
  estado: 'Estado', etapa: 'Etapa', executor: 'Quem corrige', fatia: 'Fatia', fatias: 'Fatia', fluxoId: 'Fluxo', fluxos: 'Fluxos', grupoGitLabCaminho: 'Grupo do GitLab',
  grupoGitLabId: 'Grupo do GitLab (ID)', habilitado: 'Habilitado', id: 'Identificador', issue: 'Issue', issueDeLimpeza: 'Issue de limpeza', media: 'Médias (máx. sem Exceção)',
  modo: 'Modo', motivo: 'Motivo', mrIid: 'MR', nome: 'Nome', nova: 'Nova Entrega', ordem: 'Ordem', ordenadaPor: 'Ordenada por', origem: 'Origem', papel: 'Papel',
  politicas: 'Política', prazoLimpezaDias: 'Prazo de limpeza (dias)', projeto: 'Projeto', projetoGitLabId: 'Projeto no GitLab (ID)', projetoId: 'Projeto',
  scan: 'Scan no QA',
  real: 'Flag no ambiente', reexecucaoDe: 'Reexecução de', resolvida: 'Resolvida', resultado: 'Resultado', rotuloTentativa: 'Tentativa do rótulo',
  semFatias: 'Sem Fatias', semFlag: 'Sem flag', shaAlvo: 'SHA alvo', sigla: 'Sigla', situacao: 'Situação', stack: 'Stack', tentativa: 'Tentativa',
  tetoCustoAgentesUsd: 'Teto de custo dos agentes (USD)', tipo: 'Tipo', tipoDaMudanca: 'Tipo da mudança', usuario: 'Pessoa (identificador)', validaAte: 'Válida até',
  versao: 'Versão', workspaceGitLabCaminho: 'Workspace do GitLab', workspaceGitLabId: 'Workspace do GitLab (ID)',
};
/** Dentro de `contagem` é o número de achados, não o limite da política. */
const ACHADOS: Record<string, string> = { critica: 'Críticos', alta: 'Altos', media: 'Médios', baixa: 'Baixos' };
const IDENTIFICADOR = /^[A-Za-z_]\w*(\[\d+\])*(\.\w+(\[\d+\])*)*$/;

/** `politicas[0].critica` → "Política 1 · Críticas (máx. sem Exceção)". Texto que já é legível volta igual. */
export function rotuloDoCampo(campo: string): string {
  if (!IDENTIFICADOR.test(campo)) return campo;
  const partes = campo.split('.');
  return partes
    .map((parte, i) => {
      const nome = parte.replace(/\[\d+\]/g, '');
      const indices = [...parte.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]) + 1).join(' ');
      const anterior = partes[i - 1];
      // As chaves de `configuracao` são nomes de variáveis do Destino: ficam como foram escritas.
      const rotulo = anterior === 'configuracao' ? nome : ((anterior === 'contagem' ? ACHADOS[nome] : undefined) ?? CAMPOS[nome] ?? separar(nome));
      return indices ? `${rotulo} ${indices}` : rotulo;
    })
    .join(' · ');
}

/** O resumo da lista traz só nomes de campo ("a, b, c e mais 2"): cada nome é traduzido. */
export function resumoLegivel(resumo: string): string {
  const resto = /^(.*) e mais (\d+)$/.exec(resumo);
  const nomes = (resto ? resto[1] : resumo).split(', ').map(rotuloDoCampo).join(', ');
  return encurtar(resto ? `${nomes} e mais ${resto[2]}` : nomes);
}

const ESTADOS: Record<string, string> = {
  pedida: 'Pedida', executando: 'Executando', confirmada: 'Confirmada', falhou: 'Falhou', cancelada: 'Cancelada', 'nao-iniciado': 'Não iniciada',
  'aguardando-aprovacao': 'Aguardando aprovação', concluido: 'Concluída', pulada: 'Pulada', bloqueada: 'Bloqueada', reprovada: 'Reprovada',
  pendente: 'Aguardando aprovação', ativa: 'Ativa', revogada: 'Revogada',
};
const AMBIENTE = { qa: 'QA', hml: 'HML', prd: 'PRD', producao: 'Produção' };
const VALORES: Record<string, Record<string, string>> = {
  estado: ESTADOS,
  situacao: { aberta: 'Aberta', encerrada: 'Encerrada', cancelada: 'Cancelada' },
  tipo: {
    'abrir-review': 'Abrir review', aprovar: 'Aprovar', reprovar: 'Reprovar', reabrir: 'Reabrir', 'disparar-fluxo': 'Disparar o Fluxo', promover: 'Promover',
    reexecutar: 'Reexecutar', 'cancelar-pipeline': 'Cancelar a pipeline', 'comentar-atalho': 'Comentar o Atalho', rotular: 'Rotular a versão', liberar: 'Liberar',
    'aplicar-flags': 'Aplicar os flags', 'ler-flags': 'Ler os flags', reverter: 'Reverter', hotfix: 'Hotfix', 'falso-positivo': 'Falso positivo', 'risco-aceito': 'Risco aceito',
  },
  ambiente: AMBIENTE, ambientes: AMBIENTE, etapa: AMBIENTE,
  papel: { analista: 'Analista', membro: 'Membro', 'aprovador-tecnico': 'Aprovador técnico', 'aprovador-negocio': 'Aprovador de negócio', publicador: 'Publicador' },
  decisao: { liberado: 'Liberado', avisou: 'Avisou', bloqueado: 'Bloqueado' },
  modo: { avisa: 'Avisa', bloqueia: 'Bloqueia' },
  origem: { gerada: 'Gerada', editada: 'Editada', pedido: 'Pedido', lote: 'Em lote' },
  scan: { completo: 'Completo', superficial: 'Superficial', desligado: 'Desligado' },
  stack: { dotnet: '.NET', angular: 'Angular', outro: 'Outra' },
  destino: { reverter: 'Reverter', absorver: 'Absorver' },
  escopo: { unico: 'Só este Fluxo', 'entrega-inteira': 'A Entrega inteira', desvincular: 'Desvinculando o outro Fluxo' },
  resultado: { aplicado: 'Aplicado', falhou: 'Falhou' },
  codigoFalha: {
    'gate.bloqueado': 'Gate bloqueou', 'gate.analise-com-erro': 'Análise com erro', 'gate.sem-analises': 'Sem análises', 'resultado.bloqueado': 'Resultado bloqueado',
  },
  acao: {
    cancelou: 'Cancelou', desvinculou: 'Desvinculou', 'comentar-atalho': 'Comentar o Atalho', substituiu: 'Substituiu', reverteu: 'Reverteu',
    'rollback-concluido': 'Rollback concluído', 'rollback-falhou': 'Rollback falhou', 'reexecutou-rollback': 'Reexecutou o rollback',
    'encerrou-rollback': 'Encerrou o rollback', 'ignorou-contract': 'Ignorou o contract',
  },
};

/** Valor de um campo: enum em pt-BR, sim/não, data brasileira e identificador curto. Texto livre volta como veio. */
export function valorLegivel(campo: string, valor: string): string {
  const nome = campo.replace(/\[\d+\]/g, '').split('.').pop() ?? campo;
  if (campo.startsWith('configuracao.')) return valor;
  if (valor === 'true') return 'Sim';
  if (valor === 'false') return 'Não';
  const traduzido = VALORES[nome]?.[valor];
  if (traduzido) return traduzido;
  const data = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (data) return `${data[3]}/${data[2]}/${data[1]}`;
  return encurtar(valor);
}
