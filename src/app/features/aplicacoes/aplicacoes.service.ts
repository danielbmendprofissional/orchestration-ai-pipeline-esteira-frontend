import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { codigoDoErro, errosDaResposta } from '../../core/http/erro-api';
import type { Pagina } from '../../core/http/paginacao';
import { AplicacoesApiService } from './aplicacoes-api.service';
import type {
  AlterarPoliticaRequest,
  AplicacaoDetalhe,
  AplicacaoLista,
  ColunaOrdenavel,
  Destino,
  Documentacao,
  FiltroApi,
  PapelResumo,
  PermissoesAplicacao,
  PessoaLista,
  ProjetoGitLabItem,
  ProjetoResumo,
} from './aplicacoes.tipos';

export const TAMANHO_DA_PAGINA = 5;

export type Situacao = 'ativas' | 'inativas' | 'todas';
export type CampoDoForm = 'nome' | 'sigla' | 'grupoGitLab';

/** Valores crus do formulário da gaveta; o serviço apara e normaliza antes de mandar. */
export interface FormNovaAplicacao {
  nome: string;
  sigla: string;
  grupoGitLab: string;
}
export interface FormEdicaoAplicacao {
  nome: string;
  sigla: string;
  ativa: boolean;
}

/** Erro de negócio que cabe num campo vem com `campo` e `mensagem`; outro erro já virou toast no interceptor. */
export type ResultadoComando = { ok: true } | { ok: false; campo?: CampoDoForm | 'workspace' | 'tetoCusto' | 'prazoLimpeza'; mensagem?: string };

/** Códigos estáveis da API (ADR-0003) que a gaveta mostra junto do campo (A1, critérios 2 a 4). */
const ERROS_DE_CAMPO: Record<string, { campo: CampoDoForm; mensagem: string }> = {
  'aplicacao.sigla-duplicada': { campo: 'sigla', mensagem: 'Já existe uma aplicação com essa sigla.' },
  'aplicacao.grupo-ja-vinculado': { campo: 'grupoGitLab', mensagem: 'Esse grupo do GitLab já pertence a outra aplicação.' },
  'gitlab.grupo-nao-encontrado': {
    campo: 'grupoGitLab',
    mensagem: 'Grupo não encontrado, ou o bot da Esteira não tem acesso a ele.',
  },
  'gitlab.bot-nao-configurado': {
    campo: 'grupoGitLab',
    mensagem: 'O bot da Esteira ainda não está configurado para esse grupo.',
  },
  // A1b: tamanho máximo recusado pela API (a regra mora lá; o front só limita a digitação com `maxlength`)
  'aplicacao.nome-grande': { campo: 'nome', mensagem: 'O nome passou do tamanho máximo.' },
  'aplicacao.sigla-grande': { campo: 'sigla', mensagem: 'A sigla passou do tamanho máximo.' },
  'aplicacao.grupo-grande': { campo: 'grupoGitLab', mensagem: 'O caminho do grupo passou do tamanho máximo.' },
};

/** A1b: recusas de Destino cujo texto é o da API (a regra de tamanho mora lá); o texto abaixo só vale sem mensagem. */
const ERROS_COM_MENSAGEM_DA_API = new Set([
  'destino.configuracao-com-segredo', 'destino.configuracao-grande', 'destino.nome-grande',
  'documentacao.endereco-invalido', 'documentacao.duplicada', 'documentacao.sem-padrao', 'documentacao.padrao-so-api',
]);

