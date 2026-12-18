import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { DesligarGavetaComponent } from './desligar-gaveta.component';

describe('[E7c] DesligarGavetaComponent', () => {
  let fixture: ComponentFixture<DesligarGavetaComponent>;
  const confirmar = vi.fn<(motivo: string) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(DesligarGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, fatia: 'E7', enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.confirmar.subscribe((m) => confirmar(m));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('desligar-motivo');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => { confirmar.mockClear(); cancelar.mockClear(); });

  it('mostra a Fatia e só confirma com motivo de pelo menos 10 caracteres, enviado aparado (critério 12)', async () => {
    await montar();
    expect(q('desligar-gaveta').textContent).toContain('E7');
    expect(q('desligar-confirmar').hasAttribute('disabled')).toBe(true);
    await digitar('curto');
    expect(q('desligar-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('desligar-contador').textContent).toMatch(/faltam 5/);
    await digitar('  flag causou erro em produção ');
    q('desligar-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('flag causou erro em produção');
  });

  it('erro da API (flag.dependente-ligada) fica dentro da gaveta em role=alert (critério 12)', async () => {
    await montar({ erro: 'A Fatia E9 depende de E7 e está ligada.' });
    expect(q('desligar-erro').getAttribute('role')).toBe('alert');
    expect(q('desligar-gaveta').contains(q('desligar-erro'))).toBe(true);
    expect(q('desligar-erro').textContent).toContain('E9 depende de E7');
  });

  it('enviando não reenvia; cancelar emite', async () => {
    await montar({ enviando: true });
    await digitar('motivo bem longo aqui');
    q('desligar-confirmar').click();
    expect(confirmar).not.toHaveBeenCalled();
    q('desligar-cancelar').click();
    expect(cancelar).toHaveBeenCalled();
  });

  it('sem violações de acessibilidade (axe)', async () => {
    await montar({ erro: 'Mensagem da API' });
    const r = await axe.run(q('desligar-gaveta'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations).toEqual([]);
  });
});
