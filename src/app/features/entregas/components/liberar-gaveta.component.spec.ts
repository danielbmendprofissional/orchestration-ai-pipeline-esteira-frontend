import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { LiberarGavetaComponent } from './liberar-gaveta.component';

describe('[E7c] LiberarGavetaComponent', () => {
  let fixture: ComponentFixture<LiberarGavetaComponent>;
  const confirmar = vi.fn<(motivo: string | null) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(LiberarGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, fatias: ['E7', 'E9'], autoaprovacao: false, enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.confirmar.subscribe((m) => confirmar(m));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (id: string, valor: string) => {
    const campo = q<HTMLTextAreaElement>(id);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => { confirmar.mockClear(); cancelar.mockClear(); });

  it('lista o que será ligado, na ordem recebida, e confirma sem motivo (critério 6)', async () => {
    await montar();
    const itens = [...document.querySelectorAll('[data-testid="liberar-item"]')].map((n) => n.textContent!.trim());
    expect(itens).toHaveLength(2);
    expect(itens[0]).toContain('E7');
    expect(itens[1]).toContain('E9');
    expect(document.querySelector('[data-testid="liberar-motivo"]')).toBeNull();
    q('liberar-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('lista vazia: "Concluir sem liberar nada", com texto das Aguardando liberação (critério 7)', async () => {
    await montar({ fatias: [] });
    expect(document.querySelector('[data-testid="liberar-item"]')).toBeNull();
    expect(q('liberar-vazia').textContent).toMatch(/Aguardando liberação/);
    expect(q('liberar-confirmar').textContent).toContain('Concluir sem liberar nada');
    q('liberar-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('autoaprovação do MOR exige motivo (mínimo 10) e o envia aparado (critério 8)', async () => {
    await montar({ autoaprovacao: true });
    expect(q('liberar-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('liberar-aviso-autoaprovacao').textContent).toMatch(/autoaprovação/i);
    await digitar('liberar-motivo', 'curto');
    expect(q('liberar-confirmar').hasAttribute('disabled')).toBe(true);
    await digitar('liberar-motivo', '  liberação combinada com o negócio ');
    expect(q('liberar-confirmar').hasAttribute('disabled')).toBe(false);
    q('liberar-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('liberação combinada com o negócio');
  });

  it('erro da API em role=alert; enviando desativa; cancelar emite', async () => {
    await montar({ erro: 'Libere E7 no projeto api antes.' });
    expect(q('liberar-erro').getAttribute('role')).toBe('alert');
    expect(q('liberar-erro').textContent).toContain('Libere E7 no projeto api');
    q('liberar-cancelar').click();
    expect(cancelar).toHaveBeenCalled();
    await montar({ enviando: true });
    expect(q('liberar-confirmar').hasAttribute('disabled')).toBe(true);
    q('liberar-confirmar').click();
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('sem violações de acessibilidade (axe)', async () => {
    await montar({ autoaprovacao: true });
    const r = await axe.run(q('liberar'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations).toEqual([]);
  });
});