/** Erros de negócio que não cabem num campo: a mensagem aparece junto da área que disparou a ação. */
const ERROS_GERAIS: Record<string, string> = {
  'projeto.stack-invalida': 'Stack inválida. Use .NET, Angular ou outro.',
  'projeto.dependencia-invalida':
    'Essa dependência não é válida: o projeto precisa ser da mesma aplicação, diferente dele mesmo e sem fechar ciclo.',
  'webhook.nao-reexecutavel': 'O registro do webhook só pode ser reexecutado quando falhou. Atualize a página para ver o estado atual.',
  'politica.limite-negativo': 'O limite não pode ser negativo. Deixe em branco para não ter limite.',
  'politica.abaixo-do-minimo':
    'Isso fica abaixo do mínimo: em qa, hml e produção o modo é sempre bloqueia, e só o admin aumenta o limite de Crítica e Alta.',
  'papel.pessoa-desconhecida': 'Essa pessoa nunca entrou na Esteira: ela precisa fazer login uma vez antes de receber um papel.',
  'papel.duplicado': 'Essa pessoa já tem esse papel.',
  'papel.usuario-grande': 'O identificador da pessoa passou do tamanho máximo.',
  'destino.configuracao-com-segredo':
    'A configuração do destino não pode ter segredo, nem na chave nem no valor. Cadastre o segredo como variável do GitLab.',
  'destino.configuracao-grande': 'A configuração do destino passou do tamanho máximo.',
  'destino.nome-grande': 'O nome do destino passou do tamanho máximo.',
};

/** Recusas do workspace (P1, critério 1): sempre junto do campo, em pt-BR. */
const ERROS_DO_WORKSPACE: Record<string, string> = {
  'aplicacao.workspace-fora-do-grupo': 'Esse projeto não pertence ao grupo do GitLab da aplicação.',
  'aplicacao.workspace-e-projeto': 'Esse projeto já está cadastrado como projeto da aplicação e não pode ser o workspace.',
  'aplicacao.workspace-nao-encontrado': 'Projeto não encontrado no GitLab. Atualize a lista e escolha de novo.',
};
/** Recusas do teto de custo dos agentes (X3, critérios 2 e 11): sempre junto do campo, em pt-BR. */
const ERROS_DO_TETO_CUSTO: Record<string, string> = {
  'aplicacao.teto-invalido': 'O teto precisa ficar entre 0,10 e 50,00 dólares, com no máximo duas casas decimais.',
  'aplicacao.conflito-de-gravacao': 'Outra pessoa alterou essa aplicação ao mesmo tempo. Recarregue a página e tente de novo.',
};
/** Recusas do prazo da limpeza (E8b, critério 14): junto do campo, em pt-BR. */
const ERROS_DO_PRAZO_LIMPEZA: Record<string, string> = {
  'aplicacao.prazo-limpeza-invalido': 'Informe um prazo de limpeza de 7 a 365 dias.',
  'aplicacao.conflito': 'Outra pessoa alterou essa aplicação ao mesmo tempo. Recarregue a página e tente de novo.',
};
const ERRO_GITLAB_DO_WORKSPACE = 'Não foi possível falar com o GitLab agora. Tente de novo em instantes.';

function resultadoDoErro(erro: unknown): ResultadoComando {
  const codigo = codigoDoErro(erro);
  const conhecido = codigo ? ERROS_DE_CAMPO[codigo] : undefined;
  if (conhecido) return { ok: false, ...conhecido };
  if (codigo && ERROS_COM_MENSAGEM_DA_API.has(codigo)) {
    const daApi = errosDaResposta(erro)[0]?.message;
    if (daApi) return { ok: false, mensagem: daApi };
  }
  const geral = codigo ? ERROS_GERAIS[codigo] : undefined;
  return geral ? { ok: false, mensagem: geral } : { ok: false };
}

/** Resultado da consulta de grupo (A1b) como a gaveta o mostra; o motivo do erro vem da API. */
export type ResultadoGrupo =
  | { estado: 'encontrado' | 'ja-vinculado'; nome: string; caminho: string }
  | { estado: 'erro'; mensagem: string }
  | { estado: 'indisponivel' };

export interface FormDocumentacao {
  ambiente: string;
  origem: 'padrao' | 'outro';
  endereco: string | null;
}

export interface FormDestino {
  nome: string;
  configuracao: Record<string, string>;
  /** Ausente: mantém a ordem atual (ou a próxima, no destino novo). */
  ordem?: number;
}

/** Domínio de Aplicações (ADR-0005): orquestra a API e guarda o estado em signals. As permissões vêm da API. */
@Injectable({ providedIn: 'root' })
export class AplicacoesService {
  private readonly api = inject(AplicacoesApiService);
  private readonly injector = inject(Injector);

