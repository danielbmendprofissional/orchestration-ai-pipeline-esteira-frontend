import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { DesligarDialogoComponent, type PedidoDeDesligar } from './desligar-dialogo.component';

describe('DesligarDialogoComponent', () => {
  let fixture: ComponentFixture<DesligarDialogoComponent>;
  const confirmar = vi.fn<(p: PedidoDeDesligar) => void>();
  const dois = [
    { id: 'a', nome: 'app-api', stack: 'api' },
    { id: 'f', nome: 'app-front', stack: 'front' },
  ];
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(DesligarDialogoComponent);
    for (const [k, v] of Object.entries({ aberto: true, fatia: 'E7', projetos: dois, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.confirmar.subscribe((p) => confirmar(p));
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const marcar = async (i: number) => { document.querySelectorAll<HTMLInputElement>('[data-testid="desligar-projeto"]')[i].click(); await atualizar(); };
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('desligar-motivo');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => confirmar.mockClear());
  afterEach(() => fixture.destroy());

  it('só API: avisa que o front fica ligado e envia só o Projeto marcado', async () => {
    await montar();
    await digitar('  regressão em produção ');
    expect(q('desligar-confirmar').hasAttribute('disabled')).toBe(true);
    await marcar(0);
    expect(q('desligar-aviso').textContent).toContain('API desligada');
    q('desligar-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith({ motivo: 'regressão em produção', projetos: ['a'] });
  });

  it('os dois marcados desligam a Fatia inteira, sem aviso', async () => {
    await montar();
    await marcar(0);
    await marcar(1);
    await digitar('regressão em produção');
    expect(q('desligar-aviso')).toBeNull();
    q('desligar-confirmar').click();
    expect(confirmar).toHaveBeenCalledWith({ motivo: 'regressão em produção', projetos: null });
  });

  it('o erro da API fica dentro do diálogo e não há violação de acessibilidade', async () => {
    await montar({ erro: 'Mensagem da API' });
    expect(q('desligar-erro').getAttribute('role')).toBe('alert');
    const r = await axe.run(q('desligar-dialogo'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations).toEqual([]);
  });
});
