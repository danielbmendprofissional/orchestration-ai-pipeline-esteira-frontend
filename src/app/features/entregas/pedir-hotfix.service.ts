import { Injectable, computed, inject, signal } from '@angular/core';
import { codigoDoErro } from '../../core/http/erro-api';
import { AplicacoesApiService } from '../aplicacoes/aplicacoes-api.service';
import { AberturaApiService } from './abertura-api.service';
import type { Abertura } from './abertura.tipos';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';
import type { HotfixPedidoCriado } from './hotfixes-pedidos.tipos';
import { mensagemDoPedidoDeHotfix, versaoDoPatch, type ExecutorDoHotfix } from './pedir-hotfix.apresentacao';

/** Domínio da tela Pedir hotfix (E3c): Aplicação, Projeto, motivo e executor; a API confere tudo de novo. Provido pela page. */
@Injectable()
export class PedirHotfixService {
  private readonly abertura$ = inject(AberturaApiService);
  private readonly aplicacoesApi = inject(AplicacoesApiService);
  private readonly api = inject(HotfixesPedidosApiService);

  readonly aplicacoes = signal<{ id: string; nome: string }[]>([]);
  readonly aplicacaoId = signal<string | null>(null);
  private readonly dados = signal<Abertura | null>(null);
  readonly projetoId = signal<string | null>(null);
  readonly motivo = signal('');
  readonly executor = signal<ExecutorDoHotfix>('agente');
  readonly carregando = signal(false);
  readonly falhou = signal(false);
  readonly enviando = signal(false);
  readonly erro = signal<string | null>(null);
  /** Pedido criado: troca o formulário pelo resultado. */
  readonly criado = signal<HotfixPedidoCriado | null>(null);

  readonly projetos = computed(() => this.dados()?.projetos ?? []);
  readonly projeto = computed(() => this.projetos().find((p) => p.id === this.projetoId()) ?? null);
  readonly podePedir = computed(() => this.dados()?.permissoes.podeAbrir ?? false);
  readonly semPermissao = computed(() => this.dados() !== null && !this.podePedir());
  readonly versaoEmProducao = computed(() => this.projeto()?.versaoEmProducao ?? null);
  /** O que está em produção: depois de um rollback difere da maior versão, que segue valendo para a próxima. */
  readonly versaoNoAr = computed(() => this.projeto()?.versaoNoAr ?? this.versaoEmProducao());
  readonly versaoPrevista = computed(() => versaoDoPatch(this.versaoEmProducao()));
  readonly nomeDaAplicacao = computed(() => this.aplicacoes().find((a) => a.id === this.aplicacaoId())?.nome ?? '');
  readonly falta = computed(() => {
    if (!this.projetoId()) return 'escolha o Projeto';
    return this.motivo().trim() ? null : 'informe o motivo do hotfix';
  });
  readonly podeEnviar = computed(() => this.podePedir() && !this.falta() && !this.enviando() && !this.carregando());

  async iniciar(): Promise<void> {
    this.carregando.set(true);
    this.falhou.set(false);
    try {
      if (!this.aplicacoes().length) {
        const pagina = await this.aplicacoesApi.listar({ sort: 'nome', order: 'asc' }, { pagina: 1, tamanho: 100 });
        this.aplicacoes.set(pagina.itens.filter((a) => a.ativa !== false && a.id).map((a) => ({ id: a.id!, nome: a.nome ?? '' })));
      }
      const id = this.aplicacaoId() ?? this.aplicacoes()[0]?.id ?? null;
      this.aplicacaoId.set(id);
      await this.carregarAplicacao(id);
    } catch {
      this.falhou.set(true);
    } finally {
      this.carregando.set(false);
    }
  }

  async trocarAplicacao(id: string): Promise<void> {
    this.aplicacaoId.set(id);
    this.carregando.set(true);
    this.falhou.set(false);
    try {
      await this.carregarAplicacao(id);
    } catch {
      this.falhou.set(true);
    } finally {
      this.carregando.set(false);
    }
  }

  /** Devolve se o pedido foi criado; a recusa fica em `erro` e o formulário intacto. */
  async pedir(): Promise<boolean> {
    const aplicacao = this.aplicacaoId();
    if (!aplicacao || !this.podeEnviar()) return false;
    this.enviando.set(true);
    this.erro.set(null);
    try {
      this.criado.set(await this.api.pedir(aplicacao, { projetoId: this.projetoId(), motivo: this.motivo().trim(), executor: this.executor() }));
      return true;
    } catch (e) {
      this.erro.set(mensagemDoPedidoDeHotfix(codigoDoErro(e)));
      return false;
    } finally {
      this.enviando.set(false);
    }
  }

  private async carregarAplicacao(id: string | null): Promise<void> {
    this.dados.set(null);
    this.projetoId.set(null);
    this.erro.set(null);
    if (!id) return;
    const dados = await this.abertura$.obter(id);
    if (id !== this.aplicacaoId()) return;
    this.dados.set(dados);
    this.projetoId.set(dados.projetos[0]?.id ?? null);
  }
}
