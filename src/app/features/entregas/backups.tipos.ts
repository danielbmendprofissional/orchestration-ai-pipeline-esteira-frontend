import type { components } from '../../core/api/esteira-api';

/** X4: item de `GET /api/v1/entregas/{entregaId}/backups`, do mais recente para o mais antigo. `feitoEm` é ISO em UTC. */
export type BackupDaEntrega = components['schemas']['BackupDaEntregaDto'];
