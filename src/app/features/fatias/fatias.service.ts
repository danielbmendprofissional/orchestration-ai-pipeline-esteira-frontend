import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { Subscription, debounceTime, filter } from 'rxjs';
import { AppConfigService } from '../../core/config/app-config.service';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { codigoDoErro, errosDaResposta } from '../../core/http/erro-api';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../core/tempo-real/tempo-real.tipos';
import { AberturaApiService } from '../entregas/abertura-api.service';
import { EntregasApiService } from '../entregas/entregas-api.service';
import { LiberacaoApiService } from '../entregas/liberacao-api.service';
import type { ProjetoLigado } from '../../shared/ui/desligar/desligar-dialogo.component';
import { seraAutoaprovacaoDaLiberacao } from '../entregas/liberacao-secao.apresentacao';
import { fatiaTravada } from '../entregas/abertura.apresentacao';
import { FatiasApiService } from './fatias-api.service';
import { textoDoMotivo, vencidaDaLinha } from './fatias.apresentacao';
import { ABAS_DA_E7B } from './fatias.tipos';
import type {
  Aba,
  AcaoDaFatia,
  AcaoPedida,
  AcoesDaFatia,
  ColunaOrdenavel,
  DecisaoDaFatia,
  FatiaDoPainel,
  FatiaExcluida,
  FiltroFatias,
  Gaveta,
  Hotfixes,
  IssueDeLimpeza,
  PainelLista,
  ProjetoFiltro,
  ReviewDaFatia,
} from './fatias.tipos';

export const TAMANHO_PADRAO = 5;
/** Flag das ações de decisão (botões e seção de Ações); a rota a declara em `data.featureAcoes`. */
export const FLAG_DAS_ACOES = 'P2';
/** Flag da Abertura por seleção: ligada, a aba Prontas ganha caixas e o botão Abrir Entrega. */
export const FLAG_DA_ABERTURA = 'E1a';
export const COMENTARIO_MAXIMO = 2000;
/** Flag do menu Aguardando liberação (abas novas, Liberar depois, Excluir); ausente = desligada. */
export const FLAG_AGUARDANDO = 'E7b';
/** Flag da exclusão de Fatia Pronta (E8); ausente = desligada. */
export const FLAG_EXCLUIR_PRONTA = 'E8';
/** Flag da aba Limpeza pendente, do destaque Vencida e do filtro (E8b); só vale com E8 e E7b ligadas. */
export const FLAG_LIMPEZA = 'E8b';
/** A API não tem aba de limpeza: a aba lê "todas" na maior página e filtra `exclusao.limpezaPendente` aqui. */
const TAMANHO_DA_LIMPEZA = 100;
const MAXIMO_DE_PAGINAS_DA_LEITURA = 50;
export const MOTIVO_EXCLUSAO_MINIMO = 10;
export const MOTIVO_EXCLUSAO_MAXIMO = 2000;
const GENERICO_DA_LIBERACAO = 'Não foi possível concluir a ação. Tente de novo.';
/** Mensagem pt-BR por `code` da API (a tela decide pelo code, nunca pelo status). */
const MENSAGENS_DA_LIBERACAO: Record<string, string> = {
  'liberacao.fatia-nao-aguarda': 'Esta Fatia não está mais aguardando liberação. A lista foi atualizada.',
  'liberacao.fatia-invalida': 'Esta Fatia não pode ser liberada ou excluída agora.',
  'flag.dependencia-nao-liberada': 'A Fatia de que esta depende ainda não foi liberada no outro Projeto. Libere aquela primeiro.',
  'flag.em-aplicacao': 'O flag desta Fatia está sendo aplicado. Espere terminar e tente de novo.',
  'liberacao.conflito': 'Outra pessoa alterou esta Fatia ao mesmo tempo. A lista foi atualizada; confira e tente de novo.',
  'aprovacao.quem-abriu-nao-decide': 'Quem abriu a Entrega de origem não libera a própria Fatia.',
  'liberacao.motivo-invalido': 'Informe o motivo da autoaprovação.',
  'exclusao.fatia-em-entrega': 'Esta Fatia está numa Entrega aberta. Cancele a Entrega antes de excluí-la.',
  'exclusao.fatia-nao-pronta': 'Esta Fatia não está mais Pronta para Entrega. A lista foi atualizada.',
  'exclusao.conflito': 'Outra pessoa alterou esta Fatia ao mesmo tempo. A lista foi atualizada; confira e tente de novo.',
  'exclusao.flag-desconhecido': 'A spec desta Fatia não deixa saber se ela tem flag; por isso ela não pode ser excluída agora.',
  'gitlab.indisponivel': 'O GitLab está indisponível. Nada foi alterado; tente de novo daqui a pouco.',
  'exclusao.motivo-invalido': `O motivo é obrigatório e deve ter de ${MOTIVO_EXCLUSAO_MINIMO} a ${MOTIVO_EXCLUSAO_MAXIMO} caracteres.`,
};
/** Estado mudado por outra pessoa ou pelo bot: recarrega para mostrar o estado real. */
const CODES_DE_ESTADO_VELHO = ['exclusao.fatia-nao-pronta', 'exclusao.conflito', 'liberacao.fatia-nao-aguarda', 'liberacao.conflito', 'liberacao.fatia-invalida'];

export type ResultadoDaLiberacao = { ok: true } | { ok: false; codigo: string | null; mensagem: string | null };

export interface DadosDaExclusao {
  semFlag: boolean;
  issueDeLimpeza: IssueDeLimpeza | null;
}
export type ResultadoDaExclusao = { ok: true; dados: DadosDaExclusao } | { ok: false; codigo: string | null; mensagem: string | null };
const RECUSA_SILENCIOSA: ResultadoDaExclusao = { ok: false, codigo: null, mensagem: null };

