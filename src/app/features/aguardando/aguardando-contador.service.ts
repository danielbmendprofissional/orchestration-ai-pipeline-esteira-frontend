import { Injectable, inject, signal } from '@angular/core';
import { Subscription, debounceTime, filter } from 'rxjs';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import { AguardandoApiService } from './aguardando-api.service';

export const INTERVALO_DA_CONTAGEM_MS = 60_000;
export const DEBOUNCE_DA_CAIXA_MS = 1000;
export const EVENTOS_DA_CAIXA: readonly string[] = ['entrega.atualizada', 'fatias.mudaram', 'recarga'];

/**
 * Contador de decisões do item de menu (E3b). Atualiza com `entrega.atualizada`, `fatias.mudaram` e `recarga` do SSE
 * (uma consulta por rajada) e, com o SSE fora do ar, a cada 60 s. Falha mantém o último valor: o contador não derruba o shell.
 */
@Injectable({ providedIn: 'root' })
export class AguardandoContadorService {
  private readonly api = inject(AguardandoApiService);
  private readonly tempoReal = inject(TempoRealService);
  private readonly decisoes$ = signal(0);
  private assinatura: Subscription | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly decisoes = this.decisoes$.asReadonly();

  async iniciar(): Promise<void> {
    if (!this.assinatura) {
      this.assinatura = this.tempoReal.eventos
        .pipe(filter((e) => EVENTOS_DA_CAIXA.includes(e.tipo)), debounceTime(DEBOUNCE_DA_CAIXA_MS))
        .subscribe(() => void this.atualizar());
      this.timer = setInterval(() => {
        if (this.tempoReal.estado() !== 'ao-vivo') void this.atualizar();
      }, INTERVALO_DA_CONTAGEM_MS);
      this.tempoReal.iniciar();
    }
    await this.atualizar();
  }

  parar(): void {
    this.assinatura?.unsubscribe();
    this.assinatura = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async atualizar(): Promise<void> {
    try {
      this.decisoes$.set((await this.api.contagem()).decisoes);
    } catch {
      // mantém o último valor
    }
  }
}
