/**
 * X4: item de `GET /api/v1/entregas/{entregaId}/backups`. Provisório: o contrato gerado (`core/api/esteira-api.d.ts`)
 * ainda não traz o endpoint; depois de `npm run generate:api-types`, virar alias de `components['schemas']`.
 * `feitoEm` é ISO em UTC.
 */
export interface BackupDaEntrega {
  nome: string;
  projeto: string;
  versao: string | null;
  feitoEm: string;
}