/** O que a ação sobre a linha precisa saber dela. */
export interface FatiaAguardando {
  aplicacaoId: string;
  codigo: string;
  liberacao?: { entregaId: string } | null;
}
const DECISAO_PEDIDA = { aprovar: 'aprovando', reprovar: 'reprovando', reabrir: 'reabrindo' } as const;
/** Eventos em rajada viram uma recarga só (T1). */
export const DEBOUNCE_TEMPO_REAL_MS = 1000;

/** Linha ou gaveta: o que os dois têm de decisão. Campos ausentes = flag desligada no backend. */
export interface ComDecisao {
  aplicacaoId: string;
  codigo: string;
  acoes?: AcoesDaFatia | null;
  review?: ReviewDaFatia | null;
  decisao?: string | null;
}

export interface PermissaoDaLinha {
  pode: boolean;
  /** Código do motivo (`textoDoMotivo` traduz para o `title`). */
  motivo: string | null;
}

export interface AcoesDaLinha {
  abrirReview: PermissaoDaLinha;
  aprovar: PermissaoDaLinha;
  reprovar: PermissaoDaLinha;
  reabrir: PermissaoDaLinha;
  review: ReviewDaFatia;
  decisao: DecisaoDaFatia;
}

export interface BotaoAbrirEntrega {
  visivel: boolean;
  habilitado: boolean;
  /** Por que está desativado (vai no `title`); `null` quando habilitado ou invisível. */
  motivo: string | null;
}

type PermissaoDeAbrir = 'carregando' | 'sim' | 'nao' | 'falhou';

export type ResultadoDaDecisao = { ok: true; acoes: AcaoPedida[] } | { ok: false; codigo: string | null; mensagem: string | null };

/** Parte do filtro que o humano muda (a aba tem método próprio). Chave ausente = não mexe; `undefined` explícito = limpa. */
export interface MudancaDeFiltro {
  fatia?: string;
  projeto?: ProjetoFiltro;
  aplicacoes?: string[];
}

/**
 * Domínio do Painel de Fatias (ADR-0005): orquestra a API e guarda o estado em signals. Só leitura.
 * Texto vindo do GitLab fica como veio: a tela o mostra por interpolação, nunca como HTML.
 */
@Injectable({ providedIn: 'root' })
export class FatiasService {
  private readonly api = inject(FatiasApiService);
  private readonly injector = inject(Injector);
  private readonly flags = inject(FeatureFlagsService);
  private readonly tempoReal = inject(TempoRealService);
  private assinatura: Subscription | null = null;

  private readonly aba$ = signal<Aba>('andamento');
  private readonly filtro$ = signal<Omit<FiltroFatias, 'aba'>>({});
  private readonly pagina$ = signal(1);
  private readonly tamanho$ = signal(TAMANHO_PADRAO);
  private readonly lida = signal<PainelLista | null>(null);
  private readonly emCarga = signal(false);
  private readonly falhou = signal(false);
  private readonly emAtualizacao = signal(false);
  private readonly recente = signal(false);
  private consulta = 0;

  readonly aba = this.aba$.asReadonly();
  readonly filtro = this.filtro$.asReadonly();
  readonly pagina = this.pagina$.asReadonly();
  readonly tamanhoDaPagina = this.tamanho$.asReadonly();
  readonly carregando = this.emCarga.asReadonly();

  /** Alguma linha na tela espera o GitLab (CI ou prévia rodando, decisão em curso): é o que a releitura sozinha acompanha. */
  readonly temPendencia = computed(() =>
    this.itens().some(
      (f) => f.progresso === 'CI rodando' || f.review?.estado === 'pedido' || ['aprovando', 'reprovando', 'reabrindo'].includes(f.decisao ?? ''),
    ),
  );
  /** A última consulta falhou; `itens()` continua com o que já tinha, e `carregar()` é o "tentar de novo". */
  readonly falhouAoCarregar = this.falhou.asReadonly();
  readonly atualizando = this.emAtualizacao.asReadonly();
  /** O último Atualizar bateu no limite (`painel.atualizacao-recente`): os dados já são de agora há pouco. */
  readonly atualizacaoRecente = this.recente.asReadonly();

  readonly resposta = this.lida.asReadonly();
  readonly itens = computed(() => this.lida()?.itens ?? []);
  readonly total = computed(() => Number(this.lida()?.total ?? 0));
  readonly totalPaginas = computed(() => Number(this.lida()?.totalPaginas ?? 0));
  /** Fatias por aba (a API conta com a mesma busca); `null` antes da primeira leitura. */
  readonly contagemDasAbas = computed(() => this.lida()?.contagem ?? null);
  readonly avisos = computed(() => this.lida()?.avisos ?? []);
  readonly aplicacoes = computed(() => this.lida()?.aplicacoes ?? []);
  /** Instante do dado mais antigo da consulta, para "dados de HH:MM". */
  readonly geradoEm = computed(() => this.lida()?.geradoEm ?? null);
  readonly desatualizado = computed(() => this.lida()?.desatualizado ?? false);
  /** Fatia, Projeto ou Aplicação filtrados: o vazio, aí, é "nada com esses filtros". */
  readonly comFiltro = computed(() => {
    const f = this.filtro$();
    return !!f.fatia || !!f.projeto || !!f.aplicacoes?.length;
  });

  // aguardando liberação (E7b)

  private readonly contagem$ = signal<number | null>(null);
  private readonly enviando$ = signal<string | null>(null);
  /** Total da aba Aguardando liberação; `null` antes de ler ou com a flag desligada. */
  readonly contagemAguardando = this.contagem$.asReadonly();
  /** `aplicacaoId/codigo` da Fatia com ação em envio (só uma por vez); `null` livre. */
  readonly enviando = this.enviando$.asReadonly();

  async carregarContagemAguardando(): Promise<void> {
    if (!this.abasNovasLigadas()) return;
    try {
      const r = await this.api.listar({ aba: 'aguardando' }, { pagina: 1, tamanho: 1 });
      this.contagem$.set(Number(r.total ?? 0));
    } catch {
      // mantém a contagem anterior
    }
  }

