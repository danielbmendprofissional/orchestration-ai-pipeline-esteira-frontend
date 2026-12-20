import { TestBed } from '@angular/core/testing';
import { AberturaConferenciaComponent } from './abertura-conferencia.component';

describe('[E1a] AberturaConferenciaComponent', () => {
  it('limpeza que toca dois Projetos aparece uma vez por Projeto, com testid código+projeto', () => {
    const f = TestBed.createComponent(AberturaConferenciaComponent);
    f.componentRef.setInput('vaoJunto', []);
    f.componentRef.setInput('limpezas', [
      { projeto: 'valuto-api', codigo: 'V14-L', fatia: 'V14', bloqueia: false },
      { projeto: 'valuto-frontend', codigo: 'V14-L', fatia: 'V14', bloqueia: false },
    ]);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('[data-testid="limpeza-V14-L-valuto-api"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="limpeza-V14-L-valuto-frontend"]')).not.toBeNull();
  });
});
