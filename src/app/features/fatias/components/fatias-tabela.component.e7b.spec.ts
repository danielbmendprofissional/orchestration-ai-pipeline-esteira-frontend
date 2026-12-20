import { TestBed } from '@angular/core/testing';
import type { FatiaDoPainel, LiberacaoDaLinha } from '../fatias.tipos';
import { FatiasTabelaComponent } from './fatias-tabela.component';

const lib = (parcial: Partial<LiberacaoDaLinha> = {}): LiberacaoDaLinha => ({ estado: 'aguardando', idadeDias: 3, liberadaDepois: false, decididaPor: null, excluidaPor: null, motivoExclusao: null, entregaId: 'e1', ...parcial });
const linha = (codigo: string, liberacao: LiberacaoDaLinha, pode = true, estado = 'aguardando-liberacao', titulo = 'Título'): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo, estado, progresso: null, emCorrecao: false, formatoAnterior: false,
  risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true, liberacao, permissoes: { podeLiberar: pode, podeExcluir: pode },
});

describe('[E7b] FatiasTabelaComponent: linhas do menu Aguardando liberação', () => {
  function montar(itens: FatiaDoPainel[], extra: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(FatiasTabelaComponent);
    fixture.componentRef.setInput('itens', itens);
    for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v);
    const eventos: string[] = [];
    for (const nome of ['liberar', 'excluir', 'reexecutarLiberacao', 'reaplicar', 'desligar', 'abrir'] as const) {
      fixture.componentInstance[nome].subscribe((f) => eventos.push(`${nome}:${f.codigo}`));
    }
    fixture.detectChanges();
    return { raiz: fixture.nativeElement as HTMLElement, eventos, fixture };
  }
  const botao = (raiz: HTMLElement, id: string) => raiz.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);

  it('aguardando com permissão: idade "há N dias", Liberar e Excluir com nome acessível; clique não abre a gaveta de detalhes', () => {
    const { raiz, eventos } = montar([linha('Q1', lib({ idadeDias: 12 }))]);
    expect(raiz.querySelector('[data-testid="fatia-idade"]')!.textContent).toContain('há 12 dias');
    expect(botao(raiz, 'liberar-depois')!.getAttribute('aria-label')).toBe('Liberar Q1');
    expect(botao(raiz, 'excluir-fatia')!.getAttribute('aria-label')).toBe('Excluir Q1');
    botao(raiz, 'liberar-depois')!.click();
    botao(raiz, 'excluir-fatia')!.click();
    expect(eventos).toEqual(['liberar:Q1', 'excluir:Q1']);
  });

  it('1 dia no singular, 0 como "hoje"', () => {
    expect(montar([linha('Q1', lib({ idadeDias: 1 }))]).raiz.textContent).toContain('há 1 dia');
    expect(montar([linha('Q1', lib({ idadeDias: 0 }))]).raiz.textContent).toContain('hoje');
  });

  it('sem permissão: linha só leitura, sem nenhum botão de ação (nem desativado)', () => {
    const { raiz } = montar([linha('Q4', lib(), false)]);
    expect(botao(raiz, 'liberar-depois')).toBeNull();
    expect(botao(raiz, 'excluir-fatia')).toBeNull();
    expect(raiz.querySelector('[data-testid="fatia-idade"]')).not.toBeNull();
  });

  it('só uma das permissões: só o botão dela', () => {
    const f = linha('Q1', lib());
    f.permissoes = { podeLiberar: false, podeExcluir: true };
    const { raiz } = montar([f]);
    expect(botao(raiz, 'liberar-depois')).toBeNull();
    expect(botao(raiz, 'excluir-fatia')).not.toBeNull();
  });

  it('enviando desabilita os botões da linha', () => {
    const { raiz } = montar([linha('Q1', lib())], { enviando: true });
    expect(botao(raiz, 'liberar-depois')!.disabled).toBe(true);
    expect(botao(raiz, 'excluir-fatia')!.disabled).toBe(true);
  });

  it('falha ao liberar com permissão: Reexecutar, Reaplicar e Desligar', () => {
    const { raiz, eventos } = montar([linha('Q7', lib({ estado: 'falha-ao-liberar', liberadaDepois: true }), true, 'liberada')]);
    expect(raiz.querySelector('[data-testid="estado-badge"]')!.textContent).toContain('Falha ao liberar');
    expect(botao(raiz, 'liberar-depois')).toBeNull();
    botao(raiz, 'reexecutar-liberacao')!.click();
    botao(raiz, 'reaplicar-flag')!.click();
    botao(raiz, 'desligar-flag')!.click();
    expect(eventos).toEqual(['reexecutarLiberacao:Q7', 'reaplicar:Q7', 'desligar:Q7']);
  });

  it('liberando e liberada: só leitura; liberada depois mostra "sem smoke nem ZAP"; liberada na decisão original não', () => {
    const liberando = montar([linha('Q5', lib({ estado: 'liberando', liberadaDepois: true }), true, 'liberada')]).raiz;
    expect(liberando.querySelector('[data-testid="estado-badge"]')!.textContent).toContain('Liberando…');
    expect(liberando.querySelectorAll('button[data-testid^="liberar"], [data-testid="excluir-fatia"]').length).toBe(0);
    expect(liberando.querySelector('[data-testid="liberada-depois"]')!.textContent).toContain('liberada depois, sem smoke nem ZAP');
    expect(montar([linha('Q6', lib({ estado: 'liberada', liberadaDepois: false }), false, 'liberada')]).raiz.querySelector('[data-testid="liberada-depois"]')).toBeNull();
  });

  it('só a troca de estado é anunciada: a célula do estado é aria-live=polite', () => {
    const { raiz } = montar([linha('Q1', lib())]);
    expect(raiz.querySelector('[data-testid="estado-live"]')!.getAttribute('aria-live')).toBe('polite');
  });

  it('excluída mostra quem e o motivo como texto, nunca HTML', () => {
    const { raiz } = montar([linha('Q8', lib({ estado: 'excluida', excluidaPor: 'Rita <b>Alves</b>', motivoExclusao: 'Escopo <i>cancelado</i> de vez' }), false, 'excluida', 'T <u>x</u>')]);
    const texto = raiz.querySelector('[data-testid="fatia-exclusao"]')!;
    expect(texto.textContent).toContain('Rita <b>Alves</b>');
    expect(texto.textContent).toContain('Escopo <i>cancelado</i> de vez');
    expect(raiz.querySelector('b, i, u')).toBeNull();
    expect(raiz.textContent).toContain('T <u>x</u>');
  });

  it('sem linha de liberação (flag desligada) a tabela não ganha coluna nova', () => {
    const f = linha('P1', lib());
    delete f.liberacao;
    delete f.permissoes;
    f.estado = 'em-execucao';
    expect(montar([f]).raiz.querySelector('[data-testid="coluna-liberacao"]')).toBeNull();
  });
});
