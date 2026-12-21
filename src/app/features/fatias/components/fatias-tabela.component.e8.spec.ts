import { TestBed } from '@angular/core/testing';
import { FatiasTabelaComponent } from './fatias-tabela.component';
import type { FatiaDoPainel } from '../fatias.tipos';

const fatia = (parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'X1', titulo: 'Fatia', estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: true, permissoes: { podeLiberar: false, podeExcluir: true }, ...parcial,
});

function montar(itens: FatiaDoPainel[], entradas: Record<string, unknown> = {}) {
  const f = TestBed.createComponent(FatiasTabelaComponent);
  f.componentRef.setInput('itens', itens);
  for (const [k, v] of Object.entries({ excluirProntaLigada: true, gitlabBase: 'https://gl.local', ...entradas })) f.componentRef.setInput(k, v);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement };
}
const ids = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));

describe('[E8] FatiasTabelaComponent Excluir Fatia Pronta', () => {
  it('botão Excluir só com podeExcluir, só em Pronta fora de Entrega e só com E8 ligada', () => {
    const { el } = montar([
      fatia({ codigo: 'A1' }),
      fatia({ codigo: 'A2', flag: false }),
      fatia({ codigo: 'A3', permissoes: { podeLiberar: false, podeExcluir: false } }),
      fatia({ codigo: 'A4', entregaId: 'e1' }),
      fatia({ codigo: 'A5', estado: 'em-revisao' }),
    ]);
    const rotulos = ids(el, 'excluir-fatia').map((b) => b.getAttribute('aria-label'));
    expect(rotulos).toEqual(['Excluir A1', 'Excluir A2']);
    expect(el.querySelectorAll('button[disabled][data-testid="excluir-fatia"]').length).toBe(0);
    const desligada = montar([fatia()], { excluirProntaLigada: false });
    expect(ids(desligada.el, 'excluir-fatia')).toHaveLength(0);
  });

  it('o clique emite a Fatia', () => {
    const { f, el } = montar([fatia({ codigo: 'A1' })]);
    const emitidas: string[] = [];
    f.componentInstance.excluir.subscribe((x) => emitidas.push(x.codigo));
    ids(el, 'excluir-fatia')[0].click();
    expect(emitidas).toEqual(['A1']);
  });

  it('Fatia Excluída mostra badge, quem, motivo, idade, link da issue e o aviso de bloqueio (sem flag)', () => {
    const { el } = montar([
      fatia({
        codigo: 'V16', estado: 'excluida',
        exclusao: { excluidaPor: 'Rita Alves', motivo: 'Escopo <b>cancelado</b>', idadeDias: 3, semFlag: true, issueDeLimpeza: { numero: 9, link: '/ws/-/issues/9' }, podePedirLimpeza: false },
      }),
    ]);
    expect(el.textContent).toContain('Excluída');
    const t = ids(el, 'fatia-exclusao-e8')[0];
    expect(t.textContent).toContain('Rita Alves');
    expect(t.textContent).toContain('há 3 dias');
    expect(t.textContent).toContain('Escopo <b>cancelado</b>');
    expect(t.querySelector('b')).toBeNull();
    expect(ids(el, 'exclusao-issue')[0].getAttribute('href')).toBe('https://gl.local/ws/-/issues/9');
    expect(ids(el, 'exclusao-bloqueia')[0].textContent).toContain('Bloqueia abrir Entrega do Projeto até a limpeza');
    expect(ids(el, 'pedir-limpeza-linha')).toHaveLength(0);
  });

  it('Excluída com flag não avisa bloqueio; sem issue oferece Pedir a limpeza de novo e emite', () => {
    const { f, el } = montar([
      fatia({ codigo: 'V17', estado: 'excluida', permissoes: { podeLiberar: false, podeExcluir: false }, exclusao: { excluidaPor: 'Rita', motivo: 'não vai mais', idadeDias: 0, semFlag: false, issueDeLimpeza: null, podePedirLimpeza: true } }),
    ]);
    expect(ids(el, 'exclusao-bloqueia')).toHaveLength(0);
    expect(ids(el, 'exclusao-issue')).toHaveLength(0);
    const emitidas: string[] = [];
    f.componentInstance.pedirLimpeza.subscribe((x) => emitidas.push(x.codigo));
    ids(el, 'pedir-limpeza-linha')[0].click();
    expect(emitidas).toEqual(['V17']);
  });

  it('sem permissão não há Pedir a limpeza de novo', () => {
    const { el } = montar([
      fatia({ estado: 'excluida', permissoes: { podeLiberar: false, podeExcluir: false }, exclusao: { excluidaPor: 'Rita', motivo: 'não vai mais', idadeDias: 2, semFlag: true, issueDeLimpeza: null, podePedirLimpeza: false } }),
    ]);
    expect(ids(el, 'pedir-limpeza-linha')).toHaveLength(0);
  });
});
