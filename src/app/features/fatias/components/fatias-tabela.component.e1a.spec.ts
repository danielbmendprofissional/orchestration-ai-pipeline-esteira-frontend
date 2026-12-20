import { TestBed } from '@angular/core/testing';
import type { FatiaDoPainel } from '../fatias.tipos';
import { FatiasTabelaComponent } from './fatias-tabela.component';

const fatia = (codigo: string, extra: Partial<FatiaDoPainel> = {}, aplicacaoId = 'a1'): FatiaDoPainel => ({
  aplicacaoId, aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: `Título ${codigo}`, estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: true, dependeDe: [], entregaId: null, ...extra,
});

describe('[E1a] FatiasTabelaComponent: caixas de seleção', () => {
  function montar(itens: FatiaDoPainel[], extra: { selecionavel?: boolean; selecionadas?: string[]; aplicacaoDaSelecao?: string | null } = {}) {
    const fixture = TestBed.createComponent(FatiasTabelaComponent);
    fixture.componentRef.setInput('itens', itens);
    fixture.componentRef.setInput('selecionavel', extra.selecionavel ?? true);
    fixture.componentRef.setInput('selecionadas', new Set(extra.selecionadas ?? []));
    fixture.componentRef.setInput('aplicacaoDaSelecao', extra.aplicacaoDaSelecao ?? null);
    const alternar = vi.fn();
    fixture.componentInstance.alternar.subscribe(alternar);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    return { raiz, alternar, caixa: (codigo: string) => raiz.querySelector<HTMLInputElement>(`[data-codigo="${codigo}"] [data-testid="fatia-selecao"]`) };
  }

  it('sem selecionavel (flag desligada): nenhuma caixa nem coluna', () => {
    const { raiz } = montar([fatia('V6')], { selecionavel: false });
    expect(raiz.querySelector('[data-testid="fatia-selecao"]')).toBeNull();
    expect(Array.from(raiz.querySelectorAll('thead th')).map((t) => t.textContent?.trim())).not.toContain('Selecionar');
  });

  it('uma caixa por linha, com nome acessível, marcada só quando escolhida', () => {
    const { caixa } = montar([fatia('V6'), fatia('V7')], { selecionadas: ['a1V7'] });
    expect(caixa('V6')!.checked).toBe(false);
    expect(caixa('V7')!.checked).toBe(true);
    expect(caixa('V6')!.getAttribute('aria-label')).toBe('Selecionar V6');
  });

  it('Fatia sem flag: marcada e travada, com o motivo', () => {
    const { caixa } = montar([fatia('V8', { flag: false })]);
    expect(caixa('V8')!.checked).toBe(true);
    expect(caixa('V8')!.disabled).toBe(true);
    expect(caixa('V8')!.getAttribute('title')).toBe('Fatia sem flag: vai em toda Entrega do Projeto');
  });

  it('linha de limpeza (<código>-L) sem flag não trava, como na Abertura', () => {
    const { caixa } = montar([fatia('V8-L', { flag: false })]);
    expect(caixa('V8-L')!.disabled).toBe(false);
    expect(caixa('V8-L')!.checked).toBe(false);
    expect(caixa('V8-L')!.getAttribute('title')).toBeNull();
  });

  it('Fatia numa Entrega: sem caixa, com o aviso', () => {
    const { caixa, raiz } = montar([fatia('V9', { entregaId: 'e1' })]);
    expect(caixa('V9')).toBeNull();
    expect(raiz.querySelector('[data-codigo="V9"]')!.textContent).toContain('Em Entrega');
  });

  it('com seleção em uma Aplicação, as caixas das outras ficam travadas', () => {
    const { caixa } = montar([fatia('V6'), fatia('X1', {}, 'a2')], { selecionadas: ['a1V6'], aplicacaoDaSelecao: 'a1' });
    expect(caixa('V6')!.disabled).toBe(false);
    expect(caixa('X1')!.disabled).toBe(true);
    expect(caixa('X1')!.getAttribute('title')).toBe('A Entrega é de uma Aplicação só');
  });

  it('marcar emite a Fatia e não abre a gaveta', () => {
    const f = fatia('V6');
    const fixture = TestBed.createComponent(FatiasTabelaComponent);
    fixture.componentRef.setInput('itens', [f]);
    fixture.componentRef.setInput('selecionavel', true);
    const alternar = vi.fn();
    const abrir = vi.fn();
    fixture.componentInstance.alternar.subscribe(alternar);
    fixture.componentInstance.abrir.subscribe(abrir);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('[data-testid="fatia-selecao"]').click();
    expect(alternar).toHaveBeenCalledWith(f);
    expect(abrir).not.toHaveBeenCalled();
  });
});
