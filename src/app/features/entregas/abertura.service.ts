import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import { errosDaResposta } from '../../core/http/erro-api';
import { HttpErrorResponse } from '@angular/common/http';
import { AberturaApiService } from './abertura-api.service';
import { AppConfigService } from '../../core/config/app-config.service';
import { limpezaDoProjeto, fatiaTravada, ordemDosFluxos, versaoPrevista } from './abertura.apresentacao';
import { AberturaSemLocalizacao } from './abertura.tipos';
import type { Abertura, BloqueioDaAbertura, FatiaDaAbertura, FluxoDaAbertura } from './abertura.tipos';

export type ErroDaAbertura = 'nao-encontrada' | 'falha';

const SEM_PERMISSAO = 'você não tem permissão para abrir Entrega nesta Aplicação';
const MENSAGEM_GENERICA = 'Não foi possível abrir a Entrega. Tente de novo em instantes.';
/** Recusas da API que travam o botão até a seleção mudar (ADR-0022/0023/0025); o texto vai no `title` ("Falta: …"). */
const FALTA_DA_RECUSA: Record<string, string> = {
  'entrega.main-vermelha': 'main vermelha',
  'entrega.projeto-com-fluxo-parado': 'Fluxo parado no Projeto',
  'entrega.dependencia-ausente': 'dependência ausente',
  'entrega.projeto-com-limpeza-pendente': 'limpeza pendente no Projeto',
  'entrega.fatia-sem-flag-obrigatoria': 'Fatia sem flag obrigatória',
  'entrega.fatia-em-entrega': 'Fatia já numa Entrega aberta',
};
const NOME_MAXIMO = 80;

/**
 * Estado da tela de Abertura (E1a): a API é a fonte de verdade, o cliente manda só códigos de Fatia. Uma instância por
 * página (provida nela), então sair da tela esquece a seleção. Sem HttpClient direto (ADR-0005).
 */
@Injectable()
export class AberturaService {
  private readonly api = inject(AberturaApiService);
  private readonly aplicacoesApi = inject(AplicacoesApiService);
  private readonly injector = inject(Injector);

  /** Base do GitLab (E8) para linkar a issue da limpeza; sem config carregada, `null` (só o número). */
  gitlabBase(): string | null {
    try {
      return this.injector.get(AppConfigService).gitlabBase();
    } catch {
      return null;
    }
  }

  readonly aplicacoes = signal<{ id: string; nome: string }[]>([]);
  readonly aplicacaoId = signal<string | null>(null);
  readonly abertura = signal<Abertura | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal<ErroDaAbertura | null>(null);
  readonly nome = signal('');
  readonly enviando = signal(false);
  /** Mensagem da API da última tentativa de abrir (ou a genérica); some na tentativa seguinte. */
  readonly erroDeDominio = signal<string | null>(null);
  /** A API abriu a Entrega mas não informou o id (201 sem Location). */
  private chamadaDeCarga = 0;
  readonly abriuSemId = signal(false);
  /** Códigos pedidos por `?fatias=` que não são Pronta para Entrega desta Aplicação. */
  readonly ignoradas = signal<string[]>([]);

