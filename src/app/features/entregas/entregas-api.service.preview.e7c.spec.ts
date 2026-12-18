import { EntregasApiService as Real } from './entregas-api.service';
import { EntregasApiService, CENARIOS_E7C, ENTREGAS_DO_PREVIEW, reiniciarEntregasDoPreview } from './entregas-api.service.preview';
import { LiberacaoApiService as RealLib } from './liberacao-api.service';
import { LiberacaoApiService } from './liberacao-api.service.preview';

describe('[E7c] preview da Liberação', () => {
  beforeEach(() => reiniciarEntregasDoPreview());
  const publicos = (c: object) => Object.getOwnPropertyNames(c).filter((n) => n !== 'constructor').sort();

  it('mesma superfície pública dos serviços reais', () => {
    expect(publicos(EntregasApiService.prototype)).toEqual(publicos(Real.prototype));
    expect(publicos(LiberacaoApiService.prototype)).toEqual(publicos(RealLib.prototype));
  });

  it('cenário "Publicada, aguardando Liberação": Fatias marcável, sem flag e api+frontend incompleta', async () => {
    expect(ENTREGAS_DO_PREVIEW).toContain(CENARIOS_E7C.aguardandoLiberacao);
    const e = await new EntregasApiService().obter(CENARIOS_E7C.aguardandoLiberacao);
    expect(e.estado).toBe('publicada-aguardando-liberacao');
    expect(e.vezDe).toBe('aprovador-de-negocio');
    const fatias = e.fluxos.flatMap((f) => f.fatias);
    expect(fatias.some((f) => f.comFlag && f.liberacao?.estado === 'aguardando')).toBe(true);
    expect(fatias.some((f) => f.liberacao?.semFlag)).toBe(true);
    expect(e.fluxos.some((f) => f.permissoes?.podeLiberar)).toBe(true);
  });
});
