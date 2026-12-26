import { FLAGS_LIGADAS_NO_PREVIEW } from '../../core/config/feature-flags.service.preview';
import { BackupsApiService as Real } from './backups-api.service';
import { BackupsApiService, CENARIOS_BACKUPS, reiniciarBackupsDoPreview } from './backups-api.service.preview';
import { ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';

describe('[X4] BackupsApiService (preview)', () => {
  let api: BackupsApiService;
  beforeEach(() => {
    reiniciarBackupsDoPreview();
    api = new BackupsApiService();
  });

  it('tem a mesma superfície pública do serviço real e a flag ligada no preview', () => {
    const publicos = (c: object) => Object.getOwnPropertyNames(c).filter((n) => n !== 'constructor').sort();
    expect(publicos(BackupsApiService.prototype)).toEqual(publicos(Real.prototype));
    expect(FLAGS_LIGADAS_NO_PREVIEW).toContain('X4');
  });

  it('os cenários são Entregas do preview: três backups do mais recente ao mais antigo, vazio e erro que passa ao tentar de novo', async () => {
    for (const id of Object.values(CENARIOS_BACKUPS)) expect(ENTREGAS_DO_PREVIEW).toContain(id);
    const cheio = await api.listar(CENARIOS_BACKUPS.comBackups);
    expect(cheio).toHaveLength(3);
    expect(cheio.map((b) => b.feitoEm)).toEqual(cheio.map((b) => b.feitoEm).sort().reverse());
    expect(cheio.some((b) => b.versao === null)).toBe(true);
    expect(await api.listar(CENARIOS_BACKUPS.vazio)).toEqual([]);
    await expect(api.listar(CENARIOS_BACKUPS.erro)).rejects.toMatchObject({ status: 500 });
    expect((await api.listar(CENARIOS_BACKUPS.erro)).length).toBeGreaterThan(0);
  });
});