  /** O que a pessoa escolheu (e `?fatias=`); a seleção efetiva soma a isso as sem flag que a API exige. */
  private readonly escolhidas = signal<string[]>([]);
  /** Abertura sem `?fatias=`: todas as sem flag vêm marcadas e travadas (spec, Escopo). */
  private readonly semParametro = signal(false);
  private ultimasPedidas: string[] = [];
  /**
   * Seleção efetiva: as escolhidas mais as Fatias sem flag dos Projetos que a seleção toca (regra `entrega.fatia-sem-flag-obrigatoria`).
   * Ponto fixo: uma sem flag puxada também toca os Projetos dela.
   */
  private readonly codigosSelecionados = computed<string[]>(() => {
    const fatias = this.abertura()?.fatias ?? [];
    const sel = new Set(this.escolhidas().filter((c) => fatias.some((f) => f.codigo === c)));
    for (let mudou = true; mudou; ) {
      mudou = false;
      const tocados = new Set(fatias.filter((f) => sel.has(f.codigo)).flatMap((f) => f.projetos));
      for (const f of fatias) {
        if (!sel.has(f.codigo) && fatiaTravada(f) && f.projetos.some((p) => tocados.has(p))) {
          sel.add(f.codigo);
          mudou = true;
        }
      }
    }
    return fatias.filter((f) => sel.has(f.codigo)).map((f) => f.codigo);
  });
  private readonly majorPorProjeto = signal<Record<string, boolean>>({});
  private readonly recusaDaApi = signal<BloqueioDaAbertura | null>(null);

  readonly fatiasSelecionadas = computed(() => {
    const escolhidas = new Set(this.codigosSelecionados());
    return (this.abertura()?.fatias ?? []).filter((f) => escolhidas.has(f.codigo));
  });

  /** Prontas livres que a pessoa ainda pode acrescentar (Fatia numa Entrega aberta não é oferecida). */
  readonly disponiveis = computed(() => {
    const escolhidas = new Set(this.codigosSelecionados());
    return (this.abertura()?.fatias ?? []).filter((f) => !escolhidas.has(f.codigo) && !f.emEntrega && !f.aLimpar);
  });

  readonly fluxos = computed<FluxoDaAbertura[]>(() => {
    const projetos = this.abertura()?.projetos ?? [];
    const fatias = this.fatiasSelecionadas();
    const major = this.majorPorProjeto();
    const tocados = projetos.filter((p) => fatias.some((f) => f.projetos.includes(p.id)));
    return ordemDosFluxos(tocados).map((projeto) => {
      const quebra = !!major[projeto.id];
      return {
        projeto,
        fatias: fatias.filter((f) => f.projetos.includes(projeto.id)),
        major: quebra,
        versaoPrevista: versaoPrevista(projeto.versaoEmProducao, quebra),
      };
    });
  });

  private readonly bloqueiosLocais = computed<BloqueioDaAbertura[]>(() => {
    const lista: BloqueioDaAbertura[] = [];
    const nomes = new Map((this.abertura()?.projetos ?? []).map((p) => [p.id, p.nome]));
    const selecionadas = new Set(this.codigosSelecionados());
    for (const fluxo of this.fluxos()) {
      for (const l of this.abertura()?.avisos.limpezasPendentes.filter((x) => x.projetoId === fluxo.projeto.id) ?? []) {
        for (const item of l.itens.filter((i) => i.bloqueia && !selecionadas.has(i.codigo))) {
          lista.push({
            codigo: 'entrega.projeto-com-limpeza-pendente',
            mensagem: `A limpeza ${item.codigo} da Fatia ${item.fatia} (sem flag) ainda não foi feita em ${nomes.get(l.projetoId)}; conclua-a antes de abrir uma Entrega nova.`,
            falta: `limpeza pendente em ${nomes.get(l.projetoId)} (${item.codigo})`,
          });
        }
      }
    }
    // E6.7: Projeto em rollback e Fatia a limpar (a API só os informa com Features:E6; a recusa dela é 409 com os mesmos códigos).
    for (const fluxo of this.fluxos().filter((x) => x.projeto.emRollback)) {
      lista.push({
        codigo: 'entrega.projeto-em-rollback',
        mensagem: `O Projeto ${fluxo.projeto.nome} está em rollback: espere o rollback terminar (ou reexecute, se falhou) antes de abrir uma Entrega.`,
        falta: `${fluxo.projeto.nome} está em rollback: espere o rollback terminar (ou reexecute, se falhou)`,
      });
    }
    for (const f of this.fatiasSelecionadas().filter((x) => x.aLimpar)) {
      lista.push({
        codigo: 'entrega.fatia-a-limpar',
        mensagem: `A Fatia ${f.codigo} foi cancelada com destino reverter e a limpeza dela ainda não terminou.`,
        falta: `a Fatia ${f.codigo} foi cancelada e a limpeza dela ainda não terminou`,
      });
    }
    for (const f of this.fatiasSelecionadas().filter((x) => x.emEntrega)) {
      lista.push({ codigo: 'entrega.fatia-em-entrega', mensagem: `A Fatia ${f.codigo} já está numa Entrega aberta.`, falta: `a Fatia ${f.codigo} já está numa Entrega aberta` });
    }
    return lista;
  });

