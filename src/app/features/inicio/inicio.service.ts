import { Injectable, Injector, inject, signal } from '@angular/core';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { AguardandoApiService } from '../aguardando/aguardando-api.service';
import type { ItemDaCaixa } from '../aguardando/aguardando.tipos';
import { ListaDeEntregasApiService } from '../entregas/lista-entregas-api.service';
import type { EntregaNaLista } from '../entregas/lista-entregas.tipos';

const NA_TELA = { pagina: 1, tamanho: 5 };

/**
 * Domínio da tela Início (ADR-0005): o resumo do que a pessoa tem a fazer e do que está em andamento. Cada bloco só lê com a
 * feature da tela de origem ligada; `null` = o bloco não aparece. A falha de um bloco não derruba os outros.
 */
@Injectable({ providedIn: 'root' })
export class InicioService {
  private readonly injector = inject(Injector);
  private readonly flags = inject(FeatureFlagsService);

  readonly comAguardando = this.flags.isEnabled('E3b');
  readonly comEntregas = this.flags.isEnabled('E1c') && this.flags.isEnabled('E1b');

  private readonly itens = signal<ItemDaCaixa[] | null>(null);
  private readonly abertas = signal<EntregaNaLista[] | null>(null);
  private readonly falhou = signal(false);
  readonly pendencias = this.itens.asReadonly();
  readonly entregas = this.abertas.asReadonly();
  readonly erro = this.falhou.asReadonly();

  async carregar(): Promise<void> {
    this.falhou.set(false);
    this.itens.set(null);
    this.abertas.set(null);
    await Promise.all([
      this.comAguardando ? this.ler(async () => this.itens.set((await this.injector.get(AguardandoApiService).listar(NA_TELA)).itens)) : null,
      this.comEntregas ? this.ler(async () => this.abertas.set((await this.injector.get(ListaDeEntregasApiService).listar('abertas', NA_TELA)).itens)) : null,
    ]);
  }

  private async ler(acao: () => Promise<void>): Promise<void> {
    try {
      await acao();
    } catch {
      this.falhou.set(true);
    }
  }
}
