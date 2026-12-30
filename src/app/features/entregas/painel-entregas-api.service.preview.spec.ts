import { TestBed } from '@angular/core/testing';
import { FLAGS_LIGADAS_NO_PREVIEW } from '../../core/config/feature-flags.service.preview';
import { PainelDeEntregasApiService as Real } from './painel-entregas-api.service';
import { PainelDeEntregasApiService } from './painel-entregas-api.service.preview';

const VALUTO = '019a0000-0000-7000-8000-000000000001';
const PORTAL = '019a0000-0000-7000-8000-000000000002';

describe('[X2] preview do painel de Entregas', () => {
  let api: PainelDeEntregasApiService;
  beforeEach(() => (api = TestBed.inject(PainelDeEntregasApiService)));

  it('mantém a superfície pública do serviço real', () => {
    const publicos = (c: { prototype: object }) => Object.getOwnPropertyNames(c.prototype).filter((n) => n !== 'constructor').sort();
    expect(publicos(PainelDeEntregasApiService)).toEqual(publicos(Real));
  });

  it('o preview liga a flag X2 para a visão Painel aparecer', () => {
    expect(FLAGS_LIGADAS_NO_PREVIEW).toContain('X2');
  });

  it('devolve o painel falso com as 8 semanas, as 5 Etapas e Ambientes nos quatro estados', async () => {
    const p = await api.obter();
    expect(p.publicacoesPorSemana).toHaveLength(8);
    expect(p.gatePorSemana).toHaveLength(8);
    expect(p.tempoPorEtapa.map((t) => t.etapa)).toEqual(['abertura', 'qa', 'hml', 'prd', 'liberacao']);
    const estados = new Set(p.ambientes.flatMap((a) => [a.qa.estado, a.hml!.estado, a.prd.estado]));
    for (const estado of ['livre', 'ocupado', 'bloqueado', 'em-fila']) expect(estados).toContain(estado);
    expect(p.indicadores.aguardandoVoce).toBeTruthy();
    expect(p.indicadores.bloqueadasOuComFalha.entregas.length).toBe(Number(p.indicadores.bloqueadasOuComFalha.total));
  });

  it('filtra os Ambientes pela Aplicação, como a API', async () => {
    const todos = await api.obter();
    const valuto = await api.obter([VALUTO]);
    expect(new Set(todos.ambientes.map((a) => a.aplicacao.id))).toEqual(new Set([VALUTO, PORTAL]));
    expect(valuto.ambientes.length).toBeGreaterThan(0);
    expect(valuto.ambientes.length).toBeLessThan(todos.ambientes.length);
    expect(valuto.ambientes.every((a) => a.aplicacao.id === VALUTO)).toBe(true);
  });
});
