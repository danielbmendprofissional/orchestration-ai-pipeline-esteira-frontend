import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription, debounceTime, filter } from 'rxjs';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import { BackupsApiService } from './backups-api.service';
import type { BackupDaEntrega } from './backups.tipos';
import { DEBOUNCE_ENTREGA_MS } from './entregas.service';

export const FLAG_BACKUPS = 'X4';
const FALHA_DE_LEITURA = 'Não foi possível carregar os backups.';

/**
 * Backups pré-publicação da Entrega em tela (X4), atrás de `Features:X4` (ausente = desligado: não chama a API).
 * Relê uma vez por rajada de `entrega.atualizada` do id em tela e em toda `recarga`.
 */
@Injectable({ providedIn: 'root' })
export class BackupsDaEntregaService {
  private readonly api = inject(BackupsApiService);
  private readonly tempoReal = inject(TempoRealService);
  private readonly flags = inject(FeatureFlagsService);

  private readonly itens$ = signal<BackupDaEntrega[] | null>(null);
  private readonly carregando$ = signal(false);
  private readonly erro$ = signal<string | null>(null);

  private alvo: string | null = null;
  private consulta = 0;
  private assinatura: Subscription | null = null;

  readonly habilitado = computed(() => this.flags.isEnabled(FLAG_BACKUPS));
  /** `null` enquanto não há leitura boa. */
  readonly itens = this.itens$.asReadonly();
  readonly carregando = this.carregando$.asReadonly();
  readonly erro = this.erro$.asReadonly();

  async abrir(entregaId: string): Promise<void> {
    this.fechar();
    if (!this.habilitado()) return;
    this.alvo = entregaId;
    this.assinatura = this.tempoReal.eventos
      .pipe(
        filter((e) => e.tipo === 'recarga' || (e.tipo === 'entrega.atualizada' && e.entregaId === this.alvo)),
        debounceTime(DEBOUNCE_ENTREGA_MS),
      )
      .subscribe(() => void this.carregar(false));
    await this.carregar(true);
  }

  fechar(): void {
    this.assinatura?.unsubscribe();
    this.assinatura = null;
    this.alvo = null;
    this.consulta++;
    this.itens$.set(null);
    this.carregando$.set(false);
    this.erro$.set(null);
  }

  tentarDeNovo(): Promise<void> {
    return this.carregar(true);
  }

  private async carregar(comIndicador: boolean): Promise<void> {
    const alvo = this.alvo;
    if (!alvo) return;
    const minha = ++this.consulta;
    if (comIndicador) {
      this.carregando$.set(true);
      this.erro$.set(null);
    }
    try {
      const itens = await this.api.listar(alvo);
      if (minha !== this.consulta) return;
      this.itens$.set(itens);
      this.erro$.set(null);
    } catch {
      if (minha !== this.consulta) return;
      this.itens$.set(null);
      this.erro$.set(FALHA_DE_LEITURA);
    }
    this.carregando$.set(false);
  }
}
