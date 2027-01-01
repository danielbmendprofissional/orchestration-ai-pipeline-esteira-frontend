import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { codigoDoErro } from '../../core/http/erro-api';
import type { Pagina } from '../../core/http/paginacao';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import { proximaOrdem, type Ordem } from '../../shared/ui/ordenar/ordenar';
import { ExcecoesApiService } from './excecoes-api.service';
import { GRUPO_PADRAO, acoesDaExcecao, grupoValido } from './excecoes.apresentacao';
import { pedidoDeRenovacao, type OrdemEmLote, type ResultadoDoItem } from './excecoes.lote';
import type { AplicacaoDaLista, Excecao, ExcecaoDetalhe, FiltroDeExcecoes, GrupoDeExcecao, PedidoDeExcecao, PermissoesDaAplicacao } from './excecoes.tipos';

export const TAMANHO_DA_PAGINA = 5;

/** Parâmetros de URL da tela (query string): `aba`, `app`, `q`. */
export type ParamsDaUrl = Record<string, string | undefined>;

/** Mudança de filtro que a pessoa faz. Chave ausente = não mexe; vazio/`undefined` = limpa. */
export interface MudancaDeFiltro {
  grupo?: GrupoDeExcecao;
  aplicacaoId?: string;
  busca?: string;
}

export type ContagemDasAbas = Record<GrupoDeExcecao, number>;
const SEM_CONTAGEM: ContagemDasAbas = { pendentes: 0, ativas: 0, vencendo: 0, vencidas: 0, encerradas: 0, todas: 0 };

const limpo = (v: string | undefined) => v?.trim() || undefined;

/**
 * Domínio das Exceções (ADR-0005): filtros (espelhados na URL), página, contadores das abas, a gaveta de detalhe com as
 * ações por papel e estado, e o pedido. Texto de Achado e de motivo vem de pessoa ou terceiro: a tela o mostra por interpolação.
 */
@Injectable({ providedIn: 'root' })
export class ExcecoesService {
  private readonly api = inject(ExcecoesApiService);
  private readonly aplicacoesApi = inject(AplicacoesApiService);
  private readonly sessao = inject(AuthService);

  private readonly filtro$ = signal<FiltroDeExcecoes>({ grupo: GRUPO_PADRAO });
  private readonly pagina$ = signal(1);
  private readonly tamanho$ = signal(TAMANHO_DA_PAGINA);
  private readonly lida = signal<Pagina<Excecao> | null>(null);
  private readonly ordem$ = signal<Ordem | null>(null);
  readonly ordem = this.ordem$.asReadonly();
  private readonly contagens$ = signal<ContagemDasAbas>(SEM_CONTAGEM);
  private readonly aplicacoes$ = signal<AplicacaoDaLista[]>([]);
  private readonly emCarga = signal(false);
  private readonly falhou = signal(false);
  private consulta = 0;
  private opcoesCarregadas = false;

  readonly filtro = this.filtro$.asReadonly();
  readonly pagina = this.pagina$.asReadonly();
  readonly tamanho = this.tamanho$.asReadonly();
  readonly carregando = this.emCarga.asReadonly();
  /** A última consulta falhou; é diferente de vazio. */
  readonly falhouAoCarregar = this.falhou.asReadonly();
  readonly aplicacoes = this.aplicacoes$.asReadonly();
  readonly contagens = this.contagens$.asReadonly();
  readonly itens = computed(() => this.lida()?.itens ?? []);
  readonly total = computed(() => this.lida()?.total ?? 0);
  readonly totalPaginas = computed(() => this.lida()?.totalPaginas ?? 0);

  /** Consulta feita, sem falha e sem Exceção: estado vazio (não é erro). */
  readonly vazio = computed(() => this.lida() !== null && !this.emCarga() && !this.falhou() && this.itens().length === 0);

  /** Aplicação ou busca na consulta: o vazio, aí, é "nada com esses filtros". */
  readonly comFiltro = computed(() => !!(this.filtro$().aplicacaoId || this.filtro$().busca));

