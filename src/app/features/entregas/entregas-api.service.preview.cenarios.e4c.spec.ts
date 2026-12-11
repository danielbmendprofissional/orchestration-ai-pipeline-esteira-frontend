import { CENARIOS_E4C, EntregasApiService, reiniciarEntregasDoPreview } from './entregas-api.service.preview';

describe('[E4c] EntregasApiService (preview) · cenários de orquestração', () => {
  const api = new EntregasApiService();
  beforeEach(() => reiniciarEntregasDoPreview());
  const ler = (id: string) => api.obter(id);

  it('os Ids de exemplo são distintos e todos existem', async () => {
    const ids = Object.values(CENARIOS_E4C);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect((await ler(id)).id).toBe(id);
  });

  it('fila no hml: posição 2, ocupadoPor e podeSubstituir', async () => {
    const f = (await ler(CENARIOS_E4C.filaNoHml)).fluxos[0];
    expect(f.estado).toBe('em-fila');
    expect(f.posicaoNaFila).toBe(2);
    expect(f.ocupadoPor).toBeTruthy();
    expect(f.permissoes?.podeSubstituir).toBe(true);
    expect(f.etapas.find((e) => e.etapa === 'qa')?.estado).toBe('concluido');
    expect(f.etapas.find((e) => e.etapa === 'hml')?.estado).toBe('nao-iniciado');
  });

  it('substituir no preview tira o Fluxo da fila (ocupadoPor é só texto: o ocupante é de outra Entrega)', async () => {
    const e = await ler(CENARIOS_E4C.filaNoHml);
    await api.substituir(e.id, e.fluxos[0].id, 'urgência');
    const depois = await ler(e.id);
    expect(depois.fluxos[0].estado).toBe('em-andamento');
  });

  it('fila na produção: em fila, sem podeSubstituir', async () => {
    const f = (await ler(CENARIOS_E4C.filaNaProducao)).fluxos[0];
    expect(f.estado).toBe('em-fila');
    expect(f.permissoes?.podeSubstituir).toBe(false);
    expect(f.etapas.find((e) => e.etapa === 'hml')?.estado).toBe('concluido');
    expect(f.etapas.find((e) => e.etapa === 'prd')?.estado).toBe('nao-iniciado');
  });

  it('Superado: Fluxo superado com superadoPor e Fatia com flag ligado no qa', async () => {
    const f = (await ler(CENARIOS_E4C.superado)).fluxos.find((x) => x.estado === 'superado')!;
    expect(f.superadoPor).toBeTruthy();
    expect(f.fatias.some((x) => x.flagLigadoNoQaAteOProximoDeploy === true)).toBe(true);
  });

  it('Entrega Superada: estado superada e todos os Fluxos Superados', async () => {
    const e = await ler(CENARIOS_E4C.entregaSuperada);
    expect(e.estado).toBe('superada');
    expect(e.fluxos.length).toBeGreaterThan(0);
    expect(e.fluxos.every((f) => f.estado === 'superado')).toBe(true);
  });

  it('Etapa falhou: Deploys por Destino com um falhou e podeReexecutar; sem permissão não há', async () => {
    const com = (await ler(CENARIOS_E4C.falhouComDeploys)).fluxos[0];
    const et = com.etapas.find((x) => x.etapa === 'hml')!;
    expect(et.estado).toBe('falhou');
    expect(et.deploys!.length).toBeGreaterThanOrEqual(2);
    expect(et.deploys!.some((d) => d.estado === 'falhou')).toBe(true);
    expect(et.podeReexecutar).toBe(true);
    expect(com.permissoes?.podeReexecutar).toBe(true);

    const sem = (await ler(CENARIOS_E4C.falhouSemPermissao)).fluxos[0];
    expect(sem.etapas.find((x) => x.etapa === 'hml')!.estado).toBe('falhou');
    expect(sem.etapas.find((x) => x.etapa === 'hml')!.deploys!.length).toBeGreaterThan(0);
    expect(sem.permissoes?.podeReexecutar).toBe(false);
  });
});
