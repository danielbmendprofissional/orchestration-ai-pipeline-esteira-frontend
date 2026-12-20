import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { RollbackGavetaComponent, type PedidoDeRollback } from './rollback-gaveta.component';

describe('[E6] RollbackGavetaComponent', () => {
  let fixture: ComponentFixture<RollbackGavetaComponent>;
  const enviar = vi.fn<(p: PedidoDeRollback) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(RollbackGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, modo: 'fluxo', projeto: 'valuto-api', versao: '1.4.0', shaAlvo: null, fatiasComContract: [], contractAplicado: false, ehMor: false, enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.enviar.subscribe((p) => enviar(p));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const clicar = async (id: string) => { q(id)!.click(); await atualizar(); };
  const digitar = async (id: string, valor: string) => {
    const campo = q<HTMLTextAreaElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  const MOTIVO = 'produção quebrou depois da versão';
  beforeEach(() => { enviar.mockClear(); cancelar.mockClear(); });

  it('mostra o SHA alvo (7 caracteres) e a versão a reverter quando a API informa', async () => {
    await montar({ shaAlvo: 'abc1234def5678' });
    expect(q('rollback-alvo')!.textContent).toContain('abc1234');
    expect(q('rollback-alvo')!.textContent).not.toContain('abc1234d');
    expect(q('rollback-alvo')!.textContent).toContain('1.4.0');
  });

  it('sem SHA conhecido avisa que a Esteira escolhe o Artefato anterior; no modo Entrega diz que é um por Projeto, o front antes da API', async () => {
    await montar();
    expect(q('rollback-alvo')!.textContent).toMatch(/Artefato anterior/);
    await montar({ modo: 'entrega', projeto: null, versao: null });
    expect(q('rollback-gaveta')!.textContent).toMatch(/front antes da API|ordem inversa/i);
  });

  it('mostra o SHA alvo e a versão X.Y.Z do alvo antes de confirmar', async () => {
    await montar({ shaAlvo: '9d1e4c7a22b1', versaoAlvo: '1.3.2' });
    expect(q('rollback-alvo')!.textContent).toContain('9d1e4c7');
    expect(q('rollback-alvo')!.textContent).toContain('1.3.2');
  });

  it('Voltar a Entrega lista o alvo de cada Fluxo publicado', async () => {
    await montar({ modo: 'entrega', projeto: null, versao: null, alvos: [{ projeto: 'valuto-frontend', sha: 'aaaaaaa1111', versao: '2.0.1' }, { projeto: 'valuto-api', sha: 'bbbbbbb2222', versao: null }] });
    const lista = q('rollback-alvos')!.textContent!;
    expect(lista).toContain('valuto-frontend');
    expect(lista).toContain('aaaaaaa');
    expect(lista).toContain('2.0.1');
    expect(lista).toContain('valuto-api');
    expect(lista).toContain('bbbbbbb');
  });

  it('sem alvo não deixa continuar, mesmo com motivo válido', async () => {
    await montar({ semAlvo: true });
    await digitar('rollback-motivo', MOTIVO);
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
    expect(q('rollback-continuar')!.getAttribute('title')).toMatch(/alvo|anterior/i);
    expect(q('rollback-sem-alvo')).not.toBeNull();
  });

  it('continuar fica desativado sem motivo de 10 a 2000 caracteres', async () => {
    await montar();
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
    await digitar('rollback-motivo', 'curto');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
    await digitar('rollback-motivo', 'x'.repeat(2001));
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
    await digitar('rollback-motivo', MOTIVO);
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(false);
  });

  it('confirmação em dois passos: continuar só mostra o aviso; só o segundo botão emite', async () => {
    await montar();
    await digitar('rollback-motivo', `  ${MOTIVO}  `);
    await clicar('rollback-continuar');
    expect(enviar).not.toHaveBeenCalled();
    expect(q('rollback-passo-confirmacao')!.textContent).toMatch(/produção/);
    expect(q('rollback-passo-confirmacao')!.textContent).toContain(MOTIVO);
    q('rollback-confirmar')!.click();
    expect(enviar).toHaveBeenCalledExactlyOnceWith({ motivo: MOTIVO, ignorarContract: false, motivoContract: null });
  });

  it('voltar do segundo passo mantém o motivo digitado', async () => {
    await montar();
    await digitar('rollback-motivo', MOTIVO);
    await clicar('rollback-continuar');
    await clicar('rollback-voltar-passo');
    expect(q<HTMLTextAreaElement>('rollback-motivo')!.value).toBe(MOTIVO);
    expect(q('rollback-passo-confirmacao')).toBeNull();
  });

  it('Fatia com contract: aviso de bloqueio; sem ser MOR continuar fica desativado e não há "seguir mesmo assim"', async () => {
    await montar({ fatiasComContract: ['E7', 'E6'], contractAplicado: true });
    expect(q('rollback-aviso-contract')!.textContent).toContain('E7');
    expect(q('rollback-aviso-contract')!.textContent).toContain('E6');
    expect(q('rollback-ignorar-contract')).toBeNull();
    await digitar('rollback-motivo', MOTIVO);
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
    expect(q<HTMLButtonElement>('rollback-continuar')!.getAttribute('title')).toMatch(/contract/);
  });

  it('MOR vê "seguir mesmo assim"; marcar pede motivo próprio e envia ignorarContract', async () => {
    await montar({ fatiasComContract: ['E7'], contractAplicado: true, ehMor: true });
    await digitar('rollback-motivo', MOTIVO);
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
    await clicar('rollback-ignorar-contract');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
    await digitar('rollback-motivo-contract', 'o MOR assume o risco do contract');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(false);
    await clicar('rollback-continuar');
    q('rollback-confirmar')!.click();
    expect(enviar).toHaveBeenCalledExactlyOnceWith({ motivo: MOTIVO, ignorarContract: true, motivoContract: 'o MOR assume o risco do contract' });
  });

  it('contract descoberto pela API (contractAplicado sem Fatia no Fluxo) também mostra o campo ao MOR', async () => {
    await montar({ contractAplicado: true, ehMor: true, fatiasComContract: [] });
    expect(q('rollback-ignorar-contract')).not.toBeNull();
  });

  it('erro da API volta ao primeiro passo e aparece em role=alert', async () => {
    await montar();
    await digitar('rollback-motivo', MOTIVO);
    await clicar('rollback-continuar');
    fixture.componentRef.setInput('erro', 'Não há versão anterior em produção para voltar.');
    await atualizar();
    expect(q('rollback-passo-confirmacao')).toBeNull();
    expect(q('rollback-erro')!.getAttribute('role')).toBe('alert');
    expect(q('rollback-erro')!.textContent).toContain('Não há versão anterior');
  });

  it('enviando desativa o segundo botão; cancelar emite cancelar', async () => {
    await montar();
    await digitar('rollback-motivo', MOTIVO);
    await clicar('rollback-continuar');
    fixture.componentRef.setInput('enviando', true);
    await atualizar();
    expect(q<HTMLButtonElement>('rollback-confirmar')!.disabled).toBe(true);
    await clicar('rollback-cancelar');
    expect(cancelar).toHaveBeenCalledTimes(1);
  });

  it('sem violações de acessibilidade (axe) nos dois passos', async () => {
    await montar({ fatiasComContract: ['E7'], contractAplicado: true, ehMor: true, erro: 'x' });
    expect(document.querySelector('label[for="rollback-motivo"]')).not.toBeNull();
    let r = await axe.run(q('rollback-gaveta')!, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    await montar();
    await digitar('rollback-motivo', MOTIVO);
    await clicar('rollback-continuar');
    r = await axe.run(q('rollback-gaveta')!, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});