  /** Os filtros na forma da URL (`aba`, `app`, `q`); o que é padrão não aparece. */
  readonly query = computed<Record<string, string>>(() => {
    const f = this.filtro$();
    const q: Record<string, string> = {};
    if (f.grupo !== GRUPO_PADRAO) q['aba'] = f.grupo;
    if (f.aplicacaoId) q['app'] = f.aplicacaoId;
    if (f.busca) q['q'] = f.busca;
    return q;
  });

  /** Aplica os parâmetros da URL (entrada da tela, link, "voltar") e carrega, na página 1. */
  aplicarUrl(params: ParamsDaUrl): Promise<void> {
    const filtro: FiltroDeExcecoes = { grupo: grupoValido(params['aba']) };
    const aplicacaoId = limpo(params['app']);
    const busca = limpo(params['q']);
    if (aplicacaoId) filtro.aplicacaoId = aplicacaoId;
    if (busca) filtro.busca = busca;
    this.filtro$.set(filtro);
    this.pagina$.set(1);
    return this.carregar();
  }

  filtrar(mudanca: MudancaDeFiltro): Promise<void> {
    const atual: FiltroDeExcecoes = { ...this.filtro$() };
    if ('grupo' in mudanca && mudanca.grupo) atual.grupo = grupoValido(mudanca.grupo);
    for (const chave of ['aplicacaoId', 'busca'] as const) {
      if (!(chave in mudanca)) continue;
      const valor = limpo(mudanca[chave]);
      if (valor) atual[chave] = valor;
      else delete atual[chave];
    }
    this.filtro$.set(atual);
    this.pagina$.set(1);
    return this.carregar();
  }

  ordenarPor(coluna: string): Promise<void> {
    this.ordem$.set(proximaOrdem(this.ordem$(), coluna));
    return this.irParaPagina(1);
  }

  mudarTamanho(tamanho: number): Promise<void> {
    this.tamanho$.set(tamanho);
    return this.irParaPagina(1);
  }

  irParaPagina(pagina: number): Promise<void> {
    this.pagina$.set(Math.max(1, Math.trunc(pagina)));
    return this.carregar();
  }

  /** Lista, contadores das abas e (uma vez) as opções do seletor de Aplicação, em paralelo. */
  async carregar(): Promise<void> {
    const minha = ++this.consulta;
    this.emCarga.set(true);
    this.falhou.set(false);
    try {
      const filtro = this.filtro$();
      const [pagina, contagens] = await Promise.all([
        this.api.listar(filtro, { pagina: this.pagina$(), tamanho: this.tamanho$(), ...(this.ordem$() && { ordem: this.ordem$()! }) }),
        this.api.contagens(filtro),
        this.carregarOpcoes(),
      ]);
      if (minha !== this.consulta) return;
      this.lida.set(pagina);
      this.contagens$.set({
        pendentes: Number(contagens.pendentes), ativas: Number(contagens.ativas), vencendo: Number(contagens.vencendo),
        vencidas: Number(contagens.vencidas), encerradas: Number(contagens.encerradas), todas: Number(contagens.todas),
      });
    } catch {
      if (minha !== this.consulta) return;
      this.falhou.set(true);
    } finally {
      if (minha === this.consulta) this.emCarga.set(false);
    }
  }

  /** O seletor é conveniência: sem as opções a lista continua funcionando. */
  private async carregarOpcoes(): Promise<void> {
    if (this.opcoesCarregadas) return;
    try {
      const { itens } = await this.aplicacoesApi.listar({ ativa: true }, { pagina: 1, tamanho: 100 });
      this.aplicacoes$.set(itens);
      this.opcoesCarregadas = true;
    } catch {
      /* tenta de novo na próxima consulta */
    }
  }

