import { HttpErrorResponse } from '@angular/common/http';
import { EntregasApiService, ENTREGAS_DO_PREVIEW, reiniciarEntregasDoPreview } from './entregas-api.service.preview';

describe('[E3] EntregasApiService (preview do Atalho)', () => {
  const api = new EntregasApiService();
  beforeEach(() => reiniciarEntregasDoPreview());
  const [, , , puladas, , , , , , , comAtalho] = ENTREGAS_DO_PREVIEW;
  const ordem = { ordenadoPor: 'Carla Mendes', motivo: 'falha urgente em produção', aceitarBloqueantes: false };
  const tudo = (fluxoId: string) => ({ ...ordem, fluxos: [{ fluxoId, etapas: ['qa', 'hml'] }] });

  it('cenário: Fluxo com o Publicador pode usar o Atalho', async () => {
    const e = await api.obter(comAtalho);
    expect(e.fluxos[0].permissoes?.podeUsarAtalho).toBe(true);
    expect(e.fluxos[0].etapas.find((x) => x.etapa === 'qa')?.estado).not.toBe('pulada');
  });

  it('usar o Atalho pula qa e hml com quem ordenou e o motivo, e põe a prd à espera do Publicador', async () => {
    const r = await api.usarAtalho(comAtalho, tudo((await api.obter(comAtalho)).fluxos[0].id));
    expect(r.etapas.map((x) => x.etapa)).toEqual(['qa', 'hml', 'prd']);
    const e = await api.obter(comAtalho);
    const por = (n: string) => e.fluxos[0].etapas.find((x) => x.etapa === n);
    expect(por('qa')?.estado).toBe('pulada');
    expect(por('hml')?.pulada).toEqual({ por: 'Carla Mendes', motivo: 'falha urgente em produção' });
    expect(por('prd')?.estado).toBe('aguardando-aprovacao');
    expect(e.fluxos[0].permissoes?.podeUsarAtalho).toBe(false);
  });

  it('pular só o HML deixa o QA como está, e a prd não anda', async () => {
    const id = (await api.obter(comAtalho)).fluxos[0].id;
    await api.usarAtalho(comAtalho, { ...ordem, fluxos: [{ fluxoId: id, etapas: ['hml'] }] });
    const por = async (n: string) => (await api.obter(comAtalho)).fluxos[0].etapas.find((x) => x.etapa === n)?.estado;
    expect(await por('hml')).toBe('pulada');
    expect(await por('qa')).not.toBe('pulada');
    expect(await por('prd')).toBe('nao-iniciado');
  });

  it('cenário: qa e hml já puladas pelo Atalho', async () => {
    const e = await api.obter(puladas);
    expect(e.fluxos[0].etapas.filter((x) => x.estado === 'pulada').map((x) => x.etapa)).toEqual(['qa', 'hml']);
  });

  it('Entrega inexistente dá 404', async () => {
    const erro = await api.usarAtalho('nao-existe', tudo('f')).catch((x: unknown) => x);
    expect((erro as HttpErrorResponse).status).toBe(404);
  });
});
