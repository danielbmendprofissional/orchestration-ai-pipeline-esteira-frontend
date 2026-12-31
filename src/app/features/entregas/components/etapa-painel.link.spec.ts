import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { EtapaPainelComponent } from './etapa-painel.component';

const fluxo: EntregaFluxo = {
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas: [],
  permissoes: { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false },
};

describe('EtapaPainelComponent (link da aplicação)', () => {
  const link = (linkDaAplicacao?: string) => {
    const etapa: EntregaEtapa = { etapa: 'qa', estado: 'concluido', codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-28T10:00:00Z', linkDaAplicacao };
    const fixture = TestBed.createComponent(EtapaPainelComponent);
    fixture.componentRef.setInput('etapa', etapa);
    fixture.componentRef.setInput('fluxo', fluxo);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('[data-testid="aplicacao-link"]');
  };

  it('mostra o endereço que a API mandou, em outra aba', () => {
    const a = link('https://valuto-qa.localhost:8444')!;
    expect(a.getAttribute('href')).toBe('https://valuto-qa.localhost:8444');
    expect(a.getAttribute('target')).toBe('_blank');
  });

  it('sem endereço, ou com endereço que não é http, não há link', () => {
    expect(link()).toBeNull();
    expect(link('javascript:alert(1)')).toBeNull();
  });
});

describe('EtapaPainelComponent (link da documentação)', () => {
  const link = (linkDaDocumentacao?: string) => {
    const etapa: EntregaEtapa = { etapa: 'qa', estado: 'concluido', codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-28T10:00:00Z', linkDaDocumentacao };
    const fixture = TestBed.createComponent(EtapaPainelComponent);
    fixture.componentRef.setInput('etapa', etapa);
    fixture.componentRef.setInput('fluxo', fluxo);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('[data-testid="documentacao-link"]');
  };

  it('mostra o botão só quando a API mandou um endereço http', () => {
    expect(link('https://valuto-qa.localhost:8444/api/scalar/')!.getAttribute('target')).toBe('_blank');
    expect(link()).toBeNull();
    expect(link('javascript:alert(1)')).toBeNull();
  });
});