  // lista
  private readonly situacao = signal<Situacao>('ativas');
  private readonly textoDeBusca = signal('');
  private readonly ordem = signal<{ sort: ColunaOrdenavel; order: 'asc' | 'desc' } | null>(null);
  private readonly paginaAtual = signal(1);
  private readonly tamanho$ = signal(TAMANHO_DA_PAGINA);
  readonly tamanho = this.tamanho$.asReadonly();
  private readonly lida = signal<Pagina<AplicacaoLista> | null>(null);
  private readonly emCarga = signal(false);
  private readonly falhou = signal(false);
  private readonly criar$ = signal(false);
  private readonly indisponivel$ = signal(false);

  readonly pagina = this.lida.asReadonly();
  readonly carregando = this.emCarga.asReadonly();
  readonly falhouAoCarregar = this.falhou.asReadonly();
  readonly situacaoAtual = this.situacao.asReadonly();
  readonly busca = this.textoDeBusca.asReadonly();
  readonly ordenacao = this.ordem.asReadonly();
  readonly podeCriar = this.criar$.asReadonly();
  /** A API respondeu 404 à lista: a área não existe neste ambiente. Não é erro de quem usa, nem lista vazia. */
  readonly indisponivel = this.indisponivel$.asReadonly();
  /** Busca ou situação diferente de Ativas: o vazio, aí, é "nada com esses filtros". */
  readonly comFiltro = computed(() => this.textoDeBusca() !== '' || this.situacao() !== 'ativas');

  // acesso à área (A1b): lido de /permissoes uma vez; falha conta como sem acesso e a próxima chamada tenta de novo
  private readonly podeVer$ = signal(false);
  private leituraDePodeVer: Promise<boolean> | null = null;
  readonly podeVer = this.podeVer$.asReadonly();

  // detalhe
  private readonly detalhe$ = signal<AplicacaoDetalhe | null>(null);
  private readonly permissoes$ = signal<PermissoesAplicacao | null>(null);
  private readonly inexistente = signal(false);
  private readonly carregandoDetalhe$ = signal(false);

  readonly detalhe = this.detalhe$.asReadonly();
  readonly permissoes = this.permissoes$.asReadonly();
  /** X3: só o que a API devolveu em `/permissoes`; nenhuma regra de papel aqui. */
  readonly podeEditarTetoCusto = computed(() => this.permissoes$()?.podeEditarTetoCusto === true);
  readonly naoEncontrada = this.inexistente.asReadonly();
  readonly carregandoDetalhe = this.carregandoDetalhe$.asReadonly();

  // projetos, ambientes e destinos
  private readonly grupo$ = signal<ProjetoGitLabItem[]>([]);
  private readonly erroProjetos$ = signal<string | null>(null);
  private readonly erroPolitica$ = signal<string | null>(null);
  private readonly erroPapeis$ = signal<string | null>(null);
  readonly projetosDoGrupo = this.grupo$.asReadonly();
  /** Último erro de negócio de uma ação direta (dependência, ambiente): some na próxima ação que der certo. */
  readonly erroDeProjetos = this.erroProjetos$.asReadonly();
  readonly erroDePolitica = this.erroPolitica$.asReadonly();
  readonly erroDePapeis = this.erroPapeis$.asReadonly();
  private readonly erroWorkspace$ = signal<string | null>(null);
  readonly erroDoWorkspace = this.erroWorkspace$.asReadonly();

  /** A1b: só repassa o `podeVer` da API; nenhuma regra de papel aqui. */
  podeVerAplicacoes(): Promise<boolean> {
    this.leituraDePodeVer ??= this.api
      .permissoesGlobais()
      .then((globais) => {
        this.podeVer$.set(globais.podeVer === true);
        return this.podeVer$();
      })
      .catch(() => {
        this.leituraDePodeVer = null;
        return false;
      });
    return this.leituraDePodeVer;
  }