  liberarDepois(fatia: FatiaAguardando, motivoAutoaprovacao: string | null): Promise<ResultadoDaLiberacao> {
    const motivo = motivoAutoaprovacao?.trim() || null;
    return this.enviar(fatia, () => this.api.liberarDepois(fatia.aplicacaoId, fatia.codigo, motivo), () => {
      const liberacao = this.itens().find((f) => f.aplicacaoId === fatia.aplicacaoId && f.codigo === fatia.codigo)?.liberacao;
      this.marcar(fatia, liberacao ? { liberacao: { ...liberacao, estado: 'liberando', liberadaDepois: true } } : {}, { de: 'aguardando', para: 'liberadas' });
    });
  }

  excluir(fatia: FatiaAguardando, motivo: string): Promise<ResultadoDaLiberacao> {
    const texto = motivo.trim();
    if (!this.abasNovasLigadas() || this.enviando$()) return Promise.resolve({ ok: false, codigo: null, mensagem: null });
    if (texto.length < MOTIVO_EXCLUSAO_MINIMO || texto.length > MOTIVO_EXCLUSAO_MAXIMO) {
      return Promise.resolve({ ok: false, codigo: 'exclusao.motivo-invalido', mensagem: MENSAGENS_DA_LIBERACAO['exclusao.motivo-invalido'] });
    }
    return this.enviar(fatia, () => this.api.excluir(fatia.aplicacaoId, fatia.codigo, texto), () => this.marcar(fatia, { estado: 'excluida', liberacao: undefined }, { de: 'aguardando' }));
  }

  // Excluir Fatia Pronta para Entrega (E8)

  /** Sem `Features:E8` (ausente = desligada) a UI não oferece Excluir na Pronta, nem o reenvio da limpeza, e nada chama a API. */
  readonly excluirProntaLigada = computed(() => this.flags.isEnabled(FLAG_EXCLUIR_PRONTA));

  /** Base do GitLab (config de runtime) para compor o link da issue; sem ela, a issue aparece só como número. */
  gitlabBase(): string | null {
    try {
      return this.injector.get(AppConfigService).gitlabBase();
    } catch {
      return null;
    }
  }

  async excluirPronta(fatia: FatiaAguardando, motivo: string): Promise<ResultadoDaExclusao> {
    const texto = motivo.trim();
    if (!this.excluirProntaLigada() || this.enviando$()) return RECUSA_SILENCIOSA;
    if (texto.length < MOTIVO_EXCLUSAO_MINIMO || texto.length > MOTIVO_EXCLUSAO_MAXIMO) {
      return { ok: false, codigo: 'exclusao.motivo-invalido', mensagem: MENSAGENS_DA_LIBERACAO['exclusao.motivo-invalido'] };
    }
    return this.enviarE8(fatia, () => this.api.excluir(fatia.aplicacaoId, fatia.codigo, texto));
  }

  /** "Pedir a limpeza de novo": reenvio idempotente da issue quando a primeira tentativa do GitLab falhou. */
  async pedirLimpeza(fatia: FatiaAguardando): Promise<ResultadoDaExclusao> {
    if (!this.excluirProntaLigada() || this.enviando$()) return RECUSA_SILENCIOSA;
    return this.enviarE8(fatia, () => this.api.pedirLimpeza(fatia.aplicacaoId, fatia.codigo));
  }

  /** Ação aceita é sucesso mesmo que a recarga falhe; erro vira texto pt-BR por code (a mensagem da API só entra sem texto próprio). */
  private async enviarE8(fatia: FatiaAguardando, chamada: () => Promise<FatiaExcluida>): Promise<ResultadoDaExclusao> {
    this.enviando$.set(`${fatia.aplicacaoId}/${fatia.codigo}`);
    try {
      let resposta: FatiaExcluida;
      try {
        resposta = await chamada();
      } catch (erro) {
        const primeiro = errosDaResposta(erro)[0];
        const codigo = primeiro?.code ?? codigoDoErro(erro) ?? null;
        if (codigo && CODES_DE_ESTADO_VELHO.includes(codigo)) await this.recarregarSemFalhar();
        const mensagem = (codigo && MENSAGENS_DA_LIBERACAO[codigo]) || primeiro?.message || GENERICO_DA_LIBERACAO;
        return { ok: false, codigo, mensagem };
      }
      const atual = this.itens().find((f) => f.aplicacaoId === fatia.aplicacaoId && f.codigo === fatia.codigo)?.estado;
      if (atual === 'pronta-para-entrega') this.marcar(fatia, { estado: 'excluida' }, { de: 'prontas' });
      else if (atual === 'aguardando-liberacao') this.marcar(fatia, { estado: 'excluida', liberacao: undefined }, { de: 'aguardando' });
      void this.recarregarSemFalhar();
      return { ok: true, dados: { semFlag: resposta.semFlag ?? false, issueDeLimpeza: resposta.issueDeLimpeza ?? null } };
    } finally {
      this.enviando$.set(null);
    }
  }


  /** Falha ao liberar: mesma rota da E7 (por Entrega de origem). */
  reexecutarLiberacao(fatia: FatiaAguardando): Promise<ResultadoDaLiberacao> {
    const entregaId = fatia.liberacao?.entregaId;
    if (!entregaId) return Promise.resolve({ ok: false, codigo: null, mensagem: null });
    return this.enviar(fatia, () => this.injector.get(EntregasApiService).reexecutarLiberacao(entregaId, fatia.codigo));
  }

  reaplicar(fatia: FatiaAguardando): Promise<ResultadoDaLiberacao> {
    return this.enviar(fatia, () => this.injector.get(LiberacaoApiService).reaplicarFlag(fatia.aplicacaoId, fatia.codigo));
  }

