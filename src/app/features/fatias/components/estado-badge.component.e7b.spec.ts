import { TestBed } from '@angular/core/testing';
import { EstadoBadgeComponent } from './estado-badge.component';

describe('[E7b] EstadoBadgeComponent: estados da liberação', () => {
  function montar(estado: string, liberacao: string | null) {
    const fixture = TestBed.createComponent(EstadoBadgeComponent);
    fixture.componentRef.setInput('estado', estado);
    fixture.componentRef.setInput('liberacao', liberacao);
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('[data-testid="estado-badge"]') as HTMLElement;
  }

  it.each([
    ['aguardando-liberacao', 'aguardando', 'Aguardando liberação', 'ambar'],
    ['liberada', 'liberando', 'Liberando…', 'azul'],
    ['liberada', 'liberada', 'Liberada', 'neutro'],
    ['excluida', 'excluida', 'Excluída', 'neutro'],
    ['liberada', 'falha-ao-liberar', 'Falha ao liberar', 'vermelho'],
  ])('%s + liberacao %s: "%s" (%s), com ícone e texto', (estado, liberacao, texto, tom) => {
    const badge = montar(estado, liberacao);
    expect(badge.textContent).toContain(texto);
    expect(badge.getAttribute('data-tom')).toBe(tom);
    expect(badge.querySelector('ng-icon')).not.toBeNull();
  });
});