  /**
   * A1b: consulta o grupo ao sair do campo. `null` = não consultou (flag desligado ou campo vazio).
   * Erro com código de negócio mostra a mensagem do campo; sem código (GitLab fora, rede) vira aviso que não bloqueia.
   */
  async consultarGrupo(caminho: string): Promise<ResultadoGrupo | null> {
    const alvo = caminho.trim();
    if (!alvo || !this.injector.get(FeatureFlagsService).isEnabled('A1b')) return null;
    try {
      const grupo = await this.api.consultarGrupo(alvo);
      return { estado: grupo.jaVinculado ? 'ja-vinculado' : 'encontrado', nome: grupo.nome, caminho: grupo.caminho };
    } catch (erro) {
      const codigo = codigoDoErro(erro);
      if (!codigo || codigo === 'gitlab.indisponivel') return { estado: 'indisponivel' };
      const mensagem = ERROS_DE_CAMPO[codigo]?.mensagem ?? errosDaResposta(erro)[0]?.message;
      return mensagem ? { estado: 'erro', mensagem } : { estado: 'indisponivel' };
    }
  }

  async carregarLista(pagina = 1): Promise<void> {
    this.paginaAtual.set(pagina);
    this.emCarga.set(true);
    this.falhou.set(false);
    this.indisponivel$.set(false);
    // As permissões não dependem da lista: se ela falhar, a pessoa ainda vê o que pode fazer.
    const permissoes = this.api
      .permissoesGlobais()
      .then((globais) => this.criar$.set(globais.podeCriar))
      .catch(() => undefined);
    try {
      this.lida.set(await this.api.listar(this.filtroDaApi(), { pagina, tamanho: this.tamanho$() }));
    } catch (erro) {
      if (erro instanceof HttpErrorResponse && erro.status === 404) this.indisponivel$.set(true);
      else this.falhou.set(true);
    } finally {
      await permissoes;
      this.emCarga.set(false);
    }
  }

  private readonly contagens$ = signal<Partial<Record<Situacao, number>>>({});
  /** Quantas Aplicações há em cada filtro, para o número ao lado do botão. */
  readonly contagens = this.contagens$.asReadonly();

  async carregarContagens(): Promise<void> {
    try {
      const um = { pagina: 1, tamanho: 1 };
      const [ativas, inativas] = await Promise.all([this.api.listar({ ativa: true }, um), this.api.listar({ ativa: false }, um)]);
      this.contagens$.set({ ativas: ativas.total, inativas: inativas.total, todas: ativas.total + inativas.total });
    } catch {
      // sem contagem, os botões ficam só com o nome
    }
  }

  mudarTamanho(tamanho: number): Promise<void> {
    this.tamanho$.set(tamanho);
    return this.carregarLista(1);
  }

  irParaPagina(pagina: number): Promise<void> {
    return this.carregarLista(pagina);
  }

  filtrarPorSituacao(situacao: Situacao): Promise<void> {
    this.situacao.set(situacao);
    return this.carregarLista(1);
  }

  buscar(texto: string): Promise<void> {
    this.textoDeBusca.set(texto.trim());
    return this.carregarLista(1);
  }

  ordenarPor(coluna: ColunaOrdenavel): Promise<void> {
    const atual = this.ordem();
    this.ordem.set({ sort: coluna, order: atual?.sort === coluna && atual.order === 'asc' ? 'desc' : 'asc' });
    return this.carregarLista(1);
  }

  async criar(form: FormNovaAplicacao): Promise<ResultadoComando> {
    try {
      await this.api.criar({
        nome: form.nome.trim(),
        sigla: form.sigla.trim().toUpperCase(),
        grupoGitLab: form.grupoGitLab.trim(),
      });
    } catch (erro) {
      return resultadoDoErro(erro);
    }
    await this.carregarLista(1);
    return { ok: true };
  }

  async carregarDetalhe(id: string): Promise<void> {
    this.carregandoDetalhe$.set(true);
    this.inexistente.set(false);
    this.detalhe$.set(null);
    this.permissoes$.set(null);
    this.erroProjetos$.set(null);
    this.erroPolitica$.set(null);
    this.erroPapeis$.set(null);
    this.erroWorkspace$.set(null);
    try {
      const [detalhe, permissoes] = await Promise.all([this.api.obter(id), this.api.permissoes(id)]);
      this.detalhe$.set(detalhe);
      this.permissoes$.set(permissoes);
    } catch {
      // Sem papel na Aplicação a API responde 404 (nunca 403): a tela trata como não encontrada.
      this.inexistente.set(true);
    } finally {
      this.carregandoDetalhe$.set(false);
    }
  }