  /** A Fatia de um link direto (`/fatias?aplicacao=…&fatia=…`): o filtro do servidor é por trecho, então confere o código inteiro. */
  async localizar(aplicacaoId: string, codigo: string): Promise<FatiaDoPainel | null> {
    try {
      const r = await this.api.listar({ aba: 'todas', aplicacoes: [aplicacaoId], fatia: codigo }, { pagina: 1, tamanho: 100 });
      return r.itens.find((f) => f.aplicacaoId === aplicacaoId && f.codigo.toUpperCase() === codigo.toUpperCase()) ?? null;
    } catch {
      return null;
    }
  }

  /** ADR-0029: os Projetos com o flag da Fatia ligado em produção; vazio quando não há o que desligar ou a leitura falha. */
  async projetosLigados(fatia: FatiaDoPainel): Promise<ProjetoLigado[]> {
    const naProducao = fatia.estado === 'liberada' || ['liberada', 'liberada-em-parte', 'falha-ao-liberar'].includes(fatia.liberacao?.estado ?? '');
    if (!naProducao || !this.abasNovasLigadas()) return [];
    try {
      const r = await this.injector.get(LiberacaoApiService).obterFlags(fatia.aplicacaoId, fatia.codigo);
      if (!r.podeDesligar) return [];
      return r.projetos.filter((p) => p.ligado).map((p) => ({ id: p.projetoId, nome: p.nome, stack: p.stack === 'front' ? 'front' : 'api' }));
    } catch {
      return [];
    }
  }

  /** `projetos` nulo desliga a Fatia inteira; com ids, um pedido por Projeto escolhido. */
  desligar(fatia: FatiaAguardando, motivo: string, projetos: readonly string[] | null): Promise<ResultadoDaLiberacao> {
    return this.enviar(fatia, async () => {
      const api = this.injector.get(LiberacaoApiService);
      for (const projeto of projetos ?? [null]) await api.desligarFlag(fatia.aplicacaoId, fatia.codigo, motivo.trim(), projeto);
    });
  }

  /**
   * Um envio por vez (sem duplo clique). Erro vira resultado com texto em pt-BR por code. Ação aceita é sucesso mesmo que a
   * recarga da lista falhe (o usuário não deve reenviar): o tempo real ou a próxima leitura alcança o estado.
   */
  private async enviar(fatia: FatiaAguardando, chamada: () => Promise<unknown>, aplicar?: () => void): Promise<ResultadoDaLiberacao> {
    if (!this.abasNovasLigadas() || this.enviando$()) return { ok: false, codigo: null, mensagem: null };
    this.enviando$.set(`${fatia.aplicacaoId}/${fatia.codigo}`);
    try {
      try {
        await chamada();
      } catch (erro) {
        const primeiro = errosDaResposta(erro)[0];
        const codigo = primeiro?.code ?? codigoDoErro(erro) ?? null;
        if (codigo && CODES_DE_ESTADO_VELHO.includes(codigo)) await this.recarregarSemFalhar();
        const mensagem = (codigo && MENSAGENS_DA_LIBERACAO[codigo]) || primeiro?.message || GENERICO_DA_LIBERACAO;
        return { ok: false, codigo, mensagem };
      }
      aplicar?.();
      void this.recarregarSemFalhar();
      return { ok: true };
    } finally {
      this.enviando$.set(null);
    }
  }

  private async recarregarSemFalhar(): Promise<void> {
    // as duas leituras saem juntas; cada uma guarda o que já tinha se falhar
    await Promise.all([this.carregar(), this.carregarContagemAguardando()]);
  }

  // gaveta
  private readonly gaveta$ = signal<Gaveta | null>(null);
  private readonly emCargaGaveta = signal(false);
  private readonly falhouGaveta$ = signal(false);
  private consultaGaveta = 0;
  readonly gaveta = this.gaveta$.asReadonly();
  readonly carregandoGaveta = this.emCargaGaveta.asReadonly();
  readonly falhouGaveta = this.falhouGaveta$.asReadonly();

  // hotfixes
  private readonly hotfixes$ = signal<Hotfixes | null>(null);
  private readonly falhouHotfixes$ = signal(false);
  readonly hotfixes = this.hotfixes$.asReadonly();
  readonly falhouHotfixes = this.falhouHotfixes$.asReadonly();

  /** Releitura que ninguém pediu (evento, espera do merge, pendência): a tela só muda quando o dado muda. */
  reler(): Promise<void> {
    return this.carregar(true);
  }

  async carregar(silenciosa = false): Promise<void> {
    const minha = ++this.consulta;
    if (!silenciosa) this.emCarga.set(true);
    this.falhou.set(false);
    try {
      const limpeza = this.aba$() === 'limpeza';
      const lerTudo = limpeza || (this.aba$() === 'aguardando' && this.vencidas$() && this.limpezaLigada());
      const bruta = lerTudo
        ? await this.lerTodas(limpeza ? 'todas' : this.aba$(), this.filtro$(), silenciosa)
        : await this.listar({ aba: this.aba$(), ...this.filtro$() }, { pagina: this.pagina$(), tamanho: this.tamanho$() }, silenciosa);
      if (minha !== this.consulta) return;
      this.lida.set(this.paraAAba(bruta, limpeza));
    } catch {
      if (minha !== this.consulta) return;
      this.falhou.set(true);
    } finally {
      if (minha === this.consulta) this.emCarga.set(false);
    }
  }

  // limpeza pendente e vencidas (E8b)

  private readonly vencidas$ = signal(false);
  private readonly contagemDaLimpeza$ = signal<number | null>(null);
  /** Filtro "Vencidas" (só nas abas Limpeza pendente e Aguardando liberação); local, não vai para a API. */
  readonly soVencidas = computed(() => this.vencidas$() && this.limpezaLigada());
  /** Total da aba Limpeza pendente; `null` antes de ler ou com a flag desligada. */
  readonly contagemLimpeza = this.contagemDaLimpeza$.asReadonly();

