import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { CancelarGavetaComponent, type PedidoDeCancelamento } from './cancelar-gaveta.component';

describe('[E6] CancelarGavetaComponent', () => {
  let fixture: ComponentFixture<CancelarGavetaComponent>;
  const enviar = vi.fn<(p: PedidoDeCancelamento) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(CancelarGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, alvo: 'fluxo', nomeDoFluxo: 'valuto-api', temOutroFluxoVivo: false, podeDesvincular: true, enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.enviar.subscribe((p) => enviar(p));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const clicar = async (id: string) => { q(id)!.click(); await atualizar(); };
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('cancelar-motivo')!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  const confirmar = () => q<HTMLButtonElement>('cancelar-confirmar')!;
  beforeEach(() => { enviar.mockClear(); cancelar.mockClear(); });

  it('traz a frase de cada destino e não vem com nenhum escolhido', async () => {
    await montar();
    expect(q('cancelar-destino-reverter')!.closest('label')!.textContent).toMatch(/revert/i);
    expect(q('cancelar-destino-absorver')!.closest('label')!.textContent).toMatch(/Prontas para Entrega/);
    expect(q<HTMLInputElement>('cancelar-destino-reverter')!.checked).toBe(false);
    expect(q<HTMLInputElement>('cancelar-destino-absorver')!.checked).toBe(false);
  });

  it('confirmar fica desativado sem destino ou com motivo fora de 10–2000, com o que falta no title', async () => {
    await montar();
    expect(confirmar().disabled).toBe(true);
    await clicar('cancelar-destino-absorver');
    await digitar('curto');
    expect(confirmar().disabled).toBe(true);
    expect(confirmar().getAttribute('title')).toMatch(/motivo/i);
    await digitar('x'.repeat(2001));
    expect(confirmar().disabled).toBe(true);
    await digitar('negócio desistiu da mudança');
    expect(confirmar().disabled).toBe(false);
  });

  it('Fluxo sem outro Fluxo vivo: emite destino e motivo aparado, sem escopo', async () => {
    await montar();
    await clicar('cancelar-destino-reverter');
    await digitar('  negócio desistiu da mudança  ');
    confirmar().click();
    expect(enviar).toHaveBeenCalledExactlyOnceWith({ destino: 'reverter', motivo: 'negócio desistiu da mudança', escopo: null });
  });

  it('com outro Fluxo vivo o escopo é obrigatório: Entrega inteira ou Desvincular', async () => {
    await montar({ temOutroFluxoVivo: true });
    await clicar('cancelar-destino-absorver');
    await digitar('negócio desistiu da mudança');
    expect(confirmar().disabled).toBe(true);
    expect(confirmar().getAttribute('title')).toMatch(/escopo|Entrega inteira/i);
    await clicar('cancelar-escopo-desvincular');
    expect(confirmar().disabled).toBe(false);
    confirmar().click();
    expect(enviar).toHaveBeenCalledExactlyOnceWith({ destino: 'absorver', motivo: 'negócio desistiu da mudança', escopo: 'desvincular' });
    await clicar('cancelar-escopo-entrega');
    confirmar().click();
    expect(enviar).toHaveBeenLastCalledWith({ destino: 'absorver', motivo: 'negócio desistiu da mudança', escopo: 'entrega-inteira' });
  });

  it('sem podeDesvincular mostra o motivo que a API deu (motivoDeNaoPoder.desvincular)', async () => {
    await montar({ temOutroFluxoVivo: true, podeDesvincular: false, motivoDeNaoDesvincular: 'O Fluxo valuto-frontend depende deste.' });
    expect(q('cancelar-escopo-dependente')!.textContent).toContain('O Fluxo valuto-frontend depende deste.');
  });

  it('sem podeDesvincular a opção some e o escopo fica em Entrega inteira', async () => {
    await montar({ temOutroFluxoVivo: true, podeDesvincular: false });
    expect(q('cancelar-escopo-desvincular')).toBeNull();
    expect(q('cancelar-escopo-dependente')!.textContent).toMatch(/depende/);
    await clicar('cancelar-destino-absorver');
    await digitar('negócio desistiu da mudança');
    confirmar().click();
    expect(enviar).toHaveBeenCalledExactlyOnceWith({ destino: 'absorver', motivo: 'negócio desistiu da mudança', escopo: 'entrega-inteira' });
  });

  it('cancelar a Entrega não pergunta escopo e emite escopo null', async () => {
    await montar({ alvo: 'entrega', temOutroFluxoVivo: true });
    expect(q('cancelar-escopo-entrega')).toBeNull();
    await clicar('cancelar-destino-reverter');
    await digitar('negócio desistiu da mudança');
    confirmar().click();
    expect(enviar).toHaveBeenCalledExactlyOnceWith({ destino: 'reverter', motivo: 'negócio desistiu da mudança', escopo: null });
  });

  it('enquanto enviando o botão fica desativado; erro da API aparece em role=alert e a gaveta segue aberta', async () => {
    await montar({ erro: 'A prd está em execução: espere terminar ou falhar.' });
    expect(q('cancelar-erro')!.getAttribute('role')).toBe('alert');
    expect(q('cancelar-erro')!.textContent).toContain('A prd está em execução');
    await clicar('cancelar-destino-absorver');
    await digitar('negócio desistiu da mudança');
    fixture.componentRef.setInput('enviando', true);
    await atualizar();
    expect(confirmar().disabled).toBe(true);
  });

  it('cancelar emite cancelar; cada abertura é um formulário novo', async () => {
    await montar();
    await clicar('cancelar-destino-absorver');
    await digitar('negócio desistiu da mudança');
    await clicar('cancelar-voltar');
    expect(cancelar).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('aberta', false);
    await atualizar();
    fixture.componentRef.setInput('aberta', true);
    await atualizar();
    expect(q<HTMLTextAreaElement>('cancelar-motivo')!.value).toBe('');
    expect(q<HTMLInputElement>('cancelar-destino-absorver')!.checked).toBe(false);
  });

  it('o motivo tem rótulo e não há violações de acessibilidade (axe)', async () => {
    await montar({ temOutroFluxoVivo: true, erro: 'x' });
    expect(document.querySelector('label[for="cancelar-motivo"]')).not.toBeNull();
    const r = await axe.run(q('cancelar-gaveta')!, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});
