import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { components } from '../../core/api/esteira-api';

export type Execucao = components['schemas']['ExecucaoDto'];

/** Alvo: a pipeline de uma Etapa (`etapa`) ou do flag de uma Fatia em produção (`fatia`). */
export interface AlvoDaExecucao {
  entregaId: string;
  fluxoId: string;
  etapa?: string;
  fatia?: string;
}

const url = (a: AlvoDaExecucao) => `/api/v1/entregas/${encodeURIComponent(a.entregaId)}/fluxos/${encodeURIComponent(a.fluxoId)}/execucao`;
const params = (a: AlvoDaExecucao) => (a.fatia ? new HttpParams().set('fatia', a.fatia) : new HttpParams().set('etapa', a.etapa ?? ''));

/** Camada API do acompanhamento de uma execução: só HttpClient e URL. */
@Injectable({ providedIn: 'root' })
export class ExecucaoApiService {
  private readonly http = inject(HttpClient);

  obter(alvo: AlvoDaExecucao): Promise<Execucao> {
    return firstValueFrom(this.http.get<Execucao>(url(alvo), { params: params(alvo) }));
  }

  registrarDeNovo(alvo: AlvoDaExecucao): Promise<unknown> {
    return firstValueFrom(this.http.post(`${url(alvo)}/registrar`, null, { params: params(alvo) }));
  }
}