  /** Sem `Features:E8b` (ou E8, ou E7b) não há aba, filtro, badge nem leitura nova. Método (não computed): a flag é lida na hora. */
  limpezaLigada(): boolean {
    return this.flags.isEnabled(FLAG_LIMPEZA) && this.flags.isEnabled(FLAG_EXCLUIR_PRONTA) && this.flags.isEnabled(FLAG_AGUARDANDO);
  }

  /** A API não filtra por limpeza nem por vencida: lê todas as páginas (sem o corte da 1ª página) e o filtro é local. */
  private listar(filtro: FiltroFatias, pedido: { pagina: number; tamanho: number }, silenciosa: boolean): Promise<PainelLista> {
    return silenciosa ? this.api.listar(filtro, pedido, true) : this.api.listar(filtro, pedido);
  }

  private async lerTodas(aba: Aba, filtro: Omit<FiltroFatias, 'aba'>, silenciosa = false): Promise<PainelLista> {
    let pagina = 1;
    let acumulada = await this.listar({ aba, ...filtro }, { pagina, tamanho: TAMANHO_DA_LIMPEZA }, silenciosa);
    while (pagina < Number(acumulada.totalPaginas ?? 0) && pagina < MAXIMO_DE_PAGINAS_DA_LEITURA) {
      pagina++;
      const proxima = await this.listar({ aba, ...filtro }, { pagina, tamanho: TAMANHO_DA_LIMPEZA }, silenciosa);
      acumulada = { ...acumulada, itens: [...acumulada.itens, ...proxima.itens] };
    }
    return acumulada;
  }

  async carregarContagemLimpeza(): Promise<void> {
    if (!this.limpezaLigada()) return;
    try {
      const r = await this.lerTodas('todas', {});
      this.contagemDaLimpeza$.set(r.itens.filter((f) => f.exclusao?.limpezaPendente).length);
    } catch {
      // mantém a contagem anterior
    }
  }

  filtrarVencidas(ligado: boolean): Promise<void> {
    if (!this.limpezaLigada()) return Promise.resolve();
    this.vencidas$.set(ligado);
    return this.carregar();
  }

  private paraAAba(bruta: PainelLista, limpeza: boolean): PainelLista {
    if (!this.limpezaLigada()) return bruta;
    const aba = this.aba$();
    if (!limpeza && aba !== 'aguardando') return bruta;
    let itens = limpeza ? bruta.itens.filter((f) => f.exclusao?.limpezaPendente) : bruta.itens;
    if (this.vencidas$()) itens = itens.filter((f) => vencidaDaLinha(f) !== null);
    if (limpeza) this.contagemDaLimpeza$.set(bruta.itens.filter((f) => f.exclusao?.limpezaPendente).length);
    if (!limpeza && !this.vencidas$()) return bruta;
    return { ...bruta, itens, ...(limpeza || this.vencidas$() ? { pagina: 1, total: itens.length, totalPaginas: itens.length ? 1 : 0 } : {}) };
  }

  /** Sem `Features:E7b` a UI não oferece as abas Aguardando liberação e Liberadas e o serviço não as pede. */
  readonly abasNovasLigadas = computed(() => this.flags.isEnabled(FLAG_AGUARDANDO));

  /** Fatia recém-aprovada que ainda não apareceu em Prontas para Entrega. */
  readonly mesclando = signal<{ aplicacaoId: string; codigo: string } | null>(null);

  selecionarAba(aba: Aba): Promise<void> {
    if (ABAS_DA_E7B.includes(aba) && !this.abasNovasLigadas()) return Promise.resolve();
    if (aba === 'limpeza' && !this.limpezaLigada()) return Promise.resolve();
    this.aba$.set(aba);
    this.selecao$.set(null);
    this.pagina$.set(1);
    return this.carregar();
  }

  filtrar(mudanca: MudancaDeFiltro): Promise<void> {
    const atual = { ...this.filtro$() };
    if ('fatia' in mudanca) {
      const fatia = mudanca.fatia?.trim();
      if (fatia) atual.fatia = fatia;
      else delete atual.fatia;
    }
    if ('projeto' in mudanca) {
      if (mudanca.projeto) atual.projeto = mudanca.projeto;
      else delete atual.projeto;
    }
    if ('aplicacoes' in mudanca) {
      if (mudanca.aplicacoes?.length) atual.aplicacoes = [...mudanca.aplicacoes];
      else delete atual.aplicacoes;
    }
    this.filtro$.set(atual);
    this.selecao$.set(null);
    this.pagina$.set(1);
    return this.carregar();
  }

  ordenar(sort: ColunaOrdenavel, order: 'asc' | 'desc'): Promise<void> {
    this.filtro$.update((f) => ({ ...f, sort, order }));
    this.pagina$.set(1);
    return this.carregar();
  }

  /** A tela de Reviews: a lista `em-revisao`, já filtrada pelas Aplicações da URL, numa carga só. */
  mostrarReviews(aplicacoes: string[], tamanho: number): Promise<void> {
    this.filtro$.set(aplicacoes.length ? { aplicacoes: [...aplicacoes] } : {});
    this.tamanho$.set(tamanho);
    return this.selecionarAba('em-revisao');
  }

  irParaPagina(pagina: number): Promise<void> {
    this.pagina$.set(Math.max(1, Math.trunc(pagina)));
    return this.carregar();
  }

  mudarTamanho(tamanho: number): Promise<void> {
    this.tamanho$.set(tamanho);
    this.pagina$.set(1);
    return this.carregar();
  }

