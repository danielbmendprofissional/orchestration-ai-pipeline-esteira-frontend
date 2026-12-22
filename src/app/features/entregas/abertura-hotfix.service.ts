import { Injectable, computed, inject, signal } from '@angular/core';
import { codigoDoErro } from '../../core/http/erro-api';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';
import { MUDOU_O_PEDIDO_NA_ABERTURA, mensagemDaAberturaDeHotfix } from './hotfixes-pedidos.apresentacao';
import type { HotfixPedido } from './hotfixes-pedidos.tipos';

/** Abertura da Entrega de hotfix (E3c): pedidos Prontos da Aplicação, escolha de um e o POST que abre. Uma instância por página. */
@Injectable()
export class AberturaDeHotfixService {
  private readonly api = inject(HotfixesPedidosApiService);

  readonly aplicacaoId = signal<string | null>(null);
  private readonly itens = signal<HotfixPedido[] | null>(null);
  private readonly avisosTodos = signal<{ aplicacao: { id: string }; mensagem: string; codigo: string }[]>([]);
  private readonly issue = signal<number | string | null>(null);
  readonly carregando = signal(false);
  readonly falhou = signal(false);
  readonly enviando = signal(false);
  /** Mensagem da última tentativa de abrir; some na tentativa seguinte. */
  readonly erro = signal<string | null>(null);

  readonly prontos = computed(() =>
    (this.itens() ?? []).filter((h) => h.aplicacao.id === this.aplicacaoId() && h.estado === 'pronto-para-entrega' && h.permissoes.podeAbrirEntrega && !h.entregaId));
  readonly avisos = computed(() => this.avisosTodos().filter((a) => a.aplicacao.id === this.aplicacaoId()));
  readonly escolhido = computed(() => this.prontos().find((h) => Number(h.issue) === Number(this.issue())) ?? null);
  /** Leitura feita e sem pedido Pronto (diferente de falha). */
  readonly vazio = computed(() => this.itens() !== null && !this.falhou() && this.prontos().length === 0);

  async carregar(): Promise<void> {
    this.carregando.set(true);
    this.falhou.set(false);
    try {
      const lista = await this.api.listar();
      this.itens.set(lista.itens);
      this.avisosTodos.set(lista.avisos);
    } catch {
      this.falhou.set(true);
    } finally {
      this.carregando.set(false);
    }
  }

  escolher(issue: number | string | null): void {
    this.issue.set(issue);
    this.erro.set(null);
  }

  /** Devolve o id da Entrega aberta; `null` sem escolha ou se a API recusou (a escolha fica). */
  async abrir(): Promise<string | null> {
    const h = this.escolhido();
    const aplicacao = this.aplicacaoId();
    if (!h || !aplicacao || this.enviando()) return null;
    this.erro.set(null);
    this.enviando.set(true);
    try {
      return await this.api.abrirEntrega(aplicacao, h.issue);
    } catch (e) {
      const codigo = codigoDoErro(e);
      this.erro.set(mensagemDaAberturaDeHotfix(codigo));
      if (codigo && MUDOU_O_PEDIDO_NA_ABERTURA.has(codigo)) await this.carregar();
      return null;
    } finally {
      this.enviando.set(false);
    }
  }
}
