import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { FluxoFaixaComponent } from './fluxo-faixa.component';

const etapa = (nome: string, estado: string, extra: Partial<EntregaEtapa> = {}): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-27T10:00:00Z', ...extra,
});
const fluxo = (etapas: EntregaEtapa[]): EntregaFluxo => ({ id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas });

describe('[E3] FluxoFaixaComponent (reprovada e pulada)', () => {
  const montar = (f: EntregaFluxo) => {
    const fixture = TestBed.createComponent(FluxoFaixaComponent);
    fixture.componentRef.setInput('fluxo', f);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const alvo = (el: HTMLElement, nome: string) => el.querySelector<HTMLElement>(`[data-etapa="${nome}"]`)!;

  it('Etapa reprovada: texto, ícone e cor de bloqueio, com quem reprovou', () => {
    const el = montar(fluxo([etapa('abertura', 'concluido'), etapa('qa', 'reprovada', { decididaPor: 'Bia <i>Souza</i>', motivoDaDecisao: 'Regressão' })]));
    const qa = alvo(el, 'qa');
    expect(qa.textContent).toContain('Reprovada');
    expect(qa.textContent).toContain('Bia <i>Souza</i>');
    expect(qa.querySelector('i')).toBeNull();
    expect(qa.className).toContain('bad');
    expect(qa.querySelector('ng-icon')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('Etapa pulada: mostra quem ordenou e o motivo na própria faixa', () => {
    const el = montar(fluxo([etapa('qa', 'pulada', { pulada: { por: 'Carla Mendes', motivo: 'urgência em produção' } })]));
    expect(alvo(el, 'qa').textContent).toContain('Carla Mendes');
    expect(alvo(el, 'qa').textContent).toContain('urgência em produção');
  });

  it('pulada sem dados não quebra nem inventa nome', () => {
    const el = montar(fluxo([etapa('qa', 'pulada', { pulada: { por: null, motivo: null } })]));
    expect(alvo(el, 'qa').textContent).toContain('Pulada');
  });
});
