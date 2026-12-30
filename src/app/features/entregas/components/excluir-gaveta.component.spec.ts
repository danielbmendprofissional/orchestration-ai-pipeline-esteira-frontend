import { TestBed } from '@angular/core/testing';
import { ExcluirGavetaComponent, type PedidoDeExcluir } from './excluir-gaveta.component';

describe('ExcluirGavetaComponent', () => {
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;

  it('vem com as Fatias marcadas, exige o motivo de 10 caracteres e emite só as marcadas', async () => {
    const fixture = TestBed.createComponent(ExcluirGavetaComponent);
    const pedidos: PedidoDeExcluir[] = [];
    fixture.componentInstance.confirmado.subscribe((p) => pedidos.push(p));
    fixture.componentRef.setInput('aberta', true);
    fixture.componentRef.setInput('fatias', ['B7', 'B8']);
    await fixture.whenStable();

    const confirmar = q<HTMLButtonElement>('excluir-confirmar');
    expect(confirmar.disabled).toBe(true);
    document.querySelectorAll<HTMLInputElement>('[data-testid="excluir-fatia"]')[1].click();
    const motivo = q<HTMLTextAreaElement>('excluir-motivo');
    motivo.value = '  o negócio não quer mais  ';
    motivo.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    confirmar.click();

    expect(pedidos).toEqual([{ fatias: ['B7'], motivo: 'o negócio não quer mais' }]);
  });
});