  /** Bloqueios que a tela já enxerga mais o que a API recusou (dependência ausente, main vermelha… só ela sabe). */
  readonly bloqueios = computed<BloqueioDaAbertura[]>(() => {
    const locais = this.bloqueiosLocais();
    const recusa = this.recusaDaApi();
    return recusa && !locais.some((b) => b.codigo === recusa.codigo) ? [...locais, recusa] : locais;
  });

  /** Avisos que não desativam o botão: dependência ainda não publicada (Fatia e Projeto). */
  readonly avisosSemBloqueio = computed<{ codigo: string; texto: string }[]>(() => {
    const a = this.abertura();
    if (!a) return [];
    const escolhidas = new Set(this.codigosSelecionados());
    const lista = a.avisos.dependenciaNaoPublicada
      .filter((d) => escolhidas.has(d.fatia))
      .map((d) => ({
        codigo: 'dependencia-nao-publicada',
        texto: `${d.fatia} depende da ${d.dependencia}, que está na main mas ainda não foi publicada em produção. Pode abrir: um Fluxo pode estar em QA enquanto o outro está em HML.`,
      }));
    const noFluxo = new Set(this.fluxos().map((f) => f.projeto.id));
    for (const fluxo of this.fluxos()) {
      for (const dep of fluxo.projeto.dependeDe.filter((d) => !noFluxo.has(d))) {
        const projeto = a.projetos.find((p) => p.id === dep);
        const pendentes = a.fatias.filter((f) => f.projetos.includes(dep) && !escolhidas.has(f.codigo));
        if (projeto && pendentes.length) {
          lista.push({
            codigo: 'projeto-depende-de-nao-publicado',
            texto: `${fluxo.projeto.nome} depende de ${projeto.nome}, que tem Fatias ainda não publicadas fora desta Entrega (${pendentes.map((f) => f.codigo).join(', ')}).`,
          });
        }
      }
    }
    return lista;
  });

  /** O código da Fatia escolhida já está em produção no Projeto: a pessoa lê isso antes de confirmar. */
  readonly jaEmProducao = computed(() => {
    const escolhidas = new Set(this.codigosSelecionados());
    return (this.abertura()?.avisos.jaEmProducao ?? []).filter((x) => escolhidas.has(x.fatia));
  });

  /** "Vão junto, com o flag desligado": Prontas do mesmo Projeto que a seleção leva sem ter sido escolhidas. */
  readonly vaoJunto = computed(() => {
    const a = this.abertura();
    if (!a) return [];
    const escolhidas = new Set(this.codigosSelecionados());
    const nomes = new Map(a.projetos.map((p) => [p.id, p.nome]));
    const vistos = new Set<string>();
    const lista: { codigo: string; titulo: string; flag: boolean; projeto: string }[] = [];
    for (const v of a.avisos.vaoJunto.filter((x) => escolhidas.has(x.fatia))) {
      for (const f of v.arrasta.filter((x) => !escolhidas.has(x.codigo) && !vistos.has(x.codigo))) {
        vistos.add(f.codigo);
        lista.push({ codigo: f.codigo, titulo: f.titulo, flag: f.flag, projeto: nomes.get(v.projetoId) ?? '' });
      }
    }
    return lista;
  });

