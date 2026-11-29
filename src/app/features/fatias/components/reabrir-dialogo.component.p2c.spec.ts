import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReabrirDialogoComponent } from './reabrir-dialogo.component';

describe('[P2c] ReabrirDialogoComponent', () => {
  let fixture: ComponentFixture<ReabrirDialogoComponent>;

  async function montar(entradas: Record<string, unknown> = {}) {
    fixture = TestBed.createComponent(ReabrirDialogoComponent);
    fixture.componentRef.setInput('aberto', true);
    fixture.componentRef.setInput('codigo', 'P2c');
    for (const [nome, valor] of Object.entries(entradas)) fixture.componentRef.setInput(nome, valor);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const q = (id: string) => document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('pergunta "Reabrir a MR de P2c?" sem campo de texto, com Confirmar e Cancelar', async () => {
    await montar();
    const dialogo = document.querySelector('[role="dialog"]')!;
    expect(dialogo.textContent).toContain('Reabrir a MR de P2c?');
    expect(dialogo.querySelector('textarea, input')).toBeNull();
    expect(q('reabrir-confirmar')!.textContent).toContain('Confirmar');
    expect(q('reabrir-cancelar')!.textContent).toContain('Cancelar');
  });

  it('Confirmar e Cancelar emitem', async () => {
    await montar();
    let confirmou = 0;
    let cancelou = 0;
    fixture.componentInstance.confirmar.subscribe(() => confirmou++);
    fixture.componentInstance.cancelar.subscribe(() => cancelou++);
    q('reabrir-confirmar')!.click();
    q('reabrir-cancelar')!.click();
    expect([confirmou, cancelou]).toEqual([1, 1]);
  });

  it('enviando: Confirmar fica desativado', async () => {
    await montar({ enviando: true });
    expect(q('reabrir-confirmar')!.disabled).toBe(true);
  });
});