  /**
   * "Atualizar": descarta o guardado das Aplicações da consulta (as filtradas, ou todas as que a última resposta trouxe)
   * e recarrega. O limite de atualização (429) não é falha do Painel: vira `atualizacaoRecente`.
   */
  async atualizar(): Promise<void> {
    this.emAtualizacao.set(true);
    this.recente.set(false);
    try {
      const filtradas = this.filtro$().aplicacoes;
      const ids = filtradas?.length ? filtradas : this.aplicacoes().map((a) => a.id);
      const resultados = await Promise.allSettled(ids.map((id) => this.api.atualizar(id)));
      this.recente.set(resultados.some((r) => r.status === 'rejected' && codigoDoErro(r.reason) === 'painel.atualizacao-recente'));
      await this.carregar();
    } finally {
      this.emAtualizacao.set(false);
    }
  }

  async abrirGaveta(aplicacaoId: string, codigo: string): Promise<void> {
    const minha = ++this.consultaGaveta;
    this.emCargaGaveta.set(true);
    this.falhouGaveta$.set(false);
    this.gaveta$.set(null);
    try {
      const gaveta = await this.api.gaveta(aplicacaoId, codigo);
      if (minha === this.consultaGaveta) this.gaveta$.set(gaveta);
    } catch {
      if (minha === this.consultaGaveta) this.falhouGaveta$.set(true);
    } finally {
      if (minha === this.consultaGaveta) this.emCargaGaveta.set(false);
    }
  }

  fecharGaveta(): void {
    this.consultaGaveta++;
    this.gaveta$.set(null);
    this.falhouGaveta$.set(false);
    this.emCargaGaveta.set(false);
  }

  // decisões (P2)

  /** Desligada (ou ausente), a tela não mostra botão nem seção de Ações. Flags vêm do injetor na hora: o Painel de leitura não depende delas. */
  readonly acoesLigadas = computed(() => this.injector.get(FeatureFlagsService).isEnabled(FLAG_DAS_ACOES));

  /**
   * O que a linha (ou a gaveta) oferece. `null` = nada: flag desligada ou a API não mandou os campos novos.
   * Papel, CI e MR vêm prontos da API; o front só soma o que já sabe da própria linha: com `decisao` ≠ `nenhuma`
   * nenhuma nova decisão, e com review pedido ou aberto, nenhum novo pedido de review.
   */
  acoesDaLinha(fatia: ComDecisao): AcoesDaLinha | null {
    if (!this.acoesLigadas() || !fatia.acoes) return null;
    const decisao = (fatia.decisao ?? 'nenhuma') as DecisaoDaFatia;
    const review = fatia.review ?? { estado: 'nenhum', link: null };
    const emAndamento: PermissaoDaLinha = { pode: false, motivo: 'decisao-em-andamento' };
    const permissao = (p: { pode: boolean; motivo?: string | null }): PermissaoDaLinha => ({ pode: p.pode, motivo: p.motivo ?? null });
    const decidida = decisao !== 'nenhuma';
    return {
      abrirReview:
        review.estado === 'pedido' || review.estado === 'aberto' ? { pode: false, motivo: 'review-ja-pedido' } : permissao(fatia.acoes.podeAbrirReview),
      aprovar: decidida ? emAndamento : permissao(fatia.acoes.podeAprovar),
      reprovar: decidida ? emAndamento : permissao(fatia.acoes.podeReprovar),
      reabrir: decidida ? emAndamento : permissao(fatia.acoes.podeReabrir),
      review,
      decisao,
    };
  }

  abrirReview(fatia: ComDecisao): Promise<ResultadoDaDecisao> {
    return this.decidir(fatia, 'abrirReview', () => this.api.abrirReview(fatia.aplicacaoId, fatia.codigo));
  }

  /** Devolve a mensagem da API quando não deu; `null` = pedido aceito. */
  async prorrogarPreview(fatia: { aplicacaoId: string; codigo: string }, dias: number): Promise<string | null> {
    try {
      await this.api.prorrogarPreview(fatia.aplicacaoId, fatia.codigo, dias);
      return null;
    } catch (erro) {
      return errosDaResposta(erro)[0]?.message ?? 'Não foi possível prorrogar o preview.';
    }
  }

  /** Devolve a mensagem da API quando não deu; `null` = apagado. A lista relê para mostrar "sem preview". */
  async apagarPreview(fatia: { aplicacaoId: string; codigo: string }): Promise<string | null> {
    try {
      await this.api.apagarPreview(fatia.aplicacaoId, fatia.codigo);
      this.marcar(fatia, { review: { estado: 'nenhum', link: null } });
      void this.carregar();
      return null;
    } catch (erro) {
      return errosDaResposta(erro)[0]?.message ?? 'Não foi possível apagar o preview.';
    }
  }

  aprovar(fatia: ComDecisao): Promise<ResultadoDaDecisao> {
    return this.decidir(fatia, 'aprovar', () => this.api.aprovar(fatia.aplicacaoId, fatia.codigo));
  }

  /** Reabrir a MR (P2c): sem texto, só a confirmação do humano; a permissão (papel, MR fechada) vem da API. */
  reabrir(fatia: ComDecisao): Promise<ResultadoDaDecisao> {
    return this.decidir(fatia, 'reabrir', () => this.api.reabrir(fatia.aplicacaoId, fatia.codigo));
  }

  reprovar(fatia: ComDecisao, comentario: string): Promise<ResultadoDaDecisao> {
    const texto = comentario.trim();
    if (!texto || texto.length > COMENTARIO_MAXIMO) {
      return Promise.resolve({
        ok: false,
        codigo: 'fatia.comentario-invalido',
        mensagem: `O comentário é obrigatório e vai até ${COMENTARIO_MAXIMO} caracteres.`,
      });
    }
    return this.decidir(fatia, 'reprovar', () => this.api.reprovar(fatia.aplicacaoId, fatia.codigo, texto));
  }

