import type { FatiaDoPainel, LiberacaoDaLinha } from '../fatias.tipos';
import { montarOperacoes } from './fatia-operacoes.harness.spec-helper';

const lib = (parcial: Partial<LiberacaoDaLinha> = {}): LiberacaoDaLinha => ({ estado: 'aguardando', idadeDias: 3, liberadaDepois: false, entregaId: 'e1', ...parcial });
const linha = (codigo: string, liberacao: LiberacaoDaLinha, pode = true, estado = 'aguardando-liberacao', titulo = 'Título'): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo, estado, progresso: null, emCorrecao: false, formatoAnterior: false,
  risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true, liberacao, permissoes: { podeLiberar: pode, podeExcluir: pode },
});

describe('[E7b] FatiaOperacoesComponent: Fatias do menu Aguardando liberação', () => {
  const montar = (itens: FatiaDoPainel[], extra: Record<string, unknown> = {}) => montarOperacoes(itens, extra);
  const botao = (raiz: HTMLElement, id: string) => raiz.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);

  it('aguardando com permissão: idade "há N dias", Liberar e Excluir com nome acessível; o clique pede a ação', () => {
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
    const { raiz, eventos } = montar([linha('Q7', lib({ estado: 'falha-ao-liberar', liberadaDepois: true }), true, 'liberada')], { podeDesligar: true });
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

  it('liberando com pipeline: link para acompanhar em nova aba; sem link quando a API não manda', () => {
    const com = montar([linha('Q5', lib({ estado: 'liberando', pipelineUrl: 'https://gitlab.com/g/p/-/pipelines/7' }), true, 'liberada')]).raiz;
    const link = com.querySelector<HTMLAnchorElement>('[data-testid="liberacao-pipeline"]')!;
    expect(link.getAttribute('href')).toBe('https://gitlab.com/g/p/-/pipelines/7');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.textContent).toContain('Acompanhar a pipeline');
    expect(montar([linha('Q5', lib({ estado: 'liberando' }), true, 'liberada')]).raiz.querySelector('[data-testid="liberacao-pipeline"]')).toBeNull();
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


});
