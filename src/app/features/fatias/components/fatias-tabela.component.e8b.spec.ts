import { TestBed } from '@angular/core/testing';
import { FatiasTabelaComponent } from './fatias-tabela.component';
import type { FatiaDoPainel } from '../fatias.tipos';

const fatia = (parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'X1', titulo: 'Fatia', estado: 'excluida', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: true, permissoes: { podeLiberar: false, podeExcluir: false },
  exclusao: { excluidaPor: 'Ana', motivo: 'escopo', idadeDias: 45, semFlag: false, issueDeLimpeza: { numero: 9, link: '/ws/-/issues/9' }, podePedirLimpeza: false, limpezaPendente: true, vencida: true, prazoDias: 30 },
  ...parcial,
});
function montar(itens: FatiaDoPainel[]) {
  const f = TestBed.createComponent(FatiasTabelaComponent);
  f.componentRef.setInput('itens', itens);
  f.componentRef.setInput('excluirProntaLigada', true);
  f.componentRef.setInput('gitlabBase', 'https://gl.local');
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}
const vencidas = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('[data-testid="fatia-vencida"]'));

describe('[E8b] FatiasTabelaComponent: destaque Vencida', () => {
  it('critério 3: Fatia excluída vencida ganha badge com ícone, texto e o prazo; dentro do prazo não', () => {
    const el = montar([
      fatia({ codigo: 'V1' }),
      fatia({ codigo: 'D1', exclusao: { ...fatia().exclusao!, vencida: false, idadeDias: 5 } }),
    ]);
    const b = vencidas(el);
    expect(b).toHaveLength(1);
    expect(b[0].textContent).toContain('Vencida há 45 dias');
    expect(b[0].textContent).toContain('Prazo da Aplicação: 30 dias');
    expect(b[0].querySelector('ng-icon')).not.toBeNull();
    expect(b[0].closest('[data-codigo]')!.getAttribute('data-codigo')).toBe('V1');
  });

  it('critério 3: Fatia aguardando vencida ganha o mesmo badge', () => {
    const el = montar([fatia({
      estado: 'aguardando-liberacao', exclusao: null,
      liberacao: { estado: 'aguardando', idadeDias: 40, liberadaDepois: false, entregaId: 'e', vencida: true, prazoDias: 30 },
    })]);
    expect(vencidas(el)[0].textContent).toContain('Vencida há 40 dias');
  });

  it('critério 11: sem os campos novos (flag desligada) nenhum badge', () => {
    const el = montar([fatia({ exclusao: { excluidaPor: 'Ana', motivo: 'm', idadeDias: 99, semFlag: false, issueDeLimpeza: null, podePedirLimpeza: false } })]);
    expect(vencidas(el)).toHaveLength(0);
  });

  it('critério 12: linha excluída sem issue mostra Pedir a limpeza de novo só com podePedirLimpeza (ramo aguardando também)', () => {
    const base = fatia().exclusao!;
    const el = montar([
      fatia({ codigo: 'R1', exclusao: { ...base, issueDeLimpeza: null, podePedirLimpeza: true } }),
      fatia({ codigo: 'R2', exclusao: { ...base, issueDeLimpeza: null, podePedirLimpeza: false } }),
    ]);
    expect(Array.from(el.querySelectorAll('[data-testid="pedir-limpeza-linha"]')).map((b) => b.getAttribute('aria-label'))).toEqual(['Pedir a limpeza de R1 de novo']);
    expect(el.textContent).toContain('há 45 dias');
    expect(el.textContent).toContain('Ana');
    expect(el.textContent).toContain('escopo');
  });
});
