import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { FluxoFaixaComponent } from './fluxo-faixa.component';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z',
});
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };
const NA_FILA_HML = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')];
const NA_FILA_PRD = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'nao-iniciado')];
const fluxo = (etapas: EntregaEtapa[], podeSubstituir: boolean, over: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas,
  estado: 'em-fila', posicaoNaFila: 2, ocupadoPor: 'valuto-api (Entrega 41)', permissoes: { ...PERM, podeSubstituir }, ...over,
});

describe('[E4c] FluxoFaixaComponent (Em fila e Substituir)', () => {
  const montar = (f: EntregaFluxo, habilitado = true) => {
    const fixture = TestBed.createComponent(FluxoFaixaComponent);
    fixture.componentRef.setInput('fluxo', f);
    fixture.componentRef.setInput('orquestracaoHabilitada', habilitado);
    fixture.detectChanges();
    return fixture;
  };
  const q = (fx: ReturnType<typeof montar>, id: string) => (fx.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${id}"]`);

  it('Em fila no HML: ambiente, posição e quem ocupa, em texto', () => {
    const fx = montar(fluxo(NA_FILA_HML, true));
    const t = q(fx, 'estado-do-fluxo')!.textContent!;
    expect(t).toContain('Em fila no HML');
    expect(t).toContain('posição 2');
    expect(t).toContain('valuto-api (Entrega 41)');
  });

  it('Em fila na produção: ambiente PRD derivado da Etapa seguinte', () => {
    expect(q(montar(fluxo(NA_FILA_PRD, true)), 'estado-do-fluxo')!.textContent).toContain('Em fila no PRD');
  });

  it('texto da API entra escapado (sem HTML)', () => {
    const fx = montar(fluxo(NA_FILA_HML, true, { ocupadoPor: '<img src=x onerror=alert(1)>' }));
    expect(q(fx, 'estado-do-fluxo')!.querySelector('img')).toBeNull();
    expect(q(fx, 'estado-do-fluxo')!.textContent).toContain('<img src=x');
  });

  it('fila do HML com permissão: Substituir habilitado que emite substituir', () => {
    const fx = montar(fluxo(NA_FILA_HML, true));
    let emitiu = 0;
    fx.componentInstance.substituir.subscribe(() => emitiu++);
    const b = q(fx, 'substituir') as HTMLButtonElement;
    expect(b.textContent).toContain('Substituir');
    expect(b.disabled).toBe(false);
    b.click();
    expect(emitiu).toBe(1);
  });

  it('fila do HML sem permissão: desativado com o motivo no title', () => {
    const b = q(montar(fluxo(NA_FILA_HML, false)), 'substituir') as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(b.getAttribute('title')).toMatch(/Publicador/);
  });

  it('fila da produção: Substituir não existe, nem com permissão', () => {
    expect(q(montar(fluxo(NA_FILA_PRD, true)), 'substituir')).toBeNull();
  });

  it('flag E4c desligada: faixa como na E3 (sem estado de fila nem Substituir)', () => {
    const fx = montar(fluxo(NA_FILA_HML, true), false);
    expect(q(fx, 'estado-do-fluxo')).toBeNull();
    expect(q(fx, 'substituir')).toBeNull();
  });

  it('Fluxo que não está em fila: sem estado de fila nem Substituir', () => {
    const fx = montar(fluxo(NA_FILA_HML, true, { estado: 'em-andamento', posicaoNaFila: null, ocupadoPor: null }));
    expect(q(fx, 'estado-do-fluxo')).toBeNull();
    expect(q(fx, 'substituir')).toBeNull();
  });
});
