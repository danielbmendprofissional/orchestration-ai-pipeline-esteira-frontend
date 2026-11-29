import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { EtapaPainelComponent } from './etapa-painel.component';

const base: EntregaEtapa = { etapa: 'hml', estado: 'bloqueada', codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-28T10:00:00Z' };
const fluxo: EntregaFluxo = { id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas: [base] };

describe('[E2b] EtapaPainelComponent (Aceitar todos os bloqueantes)', () => {
  const montar = (etapa: Partial<EntregaEtapa>, podeAceitar: boolean) => {
    const fixture = TestBed.createComponent(EtapaPainelComponent);
    fixture.componentRef.setInput('etapa', { ...base, ...etapa });
    fixture.componentRef.setInput('fluxo', fluxo);
    fixture.componentRef.setInput('podeAceitarEmLote', podeAceitar);
    fixture.detectChanges();
    return fixture;
  };
  const botao = (fx: ReturnType<typeof montar>) => (fx.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="aceitar-todos"]');

  it('Etapa bloqueada com permissão: mostra o botão e emite ao clicar', () => {
    const fx = montar({}, true);
    let emitiu = 0;
    fx.componentInstance.aceitarTodos.subscribe(() => emitiu++);
    expect(botao(fx)!.textContent).toContain('Aceitar todos os bloqueantes');
    botao(fx)!.click();
    expect(emitiu).toBe(1);
  });

  it('sem permissão, o botão não aparece', () => {
    expect(botao(montar({}, false))).toBeNull();
  });

  it('Etapa que não está bloqueada não tem o botão, mesmo com permissão', () => {
    expect(botao(montar({ estado: 'aguardando-aprovacao' }, true))).toBeNull();
  });
});
