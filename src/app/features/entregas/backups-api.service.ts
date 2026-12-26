import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { BackupDaEntrega } from './backups.tipos';

/** Camada API dos backups pré-publicação (X4): só HttpClient e URL. A API omite campo nulo; aqui ausente vira `null`. */
@Injectable({ providedIn: 'root' })
export class BackupsApiService {
  private readonly http = inject(HttpClient);

  async listar(entregaId: string): Promise<BackupDaEntrega[]> {
    const corpo = await firstValueFrom(this.http.get<BackupDaEntrega[]>(`/api/v1/entregas/${encodeURIComponent(entregaId)}/backups`));
    return corpo.map((b) => ({ ...b, versao: b.versao ?? null }));
  }
}
