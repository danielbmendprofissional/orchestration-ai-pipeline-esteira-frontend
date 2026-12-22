import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AguardandoDecisaoService } from './aguardando-decisao.service';
import { rotaDoItem } from './aguardando.apresentacao';
import { AguardandoService } from './aguardando.service';
import type { ItemDaCaixa } from './aguardando.tipos';
import type { PedidoDeDecisao } from './components/folha-de-decisao.component';

/**
 * Estado da folha de decisão (E3b.6, ADR-0005): qual item está aberto, envio, erro e o aviso "Esta decisão já foi tomada".
 * Não tem regra de papel nem de estado: quem decide é a API, pelas ações da tela de origem (`AguardandoDecisaoService`).
 * Abrir (por toque ou pelo link do e-mail) nunca decide nada.
 */
@Injectable({ providedIn: 'root' })
export class FolhaDeDecisaoService {
  private readonly caixa = inject(AguardandoService);
  private readonly decisao = inject(AguardandoDecisaoService);
  private readonly router = inject(Router);

  private readonly item$ = signal<ItemDaCaixa | null>(null);
  private readonly jaDecidida$ = signal(false);
  private readonly enviando$ = signal(false);
  private readonly erro$ = signal<string | null>(null);

  readonly item = this.item$.asReadonly();
  /** A decisão sumiu da caixa ou já foi tomada: a lista fica e este aviso aparece. */
  readonly jaDecidida = this.jaDecidida$.asReadonly();
  readonly enviando = this.enviando$.asReadonly();
  readonly erro = this.erro$.asReadonly();

  constructor() {
    // A caixa recarrega (SSE, ação de outra pessoa) com a folha aberta: se o item sumiu, a decisão já foi tomada.
    effect(() => {
      const ids = new Set([...this.caixa.decisoes(), ...this.caixa.paraCorrigir(), ...this.caixa.paraAcompanhar()].map((i) => i.id));
      const aberto = untracked(() => this.item$());
      if (aberto && !ids.has(aberto.id)) {
        this.item$.set(null);
        this.jaDecidida$.set(true);
      }
    });
  }

  /** Toque num item abaixo de 760 px. */
  abrir(item: ItemDaCaixa): void {
    this.jaDecidida$.set(false);
    this.erro$.set(null);
    this.item$.set(item);
  }

  /** `#item=<id>` do e-mail, com a caixa já lida. Id fora da caixa = já decidido. */
  abrirPorLink(id: string): void {
    const item = [...this.caixa.decisoes(), ...this.caixa.paraCorrigir(), ...this.caixa.paraAcompanhar()].find((i) => i.id === id);
    if (item) this.abrir(item);
    else if (this.caixa.falhou()) return; // sem caixa lida não dá para saber: a tela já mostra o erro de carga
    else {
      this.item$.set(null);
      this.erro$.set(null);
      this.jaDecidida$.set(true);
    }
  }

  fechar(): void {
    this.item$.set(null);
    this.jaDecidida$.set(false);
    this.erro$.set(null);
  }

  async decidir(pedido: PedidoDeDecisao): Promise<void> {
    const item = this.item$();
    if (!item || this.enviando$()) return;
    if (pedido.acao === 'abrir-entrega') {
      const rota = rotaDoItem(item);
      this.item$.set(null);
      await this.router.navigate(rota.caminho, { queryParams: rota.queryParams });
      return;
    }
    this.enviando$.set(true);
    this.erro$.set(null);
    try {
      const r = await this.decisao.decidir(item, pedido.acao, pedido.motivo);
      if (r.resultado === 'erro') {
        this.erro$.set(r.mensagem);
        return;
      }
      this.item$.set(null);
      this.jaDecidida$.set(r.resultado === 'ja-decidida');
      await this.caixa.carregar();
    } finally {
      this.enviando$.set(false);
    }
  }
}
