import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { BackupDaEntrega } from './backups.tipos';
import { ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';

/**
 * Dados falsos do build `preview`: o angular.json troca `backups-api.service.ts` por este arquivo; a superfície pública
 * é a mesma (conferida em `backups-api.service.preview.spec.ts`). Cada cenário é uma Entrega de exemplo (`/entregas/<id>`).
 */
export const CENARIOS_BACKUPS = {
  /** Três backups, um deles sem versão. */
  comBackups: ENTREGAS_DO_PREVIEW[1],
  /** Nenhum backup. */
  vazio: ENTREGAS_DO_PREVIEW[4],
  /** A primeira leitura falha; "Tentar de novo" passa. */
  erro: ENTREGAS_DO_PREVIEW[7],
} as const;

const EXEMPLOS: BackupDaEntrega[] = [
  { nome: 'valuto-20261224-183000.dump', projeto: 'valuto-api', versao: '1.4.0', feitoEm: '2026-12-24T18:30:00Z' },
  { nome: 'valuto-20261218-141500.dump', projeto: 'valuto-api', versao: '1.3.2', feitoEm: '2026-12-18T14:15:00Z' },
  { nome: 'valuto-20261209-090500.dump', projeto: 'valuto-worker', versao: null, feitoEm: '2026-12-09T09:05:00Z' },
];

let jaFalhou = false;
export function reiniciarBackupsDoPreview(): void {
  jaFalhou = false;
}

@Injectable({ providedIn: 'root' })
export class BackupsApiService {
  async listar(entregaId: string): Promise<BackupDaEntrega[]> {
    if (entregaId === CENARIOS_BACKUPS.vazio) return [];
    if (entregaId === CENARIOS_BACKUPS.erro && !jaFalhou) {
      jaFalhou = true;
      throw new HttpErrorResponse({ status: 500 });
    }
    return EXEMPLOS.map((b) => ({ ...b }));
  }
}