  /**
   * 202 e erro de negócio viram resultado (o diálogo mostra o texto da API); os dois recarregam a lista uma vez.
   * Recusa local (flag, decisão em andamento, motivo da API) nem chega à API.
   */
  private async decidir(fatia: ComDecisao, acao: 'abrirReview' | 'aprovar' | 'reprovar' | 'reabrir', pedir: () => Promise<{ acoes: AcaoPedida[] }>): Promise<ResultadoDaDecisao> {
    const permissao = this.acoesDaLinha(fatia)?.[acao];
    if (!permissao?.pode) {
      const motivo = permissao?.motivo ?? null;
      return { ok: false, codigo: motivo === 'decisao-em-andamento' ? 'fatia.decisao-em-andamento' : null, mensagem: textoDoMotivo(motivo) };
    }
    try {
      const { acoes } = await pedir();
      this.marcar(fatia, acao === 'abrirReview' ? { review: { estado: 'pedido', link: null } } : { decisao: DECISAO_PEDIDA[acao] });
      if (acao === 'aprovar') {
        // Aprovada, a pessoa segue para onde a Fatia vai aparecer; o merge do bot ainda leva alguns segundos.
        this.mesclando.set({ aplicacaoId: fatia.aplicacaoId, codigo: fatia.codigo });
        this.aba$.set('prontas');
        this.pagina$.set(1);
      }
      // a releitura não segura a tela: a resposta da ação já basta para mostrar o estado novo
      void this.carregar();
      return { ok: true, acoes };
    } catch (erro) {
      const codigo = codigoDoErro(erro);
      if (codigo) await this.carregar();
      return { ok: false, codigo, mensagem: errosDaResposta(erro)[0]?.message ?? null };
    }
  }

  /**
   * Aplica na hora o que a ação aceita mudou: a linha e a gaveta. `mudaDeAba` (liberada, excluída) tira a linha da aba
   * atual e acerta as contagens; a releitura seguinte confirma.
   */
  private marcar(fatia: { aplicacaoId: string; codigo: string }, mudanca: Partial<FatiaDoPainel>, mudaDeAba?: { de: 'aguardando' | 'prontas'; para?: 'liberadas' }): void {
    const mesma = (f: { aplicacaoId: string; codigo: string }) => f.aplicacaoId === fatia.aplicacaoId && f.codigo === fatia.codigo;
    const gaveta = this.gaveta$();
    if (gaveta && mesma(gaveta)) {
      const { review, decisao } = mudanca;
      this.gaveta$.set({ ...gaveta, ...(review ? { review } : {}), ...(decisao ? { decisao } : {}) });
    }
    const lida = this.lida();
    if (!lida) return;
    const sai = !!mudaDeAba && this.aba$() === mudaDeAba.de;
    let contagem = lida.contagem;
    if (mudaDeAba && contagem) {
      contagem = { ...contagem, [mudaDeAba.de]: Math.max(0, Number(contagem[mudaDeAba.de]) - 1) };
      if (mudaDeAba.para) contagem[mudaDeAba.para] = Number(contagem[mudaDeAba.para]) + 1;
    }
    if (mudaDeAba?.de === 'aguardando') this.contagem$.update((n) => (n === null ? null : Math.max(0, n - 1)));
    this.lida.set({
      ...lida,
      contagem,
      total: sai ? Math.max(0, Number(lida.total) - 1) : lida.total,
      itens: sai ? lida.itens.filter((f) => !mesma(f)) : lida.itens.map((f) => (mesma(f) ? { ...f, ...mudanca } : f)),
    });
  }

  /** E7b: a API diz, no Fluxo da Entrega de origem, se liberar esta Fatia será autoaprovação (motivo obrigatório). */
  async seraAutoaprovacao(fatia: FatiaAguardando): Promise<boolean> {
    const entregaId = fatia.liberacao?.entregaId;
    if (!entregaId) return false;
    try {
      return seraAutoaprovacaoDaLiberacao(await this.injector.get(EntregasApiService).obter(entregaId));
    } catch {
      // a API ainda recusa sem motivo, e o campo aparece pelo code
      return false;
    }
  }

  /** Reexecutar (P2b): a permissão vem da API (`podeReexecutar`); 202 e erro de negócio viram resultado e recarregam a lista uma vez. */
  async reexecutar(fatia: ComDecisao, acao: AcaoDaFatia): Promise<ResultadoDaDecisao> {
    if (!this.acoesLigadas()) return { ok: false, codigo: null, mensagem: null };
    if (!acao.podeReexecutar.pode) return { ok: false, codigo: null, mensagem: textoDoMotivo(acao.podeReexecutar.motivo) };
    try {
      const { acoes } = await this.api.reexecutar(fatia.aplicacaoId, fatia.codigo, acao.id);
      await this.carregar();
      return { ok: true, acoes };
    } catch (erro) {
      const codigo = codigoDoErro(erro);
      if (codigo) await this.carregar();
      return { ok: false, codigo, mensagem: errosDaResposta(erro)[0]?.message ?? null };
    }
  }

  // Abertura por seleção (E1a)

  /** Desligada (ou ausente), a aba Prontas não mostra caixa nem botão e nada chama a API da Abertura. */
  readonly abrirEntregaLigada = computed(() => this.injector.get(FeatureFlagsService).isEnabled(FLAG_DA_ABERTURA));

  /** Fatias marcadas à mão, de uma Aplicação só; as sem flag não entram (vão travadas na tela e no destino). */
  private readonly selecao$ = signal<{ aplicacaoId: string; codigos: readonly string[] } | null>(null);
  private readonly permissoesDeAbrir = signal<Readonly<Record<string, PermissaoDeAbrir>>>({});
  readonly aplicacaoDaSelecao = computed(() => this.selecao$()?.aplicacaoId ?? null);
  /** Chaves (`aplicacaoId + codigo`) das Fatias marcadas, como a tabela as procura. */
  readonly chavesSelecionadas = computed<ReadonlySet<string>>(() => {
    const s = this.selecao$();
    return new Set((s?.codigos ?? []).map((c) => s!.aplicacaoId + c));
  });

  /** Só Fatia com flag e fora de Entrega é escolhível: a sem flag já vai travada e a em Entrega não se oferece. */
  private selecionavel(f: FatiaDoPainel): boolean {
    return !f.entregaId && !fatiaTravada({ codigo: f.codigo, flag: f.flag !== false, emEntrega: false });
  }

