import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { components } from '../../core/api/esteira-api';

type DesligarRequest = components['schemas']['DesligarRequest'];

/** Camada API do flag de produção por Fatia (E7c): só HttpClient e URL. Ambas respondem 202; a tela recarrega a Entrega. */
@Injectable({ providedIn: 'root' })
export class LiberacaoApiService {
  private readonly http = inject(HttpClient);

  /** Desliga o flag da Fatia em produção; motivo obrigatório. */
  async desligarFlag(aplicacaoId: string, codigoFatia: string, motivo: string, projetoId: string | null = null): Promise<void> {
    const corpo: DesligarRequest = projetoId ? { motivo, projetoId } : { motivo };
    await firstValueFrom(this.http.post<unknown>(`${urlBase(aplicacaoId, codigoFatia)}/desligar`, corpo));
  }

  /** Reaplica o flag da Fatia (estado `falhou` ou `divergente`). */
  async reaplicarFlag(aplicacaoId: string, codigoFatia: string): Promise<void> {
    await firstValueFrom(this.http.post<unknown>(`${urlBase(aplicacaoId, codigoFatia)}/reaplicar`, null));
  }
}

function urlBase(aplicacaoId: string, codigoFatia: string): string {
  return `/api/v1/aplicacoes/${encodeURIComponent(aplicacaoId)}/fatias/${encodeURIComponent(codigoFatia)}/flag`;
}
