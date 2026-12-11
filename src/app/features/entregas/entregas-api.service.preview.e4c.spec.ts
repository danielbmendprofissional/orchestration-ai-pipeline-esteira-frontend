import { EntregasApiService as Real } from './entregas-api.service';
import { EntregasApiService, ENTREGAS_DO_PREVIEW, reiniciarEntregasDoPreview } from './entregas-api.service.preview';

describe('[E4c] EntregasApiService (preview)', () => {
  const api = new EntregasApiService();
  beforeEach(() => reiniciarEntregasDoPreview());

  it('mesma superfície pública do serviço real, incluindo substituir e reexecutar', () => {
    for (const nome of ['substituir', 'reexecutar'] as const) {
      expect(typeof api[nome]).toBe('function');
      expect(typeof Real.prototype[nome]).toBe('function');
    }
  });

  it('as Entregas de exemplo trazem os campos novos com defaults da E3', async () => {
    const e = await api.obter(ENTREGAS_DO_PREVIEW[0]);
    const f = e.fluxos[0];
    expect(f.estado).toBeTruthy();
    expect(f.posicaoNaFila).toBeNull();
    expect(f.etapas[0].deploys).toEqual([]);
    expect(f.fatias[0].flagLigadoNoQaAteOProximoDeploy).toBe(false);
  });

  it('substituir e reexecutar em Fluxo/Etapa inexistente dão 404', async () => {
    await expect(api.substituir('nao-existe', 'f', 'motivo')).rejects.toMatchObject({ status: 404 });
    await expect(api.reexecutar(ENTREGAS_DO_PREVIEW[0], 'nao-existe', 'qa', false)).rejects.toMatchObject({ status: 404 });
  });
});
