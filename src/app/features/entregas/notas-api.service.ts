import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { components } from '../../core/api/esteira-api';
import type { NotasDoFluxo } from './notas.tipos';

const ENTREGAS = '/api/v1/entregas';
type EditarNotaRequest = components['schemas']['EditarNotaRequest'];

/** Camada API das Notas de entrega (E5): só HttpClient e URL. A API omite campo nulo; aqui ausente vira `null`. */
@Injectable({ providedIn: 'root' })
export class NotasApiService {
  private readonly http = inject(HttpClient);

  async obter(entregaId: string, fluxoId: string): Promise<NotasDoFluxo> {
    const corpo = await firstValueFrom(this.http.get<components['schemas']['NotasDoFluxoDto']>(urlBase(entregaId, fluxoId)));
    return {
      estado: corpo.estado,
      notas: (corpo.notas ?? []).map((n) => ({ ...n, editadaPor: n.editadaPor ?? null, editadaEm: n.editadaEm ?? null, versao: Number(n.versao) })),
      mudancasTecnicas: corpo.mudancasTecnicas
        ? {
            ...corpo.mudancasTecnicas,
            endpoints: (corpo.mudancasTecnicas.endpoints ?? []).map((e) => ({ ...e, resumo: e.resumo ?? null })),
            rotas: corpo.mudancasTecnicas.rotas ?? [],
            screenshots: corpo.mudancasTecnicas.screenshots ?? [],
          }
        : null,
      permissoes: corpo.permissoes,
    };
  }

  async gerar(entregaId: string, fluxoId: string): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${urlBase(entregaId, fluxoId)}/gerar`, null));
  }

  async editar(entregaId: string, fluxoId: string, codigoFatia: string, texto: string, versao: number): Promise<void> {
    const corpo: EditarNotaRequest = { texto, versao };
    await firstValueFrom(this.http.put<void>(`${urlBase(entregaId, fluxoId)}/${encodeURIComponent(codigoFatia)}`, corpo));
  }

  async regenerar(entregaId: string, fluxoId: string, codigoFatia: string): Promise<void> {
    await firstValueFrom(this.http.post<void>(`${urlBase(entregaId, fluxoId)}/${encodeURIComponent(codigoFatia)}/regenerar`, null));
  }

}

function urlBase(entregaId: string, fluxoId: string): string {
  return `${ENTREGAS}/${encodeURIComponent(entregaId)}/fluxos/${encodeURIComponent(fluxoId)}/notas`;
}
