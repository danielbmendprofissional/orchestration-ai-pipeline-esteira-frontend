import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { SubstituirGavetaComponent } from './substituir-gaveta.component';

describe('[E4c] SubstituirGavetaComponent', () => {
  let fixture: ComponentFixture<SubstituirGavetaComponent>;
  const enviar = vi.fn<(motivo: string) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(SubstituirGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, ocupadoPor: 'valuto-api (Entrega 41)', enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.enviar.subscribe((m) => enviar(m));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('substituir-motivo');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => { enviar.mockClear(); cancelar.mockClear(); });

  it('mostra quem será Superado (texto escapado)', async () => {
    await montar({ ocupadoPor: '<b>x</b> Entrega 41' });
    const alvo = q('substituir-alvo');
    expect(alvo.textContent).toContain('<b>x</b> Entrega 41');
    expect(Array.from(alvo.querySelectorAll('b'), (b) => b.textContent)).not.toContain('x');
  });

  it('confirmar desativado sem motivo (vazio ou só espaços)', async () => {
    await montar();
    expect(q('substituir-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('substituir-confirmar').getAttribute('title')).toMatch(/motivo/i);
    await digitar('    ');
    expect(q('substituir-confirmar').hasAttribute('disabled')).toBe(true);
  });

  it('com motivo emite o texto aparado, uma vez só enquanto enviando', async () => {
    await montar();
    await digitar('  urgência da folha  ');
    expect(q('substituir-confirmar').hasAttribute('disabled')).toBe(false);
    q('substituir-confirmar').click();
    expect(enviar).toHaveBeenCalledExactlyOnceWith('urgência da folha');
    fixture.componentRef.setInput('enviando', true);
    await atualizar();
    expect(q('substituir-confirmar').hasAttribute('disabled')).toBe(true);
  });

  it('cancelar e Esc emitem cancelar', async () => {
    await montar();
    q('substituir-cancelar').click();
    expect(cancelar).toHaveBeenCalledTimes(1);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await atualizar();
    expect(cancelar.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('erro da API aparece dentro da gaveta, em role=alert', async () => {
    await montar({ erro: 'O Fluxo não está mais na fila.' });
    expect(q('substituir-erro').getAttribute('role')).toBe('alert');
    expect(q('substituir-erro').textContent).toContain('O Fluxo não está mais na fila.');
  });

  it('o foco entra na gaveta e o motivo tem rótulo; sem violações de acessibilidade (axe)', async () => {
    await montar({ erro: 'x' });
    expect(q('substituir-gaveta').contains(document.activeElement) || document.activeElement?.closest('[role="dialog"]') != null).toBe(true);
    expect(document.querySelector('label[for="substituir-motivo"]')).not.toBeNull();
    const r = await axe.run(q('substituir-gaveta'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});
