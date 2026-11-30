import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReprovarEtapaGavetaComponent } from './reprovar-etapa-gaveta.component';

describe('[E3] ReprovarEtapaGavetaComponent', () => {
  let fixture: ComponentFixture<ReprovarEtapaGavetaComponent>;
  const enviar = vi.fn<(m: string) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ReprovarEtapaGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, etapa: 'qa', enviando: false, erro: null, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.enviar.subscribe((m) => enviar(m));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('reprovar-motivo');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => { enviar.mockClear(); cancelar.mockClear(); });

  it('motivo obrigatório: confirmar desativado dizendo o que falta, contador de 2000', async () => {
    await montar();
    expect(q('reprovar-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('reprovar-confirmar').getAttribute('title')).toMatch(/motivo/i);
    expect(q('reprovar-contador').textContent).toContain('0 / 2000');
    await digitar('curto');
    expect(q('reprovar-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('reprovar-contador').textContent).toContain('5 / 2000');
  });

  it('a partir de 10 caracteres habilita e emite o motivo aparado', async () => {
    await montar();
    await digitar('  Regressão no extrato.  ');
    expect(q('reprovar-confirmar').hasAttribute('disabled')).toBe(false);
    q('reprovar-confirmar').click();
    expect(enviar).toHaveBeenCalledWith('Regressão no extrato.');
  });

  it('o campo limita em 2000 caracteres', async () => {
    await montar();
    expect(q<HTMLTextAreaElement>('reprovar-motivo').maxLength).toBe(2000);
  });

  it('mostra o erro da API e o nome da Etapa; cancelar emite', async () => {
    await montar({ etapa: 'hml', erro: 'A Etapa mudou de estado; recarregue e tente de novo.' });
    expect(q('reprovar-erro').getAttribute('role')).toBe('alert');
    expect(q('reprovar-erro').textContent).toContain('A Etapa mudou de estado');
    expect(document.body.textContent).toContain('Reprovar HML');
    q('reprovar-cancelar').click();
    expect(cancelar).toHaveBeenCalled();
  });

  it('enviando desativa a confirmação', async () => {
    await montar({ enviando: true });
    await digitar('Motivo com mais de dez caracteres.');
    expect(q('reprovar-confirmar').hasAttribute('disabled')).toBe(true);
  });
});