  estaSelecionada(f: FatiaDoPainel): boolean {
    return this.chavesSelecionadas().has(f.aplicacaoId + f.codigo);
  }

  alternarSelecao(f: FatiaDoPainel): void {
    if (!this.abrirEntregaLigada() || this.aba$() !== 'prontas' || !this.selecionavel(f)) return;
    const atual = this.selecao$();
    if (atual && atual.aplicacaoId !== f.aplicacaoId) return;
    const codigos = atual?.codigos ?? [];
    const novos = codigos.includes(f.codigo) ? codigos.filter((c) => c !== f.codigo) : [...codigos, f.codigo];
    this.selecao$.set(novos.length ? { aplicacaoId: f.aplicacaoId, codigos: novos } : null);
    if (novos.length) void this.conferirPermissaoDeAbrir(f.aplicacaoId);
  }

  /** `podeAbrir` vem da leitura da Abertura da Aplicação (a API é a fonte do papel); uma pergunta por Aplicação. */
  private async conferirPermissaoDeAbrir(aplicacaoId: string): Promise<void> {
    const atual = this.permissoesDeAbrir()[aplicacaoId];
    // 'falhou' (rede) não é veredito: a próxima marcação pergunta de novo.
    if (atual && atual !== 'falhou') return;
    this.permissoesDeAbrir.update((p) => ({ ...p, [aplicacaoId]: 'carregando' }));
    let resultado: PermissaoDeAbrir;
    try {
      const abertura = await this.injector.get(AberturaApiService).obter(aplicacaoId);
      resultado = abertura.permissoes.podeAbrir ? 'sim' : 'nao';
    } catch {
      resultado = 'falhou';
    }
    this.permissoesDeAbrir.update((p) => ({ ...p, [aplicacaoId]: resultado }));
  }

  readonly botaoAbrir = computed<BotaoAbrirEntrega>(() => {
    if (!this.abrirEntregaLigada() || this.aba$() !== 'prontas') return { visivel: false, habilitado: false, motivo: null };
    const s = this.selecao$();
    const sem = (motivo: string): BotaoAbrirEntrega => ({ visivel: true, habilitado: false, motivo });
    if (!s) return sem('Marque ao menos uma Fatia.');
    switch (this.permissoesDeAbrir()[s.aplicacaoId]) {
      case 'sim':
        return { visivel: true, habilitado: true, motivo: null };
      case 'nao':
        return sem('Você não tem permissão para abrir Entrega nesta Aplicação.');
      case 'falhou':
        return sem('Não foi possível conferir a permissão para abrir Entrega.');
      default:
        return sem('Conferindo a permissão…');
    }
  });

  /** Parâmetros da rota de Abertura: as marcadas mais as Fatias sem flag da mesma Aplicação que a lista traz. `null` sem seleção. */
  readonly destinoDaAbertura = computed<{ aplicacao: string; fatias: string } | null>(() => {
    const s = this.selecao$();
    if (!s) return null;
    const travadas = this.itens().filter((f) => f.aplicacaoId === s.aplicacaoId && f.flag === false && !f.entregaId).map((f) => f.codigo);
    return { aplicacao: s.aplicacaoId, fatias: [...new Set([...s.codigos, ...travadas])].join(',') };
  });

  // tempo real (T1)

  /** Estado para o indicador do Painel; `null` com o tempo real desligado (flag ausente) ou parado. */
  readonly estadoTempoReal = computed(() => (this.tempoReal.ativo() ? this.tempoReal.estado() : null));

  /**
   * Liga o tempo real (no-op com `Features:T1` desligada) e recarrega a lista, e a gaveta aberta, quando chega evento
   * de Aplicação em tela (ou recarga por reconexão/consulta). Rajada em 1 s = uma recarga; não passa pelo limite do Atualizar.
   */
  acompanharTempoReal(): void {
    if (this.assinatura) return;
    this.assinatura = this.tempoReal.eventos
      .pipe(
        filter((e) => this.emTela(e)),
        debounceTime(DEBOUNCE_TEMPO_REAL_MS),
      )
      .subscribe(() => {
        void this.reler();
        void this.recarregarGaveta();
      });
    this.tempoReal.iniciar();
  }

  pararTempoReal(): void {
    if (!this.assinatura) return;
    this.assinatura.unsubscribe();
    this.assinatura = null;
    this.tempoReal.parar();
  }

  private emTela(evento: EventoTempoReal): boolean {
    if (evento.tipo === 'recarga') return true;
    const ids = this.aplicacoes().map((a) => a.id);
    return !this.lida() || ids.includes(evento.aplicacaoId);
  }

  /** Atualiza a gaveta aberta sem esvaziá-la nem mostrar carga; erro mantém o que já estava. */
  /** O gitlab.com não avisa a Esteira: com algo pendente e a aba visível, relê (a API guarda a leitura por 60 s). */
  async relerSePendente(): Promise<void> {
    if (document.visibilityState !== 'visible' || this.carregando() || !this.temPendencia()) return;
    await this.reler();
    await this.recarregarGaveta();
  }

  private async recarregarGaveta(): Promise<void> {
    const atual = this.gaveta$();
    if (!atual) return;
    const minha = ++this.consultaGaveta;
    try {
      const nova = await this.api.gaveta(atual.aplicacaoId, atual.codigo);
      if (minha === this.consultaGaveta) this.gaveta$.set(nova);
    } catch {
      // mantém a gaveta atual
    }
  }

  async carregarHotfixes(aplicacaoId: string): Promise<void> {
    this.falhouHotfixes$.set(false);
    try {
      this.hotfixes$.set(await this.api.hotfixes(aplicacaoId));
    } catch {
      this.hotfixes$.set(null);
      this.falhouHotfixes$.set(true);
    }
  }
}