  /** "Limpezas pendentes do Projeto": as dos Projetos da seleção; só avisam (a que bloqueia também vira bloqueio do botão). */
  readonly limpezas = computed(() => {
    const a = this.abertura();
    const noFluxo = new Set(this.fluxos().map((f) => f.projeto.id));
    return (a?.avisos.limpezasPendentes ?? [])
      .filter((l) => noFluxo.has(l.projetoId))
      .flatMap((l) => l.itens.map((i) => limpezaDoProjeto(a?.projetos.find((p) => p.id === l.projetoId)?.nome ?? '', i)));
  });

  readonly faltas = computed(() => {
    const f: string[] = [];
    const nome = this.nome().trim();
    if (!nome) f.push('dê um nome à Entrega');
    else if (nome.length > NOME_MAXIMO) f.push(`dê um nome de até ${NOME_MAXIMO} caracteres à Entrega`);
    if (!this.fatiasSelecionadas().length) f.push('escolha ao menos uma Fatia');
    else if (!this.fluxos().length) f.push(`a Fatia ${this.fatiasSelecionadas()[0].codigo} não toca nenhum Projeto ativo da Aplicação`);
    if (this.abertura() && !this.abertura()!.permissoes.podeAbrir) f.push(SEM_PERMISSAO);
    f.push(...this.bloqueios().map((b) => b.falta));
    return f;
  });

  /** Códigos travados na seleção atual, pra tela. */
  readonly travadas = computed(() => this.fatiasSelecionadas().filter((f) => this.estaTravada(f)).map((f) => f.codigo));

  /** Travada: sem flag e algum Projeto dela é tocado por outra Fatia da seleção (uma sem flag escolhida sozinha pode sair). */
  estaTravada(f: FatiaDaAbertura): boolean {
    if (!fatiaTravada(f)) return false;
    if (this.semParametro() && this.codigosSelecionados().includes(f.codigo)) return true;
    const sel = new Set(this.codigosSelecionados());
    return (this.abertura()?.fatias ?? []).some((o) => o.codigo !== f.codigo && sel.has(o.codigo) && o.projetos.some((p) => f.projetos.includes(p)));
  }

  /** `aplicacao` nula = a primeira da lista. `fatias` são os códigos de `?fatias=`. */
  async iniciar(aplicacao: string | null, fatias: string[]): Promise<void> {
    await this.carregarAplicacoes();
    const id = aplicacao ?? this.aplicacoes()[0]?.id ?? null;
    this.aplicacaoId.set(id);
    await this.carregar(id, fatias);
  }

  /** Outra Aplicação: nova Abertura, seleção recomeça (só as sem flag). */
  async trocarAplicacao(id: string): Promise<void> {
    this.aplicacaoId.set(id);
    await this.carregar(id, []);
  }

  tentarDeNovo(): Promise<void> {
    return this.carregar(this.aplicacaoId(), this.ultimasPedidas);
  }

  definirNome(nome: string): void {
    this.nome.set(nome);
    this.mudouASelecao();
  }

  remover(codigo: string): void {
    const f = this.abertura()?.fatias.find((x) => x.codigo === codigo);
    if (!f || this.estaTravada(f)) return;
    this.escolhidas.update((l) => l.filter((c) => c !== codigo));
    this.mudouASelecao();
  }

  adicionar(codigo: string): void {
    if (!this.disponiveis().some((f) => f.codigo === codigo)) return;
    this.escolhidas.update((l) => [...l, codigo]);
    this.mudouASelecao();
  }

  alternarMajor(projetoId: string): void {
    this.majorPorProjeto.update((m) => ({ ...m, [projetoId]: !m[projetoId] }));
    this.mudouASelecao();
  }

  /** Projetos da seleção que voltaram por rollback sem nada publicado depois: abrir pede a confirmação da correção. */
  readonly rollbacksNoAr = computed(() => this.fluxos().map((f) => f.projeto).filter((p) => !!p.rollbackRevertido));

