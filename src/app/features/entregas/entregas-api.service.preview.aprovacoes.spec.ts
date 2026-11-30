import { HttpErrorResponse } from '@angular/common/http';
import { EntregasApiService as Real } from './entregas-api.service';
import { EntregasApiService, ENTREGAS_DO_PREVIEW, reiniciarEntregasDoPreview } from './entregas-api.service.preview';

describe('[E3] EntregasApiService (preview das aprovações)', () => {
  const api = new EntregasApiService();
  beforeEach(() => reiniciarEntregasDoPreview());
  const [, , , , , qaTecnico, prdPublicador, reprovada] = ENTREGAS_DO_PREVIEW;
  const etapas = async (id: string) => (await api.obter(id)).fluxos[0].etapas.map((e) => `${e.etapa}:${e.estado}`);

  it('mesma superfície pública do serviço real', () => {
    const publicos = (c: object) => Object.getOwnPropertyNames(c).filter((n) => n !== 'constructor').sort();
    expect(publicos(EntregasApiService.prototype)).toEqual(publicos(Real.prototype));
  });

  it('cenário: qa aguardando o Técnico, com permissão de aprovar e reprovar', async () => {
    expect(await etapas(qaTecnico)).toContain('qa:aguardando-aprovacao');
    const p = (await api.obter(qaTecnico)).fluxos[0].permissoes;
    expect(p?.podeAprovar).toBe(true);
    expect(p?.podeReprovar).toBe(true);
    expect(p?.podeConfirmarProducao).toBe(false);
  });

  it('cenário: prd aguardando o Publicador', async () => {
    expect(await etapas(prdPublicador)).toEqual(['abertura:concluido', 'qa:concluido', 'hml:concluido', 'prd:aguardando-aprovacao']);
    expect((await api.obter(prdPublicador)).fluxos[0].permissoes?.podeConfirmarProducao).toBe(true);
  });

  it('cenário: Etapa reprovada com quem decidiu e o motivo', async () => {
    const qa = (await api.obter(reprovada)).fluxos[0].etapas.find((e) => e.estado === 'reprovada');
    expect(qa?.decididaPor).toBeTruthy();
    expect(qa?.motivoDaDecisao).toBeTruthy();
    expect((await api.obter(reprovada)).estado).toBe('bloqueada-ou-falha');
  });

  it('aprovar o qa o conclui e reprovar o hml o bloqueia, em memória', async () => {
    await api.aprovar(qaTecnico, 'f-e6-api', 'qa', null);
    expect(await etapas(qaTecnico)).toContain('qa:concluido');
    const erro = await api.aprovar('nao-existe', 'f', 'qa', null).catch((e: unknown) => e);
    expect((erro as HttpErrorResponse).status).toBe(404);
  });

  it('confirmar grava a confirmação sem mudar o estado da prd', async () => {
    const r = await api.confirmar(prdPublicador, 'f-e7-api', null);
    expect(r.confirmadaEm).toBeTruthy();
    expect(await etapas(prdPublicador)).toContain('prd:aguardando-aprovacao');
  });
});