  async alterar(id: string, form: FormEdicaoAplicacao): Promise<ResultadoComando> {
    try {
      const atualizada = await this.api.alterar(id, {
        nome: form.nome.trim(),
        sigla: form.sigla.trim().toUpperCase(),
        ativa: form.ativa,
      });
      this.detalhe$.update((d) =>
        d ? { ...d, nome: atualizada.nome, sigla: atualizada.sigla, ativa: atualizada.ativa } : d,
      );
      return { ok: true };
    } catch (erro) {
      return resultadoDoErro(erro);
    }
  }

  async alterarPolitica(aplicacaoId: string, ambiente: string, pedido: AlterarPoliticaRequest): Promise<ResultadoComando> {
    try {
      const salva = await this.api.alterarPolitica(aplicacaoId, ambiente, pedido);
      this.detalhe$.update((d) => (d ? { ...d, politicas: (d.politicas ?? []).map((p) => (p.ambiente === ambiente ? salva : p)) } : d));
      this.erroPolitica$.set(null);
      return { ok: true };
    } catch (erro) {
      const resultado = resultadoDoErro(erro);
      this.erroPolitica$.set(resultado.ok ? null : (resultado.mensagem ?? null));
      return resultado;
    }
  }

  buscarPessoas(texto: string): Promise<PessoaLista[]> {
    return this.api.buscarPessoas(texto.trim());
  }

  async vincularPapel(aplicacaoId: string, usuario: string, papel: string): Promise<ResultadoComando> {
    try {
      const vinculo = await this.api.vincularPapel(aplicacaoId, { usuario, papel });
      this.detalhe$.update((d) => (d ? { ...d, papeis: [...(d.papeis ?? []), vinculo] } : d));
      this.erroPapeis$.set(null);
      return { ok: true };
    } catch (erro) {
      const resultado = resultadoDoErro(erro);
      this.erroPapeis$.set(resultado.ok ? null : (resultado.mensagem ?? null));
      return resultado;
    }
  }

  async desvincularPapel(aplicacaoId: string, papelId: string): Promise<void> {
    try {
      await this.api.desvincularPapel(aplicacaoId, papelId);
      this.detalhe$.update((d) => (d ? { ...d, papeis: (d.papeis ?? []).filter((p: PapelResumo) => p.id !== papelId) } : d));
      this.erroPapeis$.set(null);
    } catch {
      // o erro já virou toast no interceptor
    }
  }

  /** `null` limpa. Depois do 204 o detalhe guarda id e caminho do projeto escolhido. */
  async definirWorkspace(aplicacaoId: string, projeto: ProjetoGitLabItem | null): Promise<ResultadoComando> {
    try {
      await this.api.definirWorkspace(aplicacaoId, projeto?.projetoGitLabId ?? null);
    } catch (erro) {
      const codigo = codigoDoErro(erro);
      const mensagem = codigo ? (ERROS_DO_WORKSPACE[codigo] ?? (codigo.startsWith('gitlab.') ? ERRO_GITLAB_DO_WORKSPACE : undefined)) : undefined;
      this.erroWorkspace$.set(mensagem ?? null);
      return mensagem ? { ok: false, campo: 'workspace', mensagem } : { ok: false };
    }
    this.erroWorkspace$.set(null);
    this.detalhe$.update((d) => {
      if (!d) return d;
      const resto = { ...d };
      delete resto.workspace;
      return projeto ? { ...resto, workspace: { projetoGitLabId: projeto.projetoGitLabId, caminho: projeto.caminho } } : resto;
    });
    return { ok: true };
  }

