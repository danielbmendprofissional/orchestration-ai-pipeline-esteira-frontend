import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { FluxoFaixaComponent } from './fluxo-faixa.component';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z',
});
const PERM = { podeAprovar: true, podeReprovar: true, podeConfirmarProducao: true, podeUsarAtalho: true, seraAutoaprovacao: false, podeSubstituir: true, podeReexecutar: true };
const ETAPAS = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'aguardando-aprovacao'), etapa('prd', 'nao-iniciado')];
const fluxo = (over: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', etapas: ETAPAS, permissoes: PERM,
  fatias: [{ codigo: 'E1b', comFlag: true, flagLigadoNoQaAteOProximoDeploy: true }, { codigo: 'E1a', comFlag: false }],
  estado: 'superado', superadoPor: 'valuto-api (Entrega 42)', ...over,
});

describe('[E4c] FluxoFaixaComponent (Superado)', () => {
  const montar = (f: EntregaFluxo, habilitado = true) => {
    const fixture = TestBed.createComponent(FluxoFaixaComponent);
    fixture.componentRef.setInput('fluxo', f);
    fixture.componentRef.setInput('orquestracaoHabilitada', habilitado);
    fixture.componentRef.setInput('atalhoHabilitado', true);
    fixture.detectChanges();
    return fixture;
  };
  const el = (fx: ReturnType<typeof montar>) => fx.nativeElement as HTMLElement;
  const q = (fx: ReturnType<typeof montar>, id: string) => el(fx).querySelector<HTMLElement>(`[data-testid="${id}"]`);

  it('mostra "Superado por <superadoPor>" com ícone e sem botões de ação', () => {
    const fx = montar(fluxo());
    const t = q(fx, 'estado-do-fluxo')!;
    expect(t.textContent).toContain('Superado por valuto-api (Entrega 42)');
    expect(t.querySelector('ng-icon')).not.toBeNull();
    expect(q(fx, 'substituir')).toBeNull();
    expect(q(fx, 'usar-atalho')).toBeNull();
  });

  it('Etapas não concluídas aparecem como canceladas; as concluídas ficam', () => {
    const fx = montar(fluxo());
    const txt = (n: string) => el(fx).querySelector(`[data-etapa="${n}"]`)!.textContent!;
    expect(txt('hml')).toContain('Cancelada');
    expect(txt('prd')).toContain('Cancelada');
    expect(txt('qa')).toContain('Concluído');
    expect(txt('qa')).not.toContain('Cancelada');
  });

  it('aviso do flag só nas Fatias com flagLigadoNoQaAteOProximoDeploy', () => {
    const fx = montar(fluxo());
    const avisos = el(fx).querySelectorAll('[data-testid="aviso-flag-no-qa"]');
    expect(avisos).toHaveLength(1);
    expect(avisos[0].textContent).toContain('E1b');
    expect(avisos[0].textContent).toContain('flag ainda ligado no qa até o próximo deploy');
  });

  it('sem o campo da Fatia, nenhum aviso', () => {
    const fx = montar(fluxo({ fatias: [{ codigo: 'E1a', comFlag: true }] }));
    expect(q(fx, 'aviso-flag-no-qa')).toBeNull();
  });

  it('superadoPor entra escapado (sem HTML)', () => {
    const fx = montar(fluxo({ superadoPor: '<img src=x onerror=alert(1)>' }));
    expect(q(fx, 'estado-do-fluxo')!.querySelector('img')).toBeNull();
    expect(q(fx, 'estado-do-fluxo')!.textContent).toContain('<img src=x');
  });

  it('Features:E4c desligada: a faixa é a da E3 (sem Superado, Etapas como vieram)', () => {
    const fx = montar(fluxo(), false);
    expect(q(fx, 'estado-do-fluxo')).toBeNull();
    expect(q(fx, 'aviso-flag-no-qa')).toBeNull();
    expect(el(fx).textContent).not.toContain('Cancelada');
  });
});
