import { Injectable, computed, signal } from '@angular/core';

/** Conta o que está em andamento (chamadas à API e troca de tela) para o indicador global. */
@Injectable({ providedIn: 'root' })
export class CarregandoService {
  private readonly pendentes = signal(0);
  private readonly navegando = signal(false);

  readonly ocupado = computed(() => this.navegando() || this.pendentes() > 0);

  comecar(): void {
    this.pendentes.update((n) => n + 1);
  }

  terminar(): void {
    this.pendentes.update((n) => Math.max(0, n - 1));
  }

  navegacao(emAndamento: boolean): void {
    this.navegando.set(emAndamento);
  }
}