  // gaveta (`/excecoes/:id`)
  private readonly detalhe$ = signal<ExcecaoDetalhe | null>(null);
  private readonly permissoes$ = signal<PermissoesDaAplicacao | null>(null);
  private readonly emCargaDetalhe = signal(false);
  private readonly naoEncontrada = signal(false);
  private readonly falhouDetalhe$ = signal(false);
  private readonly executando$ = signal(false);
  private readonly falhouAcao$ = signal(false);
  private consultaDetalhe = 0;
  private readonly permissoesPorAplicacao = new Map<string, PermissoesDaAplicacao>();

  readonly detalhe = this.detalhe$.asReadonly();
  readonly carregandoDetalhe = this.emCargaDetalhe.asReadonly();
  /** 404 `excecao.nao-encontrada`: inexistente ou fora do escopo (a API não distingue). */
  readonly detalheNaoEncontrado = this.naoEncontrada.asReadonly();
  readonly falhouDetalhe = this.falhouDetalhe$.asReadonly();
  /** Uma ação (aprovar, reprovar…) está em andamento. */
  readonly executando = this.executando$.asReadonly();
  /** A última ação falhou (o toast do interceptor diz o motivo). */
  readonly falhouAcao = this.falhouAcao$.asReadonly();

  /** Só o que o papel pode, no estado em que a Exceção está. */
  readonly acoes = computed(() => {
    const d = this.detalhe$();
    const eu = this.sessao.usuario();
    return d && eu ? acoesDaExcecao(d, this.permissoes$(), eu) : acoesDaExcecao({ ...(d ?? ({} as ExcecaoDetalhe)), estado: '' }, null, { nome: '', perfis: [] });
  });

  async abrir(id: string): Promise<void> {
    const minha = ++this.consultaDetalhe;
    this.detalhe$.set(null);
    this.permissoes$.set(null);
    this.naoEncontrada.set(false);
    this.falhouDetalhe$.set(false);
    this.falhouAcao$.set(false);
    this.emCargaDetalhe.set(true);
    try {
      const detalhe = await this.api.detalhe(id);
      const permissoes = await this.permissoesDe(detalhe.aplicacaoId);
      if (minha !== this.consultaDetalhe) return;
      this.permissoes$.set(permissoes);
      this.detalhe$.set(detalhe);
    } catch (erro) {
      if (minha !== this.consultaDetalhe) return;
      if (codigoDoErro(erro) === 'excecao.nao-encontrada') this.naoEncontrada.set(true);
      else this.falhouDetalhe$.set(true);
    } finally {
      if (minha === this.consultaDetalhe) this.emCargaDetalhe.set(false);
    }
  }

  fechar(): void {
    this.consultaDetalhe++;
    this.detalhe$.set(null);
    this.permissoes$.set(null);
    this.naoEncontrada.set(false);
    this.falhouDetalhe$.set(false);
    this.falhouAcao$.set(false);
    this.emCargaDetalhe.set(false);
  }

  /** Lidas uma vez por Aplicação; sem leitura, a gaveta mostra só o que não depende de papel. */
  private async permissoesDe(aplicacaoId: string): Promise<PermissoesDaAplicacao | null> {
    const guardada = this.permissoesPorAplicacao.get(aplicacaoId);
    if (guardada) return guardada;
    try {
      const permissoes = await this.api.permissoes(aplicacaoId);
      this.permissoesPorAplicacao.set(aplicacaoId, permissoes);
      return permissoes;
    } catch {
      return null;
    }
  }

  aprovar(motivo?: string): Promise<boolean> {
    return this.executar((id) => this.api.aprovar(id, motivo));
  }

  reprovar(motivo: string): Promise<boolean> {
    return this.executar((id) => this.api.reprovar(id, motivo));
  }

  revogar(motivo: string): Promise<boolean> {
    return this.executar((id) => this.api.revogar(id, motivo));
  }

  cancelar(motivo?: string): Promise<boolean> {
    return this.executar((id) => this.api.cancelar(id, motivo));
  }

