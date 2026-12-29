import { TestBed } from '@angular/core/testing';
import type { EntregaFluxo } from '../entregas.tipos';
import { RollbackExecucaoComponent } from './rollback-execucao.component';

const passos = (estado: string) => {
  const fx = TestBed.createComponent(RollbackExecucaoComponent);
  fx.componentRef.setInput('fluxo', { projeto: { nome: 'valuto-api' }, rollback: { estado, shaAlvo: '9d1e4c7a22b1', motivo: 'erro 500', por: 'Bia', contractIgnorado: false } } as EntregaFluxo);
  fx.detectChanges();
  return Array.from((fx.nativeElement as HTMLElement).querySelectorAll('[data-testid="passo-do-rollback"] .stat'), (s) => s.textContent!.trim());
};

describe('RollbackExecucaoComponent', () => {
  it('mostra os passos conforme o estado do rollback', () => {
    expect(passos('pedido')).toEqual(['Em andamento', 'Não iniciado', 'Não iniciado']);
    expect(passos('executando')).toEqual(['Concluído', 'Em andamento', 'Não iniciado']);
    expect(passos('falhou')).toEqual(['Concluído', 'Falhou', 'Não iniciado']);
    expect(passos('concluido')).toEqual(['Concluído', 'Concluído', 'Concluído']);
  });

  it('mostra o link da pipeline só quando a leitura traz uma URL http', () => {
    const link = (pipelineUrl: string | null) => {
      const fx = TestBed.createComponent(RollbackExecucaoComponent);
      fx.componentRef.setInput('fluxo', { projeto: { nome: 'valuto-api' }, rollback: { estado: 'executando', shaAlvo: '9d1e4c7a22b1', motivo: 'erro 500', por: 'Bia', contractIgnorado: false, pipelineUrl } } as EntregaFluxo);
      fx.detectChanges();
      return (fx.nativeElement as HTMLElement).querySelector('[data-testid="pipeline-do-rollback"]')?.getAttribute('href') ?? null;
    };
    expect(link('https://gitlab.com/g/api/-/pipelines/7')).toBe('https://gitlab.com/g/api/-/pipelines/7');
    expect(link('javascript:alert(1)')).toBeNull();
    expect(link(null)).toBeNull();
  });
});
