import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PainelDeEntregas } from './painel-entregas.tipos';

/** Camada API do painel de indicadores (X2, ADR-0005): só HttpClient e URL. O painel não pagina (ADR-0002). */
@Injectable({ providedIn: 'root' })
export class PainelDeEntregasApiService {
  private readonly http = inject(HttpClient);

  /** `aplicacaoId` repete por Aplicação; sem nenhuma, vale tudo o que a pessoa vê. */
  obter(aplicacaoIds: string[] = []): Promise<PainelDeEntregas> {
    let params = new HttpParams();
    for (const id of aplicacaoIds) params = params.append('aplicacaoId', id);
    return firstValueFrom(this.http.get<PainelDeEntregas>('/api/v1/entregas/painel', { params }));
  }
}