  /** Uma ação por vez. Deu certo: mostra o novo estado e atualiza a lista e os contadores. */
  private async executar(chamada: (id: string) => Promise<ExcecaoDetalhe>): Promise<boolean> {
    const atual = this.detalhe$();
    if (!atual || this.executando$()) return false;
    this.executando$.set(true);
    this.falhouAcao$.set(false);
    try {
      const novo = await chamada(atual.id);
      this.detalhe$.set({ ...atual, ...novo, ondeAparece: novo.ondeAparece ?? atual.ondeAparece });
      await this.carregar();
      return true;
    } catch (erro) {
      this.falhouAcao$.set(true);
      // Outra pessoa decidiu antes: o que a tela mostra está velho.
      if (codigoDoErro(erro) === 'excecao.estado-invalido') {
        await Promise.all([this.recarregarDetalhe(atual.id), this.carregar()]);
      }
      return false;
    } finally {
      this.executando$.set(false);
    }
  }

  private async recarregarDetalhe(id: string): Promise<void> {
    try {
      this.detalhe$.set(await this.api.detalhe(id));
    } catch {
      /* mantém o que está na gaveta */
    }
  }

  // lista destravada: ações em várias de uma vez
  private readonly papeis$ = signal<ReadonlyMap<string, PermissoesDaAplicacao | null>>(new Map());

  /** Lê o papel da pessoa em cada Aplicação que está na lista. */
  async carregarPapeis(itens: readonly Excecao[]): Promise<void> {
    const faltam = [...new Set(itens.map((e) => e.aplicacaoId))].filter((id) => !this.papeis$().has(id));
    if (!faltam.length) return;
    const lidos = await Promise.all(faltam.map(async (id) => [id, await this.permissoesDe(id)] as const));
    this.papeis$.update((atual) => new Map([...atual, ...lidos]));
  }

  /** Por que a linha não pode ser marcada; vazio = pode. Renovar, revogar e excluir são de quem decide. */
  motivoDoBloqueio(e: Excecao): string {
    if (!this.papeis$().has(e.aplicacaoId)) return 'Conferindo o seu papel…';
    return this.papeis$().get(e.aplicacaoId)?.podeDecidirExcecao ? '' : 'Só o Aprovador técnico desta Aplicação ou o MOR';
  }

  /** Uma de cada vez: a que falhar fica marcada no resultado e as outras valem. */
  async executarEmLote(ordem: OrdemEmLote, itens: readonly Excecao[]): Promise<ResultadoDoItem[]> {
    const resultado: ResultadoDoItem[] = [];
    for (const item of itens) {
      try {
        if (ordem.acao === 'renovar') await this.api.pedir(pedidoDeRenovacao(item, ordem.motivo, ordem.validaAte!));
        else await this.api[ordem.acao](item.id, ordem.motivo);
        resultado.push({ item, ok: true });
      } catch {
        resultado.push({ item, ok: false });
      }
    }
    await this.carregar();
    return resultado;
  }

  // pedido ("Pedir exceção", daqui ou da tela da Entrega)
  private readonly pedindo$ = signal(false);
  private readonly erroDoPedido$ = signal<string | null>(null);
  readonly pedindo = this.pedindo$.asReadonly();
  /** Código do erro do último pedido (ex.: `excecao.pedido-pendente-existe`); `null` sem erro. */
  readonly erroDoPedido = this.erroDoPedido$.asReadonly();

  /** A Exceção criada, ou `null` se falhou (o código fica em `erroDoPedido`). */
  async pedir(pedido: PedidoDeExcecao): Promise<ExcecaoDetalhe | null> {
    if (this.pedindo$()) return null;
    this.pedindo$.set(true);
    this.erroDoPedido$.set(null);
    try {
      const criada = await this.api.pedir(pedido);
      if (this.lida() !== null) await this.carregar();
      return criada;
    } catch (erro) {
      this.erroDoPedido$.set(codigoDoErro(erro) ?? 'excecao.pedido-falhou');
      return null;
    } finally {
      this.pedindo$.set(false);
    }
  }
}
