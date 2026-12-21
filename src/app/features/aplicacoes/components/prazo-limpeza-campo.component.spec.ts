import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { ResultadoComando } from '../aplicacoes.service';
import { PrazoLimpezaCampoComponent } from './prazo-limpeza-campo.component';

describe('[E8b] PrazoLimpezaCampoComponent', () => {
  let fixture: ComponentFixture<PrazoLimpezaCampoComponent>;
  let definir: ReturnType<typeof vi.fn<(v: number | null) => Promise<ResultadoComando>>>;
  let raiz: HTMLElement;
  const estavel = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  async function montar(podeEditar = true, resposta: ResultadoComando = { ok: true }) {
    definir = vi.fn(async () => resposta);
    fixture = TestBed.createComponent(PrazoLimpezaCampoComponent);
    fixture.componentRef.setInput('prazoDias', 30);
    fixture.componentRef.setInput('podeEditar', podeEditar);
    fixture.componentRef.setInput('definir', definir);
    raiz = fixture.nativeElement as HTMLElement;
    await estavel();
  }
  const input = () => raiz.querySelector<HTMLInputElement>('[data-testid="prazo-input"]');
  const digitar = async (t: string) => {
    input()!.value = t;
    input()!.dispatchEvent(new Event('input', { bubbles: true }));
    await estavel();
  };
  const salvar = async () => {
    raiz.querySelector<HTMLButtonElement>('[data-testid="prazo-salvar"]')!.click();
    await estavel();
  };

  it('mostra o prazo atual e a ajuda', async () => {
    await montar();
    expect(raiz.textContent).toContain('Prazo da limpeza (dias)');
    expect(input()!.value).toBe('30');
    expect(raiz.textContent).toContain('o bot lembra na issue toda semana');
  });

  it('sem papel não há campo editável nem botão, só o valor', async () => {
    await montar(false);
    expect(input()).toBeNull();
    expect(raiz.querySelector('[data-testid="prazo-salvar"]')).toBeNull();
    expect(raiz.querySelector('[data-testid="prazo-valor"]')?.textContent).toContain('30');
  });

  it.each(['6', '366', 'abc', '', '45,5'])('recusa %j no front sem chamar a API', async (v) => {
    await montar();
    await digitar(v);
    await salvar();
    expect(definir).not.toHaveBeenCalled();
    expect(raiz.querySelector('[data-testid="prazo-erro"]')?.textContent).toMatch(/7 a 365/);
  });

  it('salva o valor válido uma vez por clique, mesmo com cliques repetidos', async () => {
    await montar();
    await digitar('45');
    raiz.querySelector<HTMLButtonElement>('[data-testid="prazo-salvar"]')!.click();
    raiz.querySelector<HTMLButtonElement>('[data-testid="prazo-salvar"]')!.click();
    await estavel();
    expect(definir).toHaveBeenCalledTimes(1);
    expect(definir).toHaveBeenCalledWith(45);
  });

  it('mostra a mensagem da API junto do campo', async () => {
    await montar(true, { ok: false, campo: 'prazoLimpeza', mensagem: 'Informe um prazo de limpeza de 7 a 365 dias.' });
    await digitar('45');
    await salvar();
    expect(raiz.querySelector('[data-testid="prazo-erro"]')?.textContent).toContain('Informe um prazo de limpeza');
  });
});