  /** E8b: `null` restaura 30. Depois do 200 o detalhe guarda o prazo devolvido pela API. */
  async definirPrazoLimpeza(aplicacaoId: string, prazoDias: number | null): Promise<ResultadoComando> {
    try {
      const r = await this.api.definirPrazoLimpeza(aplicacaoId, prazoDias);
      this.detalhe$.update((d) => (d ? { ...d, prazoDias: r.prazoDias } : d));
      return { ok: true };
    } catch (erro) {
      const codigo = codigoDoErro(erro);
      const mensagem = codigo ? ERROS_DO_PRAZO_LIMPEZA[codigo] : undefined;
      return mensagem ? { ok: false, campo: 'prazoLimpeza', mensagem } : { ok: false };
    }
  }

  /** `null` volta ao padrão da Esteira. Depois do 200 o detalhe guarda o teto devolvido pela API. */
  async definirTetoCusto(aplicacaoId: string, tetoCustoUsd: number | null): Promise<ResultadoComando> {
    try {
      const teto = await this.api.definirTetoCusto(aplicacaoId, tetoCustoUsd);
      this.detalhe$.update((d) => (d ? { ...d, tetoCusto: teto } : d));
      return { ok: true };
    } catch (erro) {
      const codigo = codigoDoErro(erro);
      const mensagem = codigo ? ERROS_DO_TETO_CUSTO[codigo] : undefined;
      return mensagem ? { ok: false, campo: 'tetoCusto', mensagem } : { ok: false };
    }
  }

  async carregarProjetosDoGrupo(aplicacaoId: string): Promise<void> {
    try {
      this.grupo$.set(await this.api.projetosDoGrupo(aplicacaoId));
    } catch {
      this.grupo$.set([]);
    }
  }

  /** Cadastra um a um; o que já entrou fica no detalhe mesmo que um posterior falhe. */
  async cadastrarProjetos(aplicacaoId: string, itens: { projetoGitLabId: number; stack: string }[]): Promise<ResultadoComando> {
    for (const item of itens) {
      try {
        this.incluirProjeto(await this.api.cadastrarProjeto(aplicacaoId, { projetoGitLabId: item.projetoGitLabId, stack: item.stack.trim() }));
      } catch (erro) {
        return resultadoDoErro(erro);
      }
    }
    return { ok: true };
  }

  async alterarProjeto(projetoId: string, stack: string, ativo: boolean): Promise<ResultadoComando> {
    return this.comandoDeProjeto(() => this.api.alterarProjeto(projetoId, stack, ativo));
  }

  async substituirDependencias(projetoId: string, dependeDe: string[]): Promise<ResultadoComando> {
    return this.comandoDeProjeto(() => this.api.substituirDependencias(projetoId, dependeDe));
  }

  /** T1: o webhook do Projeto volta a `pendente`; o resto do Projeto fica como está. */
  async reexecutarWebhook(projetoId: string): Promise<ResultadoComando> {
    const projeto = this.detalhe$()?.projetos?.find((p) => p.id === projetoId);
    if (!projeto) return { ok: false };
    return this.comandoDeProjeto(async () => ({ ...projeto, webhook: await this.api.reexecutarWebhook(projetoId) }));
  }

  async alterarAmbiente(projetoId: string, ambiente: string, habilitado: boolean): Promise<ResultadoComando> {
    return this.comandoDeProjeto(() => this.api.alterarAmbiente(projetoId, ambiente, habilitado));
  }

  /** `destinoId` ausente cria; presente altera. A ordem de um novo destino é a seguinte à maior do ambiente. */
  async salvarDestino(projetoId: string, ambiente: string, destinoId: string | null, form: FormDestino): Promise<ResultadoComando> {
    const existentes = this.destinosDe(projetoId, ambiente);
    const ordem = form.ordem ?? (destinoId ? (existentes.find((d) => d.id === destinoId)?.ordem ?? 1) : Math.max(0, ...existentes.map((d) => Number(d.ordem ?? 0))) + 1);
    const pedido = { nome: form.nome.trim(), configuracao: form.configuracao, ordem: Number(ordem) };
    try {
      const salvo = destinoId
        ? await this.api.alterarDestino(projetoId, ambiente, destinoId, pedido)
        : await this.api.criarDestino(projetoId, ambiente, pedido);
      this.trocarDestinos(projetoId, ambiente, (lista) => (destinoId ? lista.map((d) => (d.id === destinoId ? salvo : d)) : [...lista, salvo]));
      return { ok: true };
    } catch (erro) {
      return resultadoDoErro(erro);
    }
  }

