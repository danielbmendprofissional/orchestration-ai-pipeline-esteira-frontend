import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { Subscription, debounceTime, filter } from 'rxjs';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { codigoDoErro, errosDaResposta } from '../../core/http/erro-api';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../core/tempo-real/tempo-real.tipos';
import { EntregasApiService } from '../entregas/entregas-api.service';
import { LiberacaoApiService } from '../entregas/liberacao-api.service';
import { FatiasApiService } from './fatias-api.service';
import { textoDoMotivo } from './fatias.apresentacao';
import { ABAS_DA_E7B } from './fatias.tipos';
import type {
  Aba,
  AcaoDaFatia,
  AcaoPedida,
  AcoesDaFatia,
  ColunaOrdenavel,
  DecisaoDaFatia,
  FiltroFatias,
  Gaveta,
  Hotfixes,
  PainelLista,
  ProjetoFiltro,
  ReviewDaFatia,
} from './fatias.tipos';

export const TAMANHO_PADRAO = 20;
/** Flag das ações de decisão (botões e seção de Ações); a rota a declara em `data.featureAcoes`. */
export const FLAG_DAS_ACOES = 'P2';
export const COMENTARIO_MAXIMO = 2000;
/** Flag do menu Aguardando liberação (abas novas, Liberar depois, Excluir); ausente = desligada. */
export const FLAG_AGUARDANDO = 'E7b';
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
  'exclusao.motivo-invalido': `O motivo é obrigatório e deve ter de ${MOTIVO_EXCLUSAO_MINIMO} a ${MOTIVO_EXCLUSAO_MAXIMO} caracteres.`,
};
/** Estado mudado por outra pessoa ou pelo bot: recarrega para mostrar o estado real. */
const CODES_DE_ESTADO_VELHO = ['liberacao.fatia-nao-aguarda', 'liberacao.conflito', 'liberacao.fatia-invalida'];

export type ResultadoDaLiberacao = { ok: true } | { ok: false; codigo: string | null; mensagem: string | null };

/** O que a ação sobre a linha precisa saber dela. */
export interface FatiaAguardando {
  aplicacaoId: string;
  codigo: string;
  liberacao?: { entregaId: string } | null;
}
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
  /** A última consulta falhou; `itens()` continua com o que já tinha, e `carregar()` é o "tentar de novo". */
  readonly falhouAoCarregar = this.falhou.asReadonly();
  readonly atualizando = this.emAtualizacao.asReadonly();
  /** O último Atualizar bateu no limite (`painel.atualizacao-recente`): os dados já são de agora há pouco. */
  readonly atualizacaoRecente = this.recente.asReadonly();

  readonly resposta = this.lida.asReadonly();
  readonly itens = computed(() => this.lida()?.itens ?? []);
  readonly total = computed(() => Number(this.lida()?.total ?? 0));
  readonly totalPaginas = computed(() => Number(this.lida()?.totalPaginas ?? 0));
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
    return this.enviar(fatia, () => this.api.liberarDepois(fatia.aplicacaoId, fatia.codigo, motivo));
  }

  excluir(fatia: FatiaAguardando, motivo: string): Promise<ResultadoDaLiberacao> {
    const texto = motivo.trim();
    if (!this.abasNovasLigadas() || this.enviando$()) return Promise.resolve({ ok: false, codigo: null, mensagem: null });
    if (texto.length < MOTIVO_EXCLUSAO_MINIMO || texto.length > MOTIVO_EXCLUSAO_MAXIMO) {
      return Promise.resolve({ ok: false, codigo: 'exclusao.motivo-invalido', mensagem: MENSAGENS_DA_LIBERACAO['exclusao.motivo-invalido'] });
    }
    return this.enviar(fatia, () => this.api.excluir(fatia.aplicacaoId, fatia.codigo, texto));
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

  desligar(fatia: FatiaAguardando, motivo: string): Promise<ResultadoDaLiberacao> {
    return this.enviar(fatia, () => this.injector.get(LiberacaoApiService).desligarFlag(fatia.aplicacaoId, fatia.codigo, motivo.trim()));
  }

  /**
   * Um envio por vez (sem duplo clique). Erro vira resultado com texto em pt-BR por code. Ação aceita é sucesso mesmo que a
   * recarga da lista falhe (o usuário não deve reenviar): o tempo real ou a próxima leitura alcança o estado.
   */
  private async enviar(fatia: FatiaAguardando, chamada: () => Promise<unknown>): Promise<ResultadoDaLiberacao> {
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
      await this.recarregarSemFalhar();
      return { ok: true };
    } finally {
      this.enviando$.set(null);
    }
  }

  private async recarregarSemFalhar(): Promise<void> {
    try {
      await this.carregar();
    } catch {
      // a ação já foi aceita
    }
    await this.carregarContagemAguardando();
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

  async carregar(): Promise<void> {
    const minha = ++this.consulta;
    this.emCarga.set(true);
    this.falhou.set(false);
    try {
      const resposta = await this.api.listar({ aba: this.aba$(), ...this.filtro$() }, { pagina: this.pagina$(), tamanho: this.tamanho$() });
      if (minha !== this.consulta) return;
      this.lida.set(resposta);
    } catch {
      if (minha !== this.consulta) return;
      this.falhou.set(true);
    } finally {
      if (minha === this.consulta) this.emCarga.set(false);
    }
  }

  /** Sem `Features:E7b` a UI não oferece as abas Aguardando liberação e Liberadas e o serviço não as pede. */
  readonly abasNovasLigadas = computed(() => this.flags.isEnabled(FLAG_AGUARDANDO));

  selecionarAba(aba: Aba): Promise<void> {
    if (ABAS_DA_E7B.includes(aba) && !this.abasNovasLigadas()) return Promise.resolve();
    this.aba$.set(aba);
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
    this.pagina$.set(1);
    return this.carregar();
  }

  ordenar(sort: ColunaOrdenavel, order: 'asc' | 'desc'): Promise<void> {
    this.filtro$.update((f) => ({ ...f, sort, order }));
    this.pagina$.set(1);
    return this.carregar();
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
      await this.carregar();
      return { ok: true, acoes };
    } catch (erro) {
      const codigo = codigoDoErro(erro);
      if (codigo) await this.carregar();
      return { ok: false, codigo, mensagem: errosDaResposta(erro)[0]?.message ?? null };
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
        void this.carregar();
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
