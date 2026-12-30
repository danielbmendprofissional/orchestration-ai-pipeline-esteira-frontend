import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReexecutarGavetaComponent } from './reexecutar-gaveta.component';

describe('[E4c] ReexecutarGavetaComponent', () => {
  let fixture: ComponentFixture<ReexecutarGavetaComponent>;
  const enviar = vi.fn<(r: boolean) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ReexecutarGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, etapa: 'hml', enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.enviar.subscribe((r) => enviar(r));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  beforeEach(() => { enviar.mockClear(); cancelar.mockClear(); });

  it('título com a Etapa, caixa Rodar o fluxo inteiro de novo desmarcada e explicação da API', async () => {
    await montar();
    expect(document.body.textContent).toContain('Reexecutar HML');
    expect(q<HTMLInputElement>('reexecutar-reconstruir').checked).toBe(false);
    expect(document.querySelector('label[for="reexecutar-reconstruir"]')!.textContent).toContain('Rodar o fluxo inteiro de novo');
    expect(q('reexecutar-explicacao').textContent).toMatch(/scans/i);
  });

  it('confirmar sem marcar emite false; marcado emite true', async () => {
    await montar();
    q('reexecutar-confirmar').click();
    expect(enviar).toHaveBeenLastCalledWith(false);
    const caixa = q<HTMLInputElement>('reexecutar-reconstruir');
    caixa.click();
    await atualizar();
    q('reexecutar-confirmar').click();
    expect(enviar).toHaveBeenLastCalledWith(true);
  });

  it('enviando: confirmar desativado e não emite', async () => {
    await montar({ enviando: true });
    expect(q('reexecutar-confirmar').hasAttribute('disabled')).toBe(true);
    q('reexecutar-confirmar').click();
    expect(enviar).not.toHaveBeenCalled();
  });

  it('erro da API aparece em role=alert por interpolação', async () => {
    await montar({ erro: 'Requer <b>Aprovador técnico</b>.' });
    expect(q('reexecutar-erro').getAttribute('role')).toBe('alert');
    expect(q('reexecutar-erro').textContent).toContain('<b>Aprovador técnico</b>');
    expect(q('reexecutar-erro').querySelector('b')).toBeNull();
  });

  it('cancelar emite cancelar; cada abertura volta a caixa desmarcada', async () => {
    await montar();
    q('reexecutar-cancelar').click();
    expect(cancelar).toHaveBeenCalledTimes(1);
    q<HTMLInputElement>('reexecutar-reconstruir').click();
    fixture.componentRef.setInput('aberta', false);
    await atualizar();
    fixture.componentRef.setInput('aberta', true);
    await atualizar();
    expect(q<HTMLInputElement>('reexecutar-reconstruir').checked).toBe(false);
  });
});