  async removerDestino(projetoId: string, ambiente: string, destinoId: string): Promise<void> {
    try {
      await this.api.removerDestino(projetoId, ambiente, destinoId);
      this.trocarDestinos(projetoId, ambiente, (lista) => lista.filter((d) => d.id !== destinoId));
    } catch {
      // o erro já virou toast no interceptor
    }
  }

  alterarScan(projetoId: string, scan: string): Promise<ResultadoComando> {
    return this.comandoDeProjeto(() => this.api.alterarScan(projetoId, scan));
  }

  /** `documentacaoId` ausente cria; presente altera (o ambiente não muda). */
  async salvarDocumentacao(projetoId: string, documentacaoId: string | null, form: FormDocumentacao): Promise<ResultadoComando> {
    try {
      const salva = documentacaoId
        ? await this.api.alterarDocumentacao(projetoId, documentacaoId, form)
        : await this.api.criarDocumentacao(projetoId, form);
      this.trocarDocumentacoes(projetoId, (lista) => (documentacaoId ? lista.map((d) => (d.id === documentacaoId ? salva : d)) : [...lista, salva]));
      return { ok: true };
    } catch (erro) {
      return resultadoDoErro(erro);
    }
  }

  async removerDocumentacao(projetoId: string, documentacaoId: string): Promise<void> {
    try {
      await this.api.removerDocumentacao(projetoId, documentacaoId);
      this.trocarDocumentacoes(projetoId, (lista) => lista.filter((d) => d.id !== documentacaoId));
    } catch {
      // o erro já virou toast no interceptor
    }
  }

  private trocarDocumentacoes(projetoId: string, f: (lista: Documentacao[]) => Documentacao[]): void {
    const projeto = this.detalhe$()?.projetos?.find((p) => p.id === projetoId);
    if (projeto) this.trocarProjeto({ ...projeto, documentacoes: f(projeto.documentacoes ?? []) });
  }

  private async comandoDeProjeto(chamar: () => Promise<ProjetoResumo>): Promise<ResultadoComando> {
    try {
      this.trocarProjeto(await chamar());
      this.erroProjetos$.set(null);
      return { ok: true };
    } catch (erro) {
      const resultado = resultadoDoErro(erro);
      this.erroProjetos$.set(resultado.ok ? null : (resultado.mensagem ?? null));
      return resultado;
    }
  }

  private incluirProjeto(projeto: ProjetoResumo): void {
    this.detalhe$.update((d) => (d ? { ...d, projetos: [...(d.projetos ?? []), projeto] } : d));
  }

  private trocarProjeto(projeto: ProjetoResumo): void {
    this.detalhe$.update((d) => (d ? { ...d, projetos: (d.projetos ?? []).map((p) => (p.id === projeto.id ? projeto : p)) } : d));
  }

  private destinosDe(projetoId: string, ambiente: string): Destino[] {
    const projeto = this.detalhe$()?.projetos?.find((p) => p.id === projetoId);
    return projeto?.ambientes?.find((a) => a.ambiente === ambiente)?.destinos ?? [];
  }

  private trocarDestinos(projetoId: string, ambiente: string, f: (lista: Destino[]) => Destino[]): void {
    const projeto = this.detalhe$()?.projetos?.find((p) => p.id === projetoId);
    if (!projeto) return;
    this.trocarProjeto({
      ...projeto,
      ambientes: (projeto.ambientes ?? []).map((a) => (a.ambiente === ambiente ? { ...a, destinos: f(a.destinos ?? []) } : a)),
    });
  }

  private filtroDaApi(): FiltroApi {
    const situacao = this.situacao();
    return {
      busca: this.textoDeBusca() || undefined,
      ativa: situacao === 'todas' ? undefined : situacao === 'ativas',
      sort: this.ordem()?.sort,
      order: this.ordem()?.order,
    };
  }
}
