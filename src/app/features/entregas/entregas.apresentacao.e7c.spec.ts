import type { Entrega, EntregaFatia, EntregaFluxo } from './entregas.tipos';
import { estadoDoFlagPorAmbiente, fatiasMarcaveis } from './entregas.apresentacao';

const etapa = (nome: string, estado: string) => ({ etapa: nome, estado });
const fatia = (codigo: string, extra: Partial<EntregaFatia> = {}): EntregaFatia =>
  ({ codigo, comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: { estado: 'aguardando', semFlag: false, decididaPor: null, autoaprovacao: false }, ...extra }) as EntregaFatia;
const fluxo = (id: string, fatias: EntregaFatia[], etapas: { etapa: string; estado: string }[], extra: Partial<EntregaFluxo> = {}): EntregaFluxo =>
  ({ id, fatias, etapas, flagsDeProducao: [], ...extra }) as unknown as EntregaFluxo;
const concluidos = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')];
const entrega = (fluxos: EntregaFluxo[]) => ({ id: 'e1', fluxos }) as unknown as Entrega;

describe('[E7c] estadoDoFlagPorAmbiente', () => {
  it('qa e hml ligados quando a Etapa concluiu; texto e ícone, nunca só cor', () => {
    const f = fluxo('f1', [fatia('E7')], [etapa('qa', 'concluido'), etapa('hml', 'executando'), etapa('prd', 'nao-iniciado')]);
    const [qa, hml, prd] = estadoDoFlagPorAmbiente(f, f.fatias[0]);
    expect([qa.ambiente, hml.ambiente, prd.ambiente]).toEqual(['qa', 'hml', 'prd']);
    expect(qa).toMatchObject({ ligado: true, texto: 'Ligado' });
    expect(qa.icone).toBeTruthy();
    expect(hml).toMatchObject({ ligado: false, texto: 'Desligado' });
    expect(prd).toMatchObject({ ligado: false, texto: 'Desligado' });
  });

  it('prd por ligado e estado: aplicado, aplicando, falhou, divergente', () => {
    const casos: [Partial<{ ligado: boolean; estado: string; divergente: boolean }>, string, boolean][] = [
      [{ ligado: true, estado: 'aplicado' }, 'Ligado', true],
      [{ ligado: true, estado: 'aplicando' }, 'Aplicando', true],
      [{ ligado: false, estado: 'falhou' }, 'Falhou', false],
      [{ ligado: true, estado: 'aplicado', divergente: true }, 'Ligado, divergente', true],
    ];
    const icones = new Set<string>();
    for (const [flag, texto, ligado] of casos) {
      const f = fluxo('f1', [fatia('E7')], concluidos, { flagsDeProducao: [{ fatia: 'E7', ligado: false, estado: 'aplicado', divergente: false, ...flag }] } as Partial<EntregaFluxo>);
      const prd = estadoDoFlagPorAmbiente(f, f.fatias[0])[2];
      expect(prd.texto).toBe(texto);
      expect(prd.ligado).toBe(ligado);
      icones.add(prd.icone);
    }
    expect(icones.size).toBeGreaterThan(2);
  });

  it('flagsDeProducao ausente ou de outra Fatia: prd desligado; Fatia sem flag: sem flag nos três', () => {
    const f = fluxo('f1', [fatia('E7')], concluidos, { flagsDeProducao: undefined });
    expect(estadoDoFlagPorAmbiente(f, f.fatias[0])[2].texto).toBe('Desligado');
    const s = fluxo('f1', [fatia('E8', { comFlag: false })], concluidos);
    expect(estadoDoFlagPorAmbiente(s, s.fatias[0]).map((x) => x.texto)).toEqual(['Sem flag', 'Sem flag', 'Sem flag']);
  });
});

describe('[E7c] fatiasMarcaveis', () => {
  it('só Fatia com flag e liberacao aguardando é marcável', () => {
    const semFlag = fatia('S', { comFlag: false, liberacao: { estado: 'liberada-sem-flag', semFlag: true, decididaPor: null, autoaprovacao: false } });
    const liberada = fatia('L', { liberacao: { estado: 'liberada', semFlag: false, decididaPor: 'x', autoaprovacao: false } });
    const sem = fatia('N', { liberacao: null });
    const e = entrega([fluxo('f1', [fatia('A'), semFlag, liberada, sem], concluidos)]);
    expect(fatiasMarcaveis(e)).toEqual(['A']);
  });

  it('Fatia api + frontend com um Fluxo fora de produção não é marcável', () => {
    const fora = [etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'nao-iniciado')];
    const e = entrega([fluxo('api', [fatia('X'), fatia('Y')], concluidos), fluxo('web', [fatia('X')], fora)]);
    expect(fatiasMarcaveis(e)).toEqual(['Y']);
  });

  it('Fluxo superado é ignorado', () => {
    const fora = [etapa('prd', 'cancelada')];
    const e = entrega([fluxo('api', [fatia('X')], concluidos), fluxo('velho', [fatia('X')], fora, { estado: 'superado' })]);
    expect(fatiasMarcaveis(e)).toEqual(['X']);
  });
});
