import { Injectable, computed, inject, signal } from '@angular/core';
import { codigoDoErro } from '../../core/http/erro-api';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service';
import type { AvisoDeHotfixPedido, DecisaoDeHotfix, HotfixPedido } from './hotfixes-pedidos.tipos';

/** Erros que dizem que o pedido mudou de estado por baixo: a lista é lida de novo. */
const MUDOU_O_ESTADO = new Set(['hotfix.sem-mr-aberta', 'hotfix.sem-mr-fechada', 'hotfix.ci-nao-verde', 'hotfix.decisao-em-andamento', 'hotfix.nao-encontrado']);
/** Identifica o pedido na tela: a issue só é única dentro da Aplicação. */
export const chaveDoHotfix = (h: HotfixPedido) => `${h.aplicacao.id}#${h.issue}`;
const chave = chaveDoHotfix;

/** Domínio do bloco "Hotfixes pedidos" (E3c): pedidos lidos, estados da leitura e as decisões sobre a MR (aprovar, reprovar, reabrir). */
@Injectable({ providedIn: 'root' })
export class HotfixesPedidosService {
  private readonly api = inject(HotfixesPedidosApiService);

  private readonly itens$ = signal<HotfixPedido[] | null>(null);
  private readonly avisos$ = signal<AvisoDeHotfixPedido[]>([]);
  private readonly emCarga = signal(false);
  private readonly falhou$ = signal(false);
  private readonly decidindo$ = signal<ReadonlySet<string>>(new Set());
  private readonly erroEm$ = signal<string | null>(null);
  private readonly erro$ = signal<string | null>(null);

  readonly itens = computed(() => this.itens$() ?? []);
  readonly avisos = this.avisos$.asReadonly();
  readonly carregando = this.emCarga.asReadonly();
  /** A última leitura falhou; é diferente de vazio. */
  readonly falhou = this.falhou$.asReadonly();
  readonly vazio = computed(() => this.itens$() !== null && this.itens$()!.length === 0);
  /** Chaves (`chaveDoHotfix`) dos pedidos com decisão a caminho. */
  readonly decidindo = this.decidindo$.asReadonly();
  /** Pedido em que a última decisão falhou. */
  readonly erroEm = this.erroEm$.asReadonly();
  /** Código do erro da última decisão (a mensagem é da page); `null` depois de uma decisão aceita. */
  readonly erroDaDecisao = this.erro$.asReadonly();

  reiniciar(): void {
    this.itens$.set(null);
    this.avisos$.set([]);
    this.falhou$.set(false);
    this.erro$.set(null);
  }

  async carregar(): Promise<void> {
    this.emCarga.set(true);
    this.falhou$.set(false);
    try {
      const lista = await this.api.listar();
      this.itens$.set(lista.itens);
      this.avisos$.set(lista.avisos);
    } catch {
      this.falhou$.set(true);
    } finally {
      this.emCarga.set(false);
    }
  }

  /** Há uma decisão deste pedido a caminho. */
  ocupado(h: HotfixPedido): boolean {
    return this.decidindo$().has(chave(h));
  }

  limparErro(): void {
    this.erro$.set(null);
    this.erroEm$.set(null);
  }

  /** `texto`: motivo da autoaprovação (aprovar) ou comentário (reprovar). Devolve se a API aceitou (202). Uma decisão por pedido de cada vez. */
  async decidir(h: HotfixPedido, decisao: DecisaoDeHotfix, texto: string | null): Promise<boolean> {
    if (this.ocupado(h)) return false;
    this.erro$.set(null);
    this.erroEm$.set(null);
    this.decidindo$.update((s) => new Set(s).add(chave(h)));
    try {
      if (decisao === 'aprovar') await this.api.aprovar(h.aplicacao.id, h.issue, texto);
      else if (decisao === 'reprovar') await this.api.reprovar(h.aplicacao.id, h.issue, texto ?? '');
      else await this.api.reabrir(h.aplicacao.id, h.issue);
    } catch (erro) {
      const codigo = codigoDoErro(erro) ?? 'desconhecido';
      this.erro$.set(codigo);
      this.erroEm$.set(chave(h));
      this.liberar(h);
      if (MUDOU_O_ESTADO.has(codigo)) await this.carregar();
      return false;
    }
    // Aceita (202): solta o pedido já; a lista nova (com `decisaoEmAndamento`) é que o mantém travado.
    this.liberar(h);
    await this.carregar();
    return true;
  }

  private liberar(h: HotfixPedido): void {
    this.decidindo$.update((s) => {
      const novo = new Set(s);
      novo.delete(chave(h));
      return novo;
    });
  }
}
