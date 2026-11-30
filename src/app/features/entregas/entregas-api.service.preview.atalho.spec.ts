import { HttpErrorResponse } from '@angular/common/http';
import { EntregasApiService, ENTREGAS_DO_PREVIEW, reiniciarEntregasDoPreview } from './entregas-api.service.preview';

describe('[E3] EntregasApiService (preview do Atalho)', () => {
  const api = new EntregasApiService();
  beforeEach(() => reiniciarEntregasDoPreview());
  const [, , , puladas, , , , , , , comAtalho] = ENTREGAS_DO_PREVIEW;
  const ordem = { ordenadoPor: 'Carla Mendes', motivo: 'falha urgente em produção', aceitarBloqueantes: false };

  it('cenário: Fluxo com o Publicador pode usar o Atalho', async () => {
    const e = await api.obter(comAtalho);
    expect(e.fluxos[0].permissoes?.podeUsarAtalho).toBe(true);
    expect(e.fluxos[0].etapas.find((x) => x.etapa === 'qa')?.estado).not.toBe('pulada');
  });

  it('usar o Atalho pula qa e hml com quem ordenou e o motivo, e põe a prd à espera do Publicador', async () => {
    const r = await api.usarAtalho(comAtalho, (await api.obter(comAtalho)).fluxos[0].id, ordem);
    expect(r.etapas.map((x) => x.etapa)).toEqual(['qa', 'hml', 'prd']);
    const e = await api.obter(comAtalho);
    const por = (n: string) => e.fluxos[0].etapas.find((x) => x.etapa === n);
    expect(por('qa')?.estado).toBe('pulada');
    expect(por('hml')?.pulada).toEqual({ por: 'Carla Mendes', motivo: 'falha urgente em produção' });
    expect(por('prd')?.estado).toBe('aguardando-aprovacao');
    expect(e.fluxos[0].permissoes?.podeUsarAtalho).toBe(false);
  });

  it('cenário: qa e hml já puladas pelo Atalho; nova tentativa dá 409', async () => {
    const e = await api.obter(puladas);
    expect(e.fluxos[0].etapas.filter((x) => x.estado === 'pulada').map((x) => x.etapa)).toEqual(['qa', 'hml']);
    const erro = await api.usarAtalho(puladas, e.fluxos[0].id, ordem).catch((x: unknown) => x);
    expect((erro as HttpErrorResponse).status).toBe(409);
  });

  it('Entrega inexistente dá 404', async () => {
    const erro = await api.usarAtalho('nao-existe', 'f', ordem).catch((x: unknown) => x);
    expect((erro as HttpErrorResponse).status).toBe(404);
  });
});
