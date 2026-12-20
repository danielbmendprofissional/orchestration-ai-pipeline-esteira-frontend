import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { LiberarDepoisGavetaComponent } from './liberar-depois-gaveta.component';

describe('[E7b] LiberarDepoisGavetaComponent', () => {
  let fixture: ComponentFixture<LiberarDepoisGavetaComponent>;
  const confirmar = vi.fn<(motivo: string | null) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { for (let i = 0; i < 3; i++) { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r, 10)); } fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(LiberarDepoisGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, codigo: 'Q1', titulo: 'Exportação', repositorios: ['api'], enviando: false, erro: null, pedeMotivo: false, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.confirmar.subscribe((m) => confirmar(m));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('liberar-depois-motivo');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => { confirmar.mockClear(); cancelar.mockClear(); });
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('avisa que não roda smoke nem ZAP e que fica registrado com o nome', async () => {
    await montar();
    const aviso = q('liberar-depois-aviso').textContent!;
    expect(aviso).toContain('não roda smoke nem ZAP');
    expect(aviso).toContain('por sua conta e risco');
    expect(aviso).toContain('seu nome');
    expect(q('liberar-depois-titulo').textContent).toContain('Q1');
  });

  it('api + frontend diz que liga a API e depois o front; só api não diz', async () => {
    await montar({ repositorios: ['api', 'frontend'] });
    expect(q('liberar-depois-ordem').textContent).toContain('liga a API e depois o front');
    await montar({ repositorios: ['api'] });
    expect(document.querySelector('[data-testid="liberar-depois-ordem"]')).toBeNull();
  });

  it('o foco entra no título; título e texto vindos da API ficam como texto', async () => {
    await montar({ titulo: '<img src=x onerror=alert(1)>', codigo: 'Q<b>1</b>' });
    expect(document.activeElement).toBe(q('liberar-depois-titulo'));
    expect(q('liberar-depois-gaveta').querySelector('img, b')).toBeNull();
    expect(q('liberar-depois-gaveta').textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('sem pedir motivo não mostra o campo e emite null, uma vez só enquanto enviando', async () => {
    await montar();
    expect(document.querySelector('[data-testid="liberar-depois-motivo"]')).toBeNull();
    q('liberar-depois-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith(null);
    fixture.componentRef.setInput('enviando', true);
    await atualizar();
    expect(q('liberar-depois-confirmar').hasAttribute('disabled')).toBe(true);
    q('liberar-depois-confirmar').click();
    expect(confirmar).toHaveBeenCalledTimes(1);
  });

  it('pedindo motivo (autoaprovação) explica, exige o texto e emite aparado', async () => {
    await montar({ pedeMotivo: true });
    expect(q('liberar-depois-autoaprovacao').textContent).toContain('autoaprovação');
    expect(q('liberar-depois-confirmar').hasAttribute('disabled')).toBe(true);
    await digitar('  urgência da folha de pagamento  ');
    expect(q('liberar-depois-confirmar').hasAttribute('disabled')).toBe(false);
    q('liberar-depois-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('urgência da folha de pagamento');
  });

  it('Cancelar e Esc pedem para fechar', async () => {
    await montar();
    q('liberar-depois-cancelar').click();
    expect(cancelar).toHaveBeenCalledTimes(1);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await atualizar();
    expect(cancelar.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('o erro da API fica dentro da gaveta, em role=alert; sem violações de acessibilidade (axe)', async () => {
    await montar({ erro: 'A Fatia de que esta depende ainda não foi liberada.', pedeMotivo: true });
    expect(q('liberar-depois-erro').getAttribute('role')).toBe('alert');
    expect(q('liberar-depois-gaveta').contains(q('liberar-depois-erro'))).toBe(true);
    expect(document.querySelector('label[for="liberar-depois-motivo"]')).not.toBeNull();
    const r = await axe.run(q('liberar-depois-gaveta'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});