  /** Devolve o id da Entrega aberta, ou `null` (com falta, ou recusada: a mensagem fica em `erroDeDominio`, o formulário intacto). */
  async abrir(rollbackConfirmado = false): Promise<string | null> {
    const aplicacao = this.aplicacaoId();
    if (!aplicacao || this.faltas().length || this.enviando() || this.carregando()) return null;
    this.enviando.set(true);
    this.erroDeDominio.set(null);
    this.abriuSemId.set(false);
    try {
      return await this.api.abrir(aplicacao, {
        nome: this.nome().trim(),
        ...(rollbackConfirmado && { rollbackConfirmado }),
        fluxos: this.fluxos().map((f) => ({
          projetoId: f.projeto.id,
          tipoMudanca: f.major ? 'major' : 'minor',
          fatias: f.fatias.map((x) => x.codigo),
        })),
      });
    } catch (e) {
      if (e instanceof AberturaSemLocalizacao) {
        this.abriuSemId.set(true);
        return null;
      }
      const recusa = errosDaResposta(e)[0];
      this.erroDeDominio.set(recusa?.message ?? MENSAGEM_GENERICA);
      // O rollback terminou com a tela aberta: relê só os dados (a seleção fica), para o próximo clique pedir a confirmação.
      if (recusa?.code === 'entrega.rollback-sem-confirmacao') this.abertura.set(await this.api.obter(aplicacao));
      if (recusa && FALTA_DA_RECUSA[recusa.code]) {
        this.recusaDaApi.set({ codigo: recusa.code, mensagem: recusa.message, falta: FALTA_DA_RECUSA[recusa.code] });
      }
      return null;
    } finally {
      this.enviando.set(false);
    }
  }

  private async carregarAplicacoes(): Promise<void> {
    if (this.aplicacoes().length) return;
    try {
      const pagina = await this.aplicacoesApi.listar({ sort: 'nome', order: 'asc' }, { pagina: 1, tamanho: 100 });
      this.aplicacoes.set(pagina.itens.filter((a) => a.ativa !== false && a.id).map((a) => ({ id: a.id!, nome: a.nome ?? '' })));
    } catch {
      this.aplicacoes.set([]);
    }
  }

  private async carregar(id: string | null, pedidas: string[]): Promise<void> {
    this.ultimasPedidas = pedidas;
    const chamada = ++this.chamadaDeCarga;
    const velha = () => chamada !== this.chamadaDeCarga || id !== this.aplicacaoId();
    this.erro.set(null);
    this.recusaDaApi.set(null);
    this.erroDeDominio.set(null);
    this.majorPorProjeto.set({});
    if (!id) {
      this.abertura.set(null);
      this.erro.set('nao-encontrada');
      return;
    }
    this.carregando.set(true);
    try {
      const a = await this.api.obter(id);
      if (velha()) return;
      this.abertura.set(a);
      const canonico = new Map(a.fatias.map((f) => [f.codigo.toLowerCase(), f.codigo]));
      this.ignoradas.set(pedidas.filter((c) => !canonico.has(c.toLowerCase())));
      const pedidasValidas = new Set(pedidas.flatMap((c) => canonico.get(c.toLowerCase()) ?? []));
      this.semParametro.set(pedidas.length === 0);
      this.escolhidas.set(pedidas.length === 0 ? a.fatias.filter((f) => fatiaTravada(f)).map((f) => f.codigo) : [...pedidasValidas]);
    } catch (e) {
      if (velha()) return;
      this.abertura.set(null);
      this.erro.set(e instanceof HttpErrorResponse && e.status === 404 ? 'nao-encontrada' : 'falha');
    } finally {
      if (!velha()) this.carregando.set(false);
    }
  }

  private mudouASelecao(): void {
    this.recusaDaApi.set(null);
    this.erroDeDominio.set(null);
  }
}
