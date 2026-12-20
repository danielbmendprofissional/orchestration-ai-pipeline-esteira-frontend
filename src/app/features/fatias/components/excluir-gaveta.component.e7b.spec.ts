import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { ExcluirGavetaComponent } from './excluir-gaveta.component';

describe('[E7b] ExcluirGavetaComponent', () => {
  let fixture: ComponentFixture<ExcluirGavetaComponent>;
  const confirmar = vi.fn<(motivo: string) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { for (let i = 0; i < 3; i++) { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r, 10)); } fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ExcluirGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, codigo: 'Q2', titulo: 'Filtro', enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.confirmar.subscribe((m) => confirmar(m));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('excluir-motivo');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => { confirmar.mockClear(); cancelar.mockClear(); });
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('explica o que acontece, com o foco no título', async () => {
    await montar();
    expect(q('excluir-texto').textContent).toContain('A Fatia fica Excluída; o flag segue desligado e a limpeza do código vira uma Fatia.');
    expect(document.activeElement).toBe(q('excluir-titulo'));
    expect(q('excluir-titulo').textContent).toContain('Q2');
  });

  it('Excluir só habilita com motivo de 10 a 2000 caracteres (aparado), com contador', async () => {
    await montar();
    expect(q('excluir-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('excluir-contador').textContent).toContain('0 / 2000');
    await digitar('curto     ');
    expect(q('excluir-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('excluir-contador').textContent).toContain('faltam 5');
    await digitar('  escopo cancelado pela área  ');
    expect(q('excluir-confirmar').hasAttribute('disabled')).toBe(false);
    q('excluir-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('escopo cancelado pela área');
    expect(q('excluir-motivo').getAttribute('maxlength')).toBe('2000');
  });

  it('um envio por clique: desabilita enquanto enviando', async () => {
    await montar();
    await digitar('escopo cancelado pela área');
    fixture.componentRef.setInput('enviando', true);
    await atualizar();
    expect(q('excluir-confirmar').hasAttribute('disabled')).toBe(true);
    q('excluir-confirmar').click();
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('Cancelar e Esc pedem para fechar', async () => {
    await montar();
    q('excluir-cancelar').click();
    expect(cancelar).toHaveBeenCalledTimes(1);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await atualizar();
    expect(cancelar.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('erro da API dentro da gaveta, texto escapado, sem violações (axe)', async () => {
    await montar({ erro: 'Esta Fatia <b>não</b> aguarda.', titulo: '<i>x</i>' });
    expect(q('excluir-erro').getAttribute('role')).toBe('alert');
    expect(q('excluir-erro').textContent).toContain('<b>não</b>');
    expect(q('excluir-gaveta').querySelector('b, i')).toBeNull();
    expect(document.querySelector('label[for="excluir-motivo"]')).not.toBeNull();
    const r = await axe.run(q('excluir-gaveta'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});
