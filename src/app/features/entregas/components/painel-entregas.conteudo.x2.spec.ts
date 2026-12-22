import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { PainelDeEntregas } from '../painel-entregas.tipos';
import { PainelEntregasComponent } from './painel-entregas.component';

const ID_A = '019a0000-0000-7000-8000-0000000000a1';
const ID_B = '019a0000-0000-7000-8000-0000000000b2';
const semanas = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'];

const dados = (over: Partial<PainelDeEntregas> = {}): PainelDeEntregas => ({
  indicadores: {
    abertas: { total: 9, aplicacoes: 2 },
    aguardandoVoce: { total: 2, porTipo: [{ tipo: 'aprovar-etapa', total: 2 }] },
    bloqueadasOuComFalha: {
      total: 4,
      entregas: [{ id: ID_A, nome: 'Cadastro de cartões', motivo: 'Gate bloqueou' }, { id: ID_B, nome: 'Outra', motivo: 'x' }, { id: 'c', nome: 'Terceira', motivo: 'x' }],
    },
    tempoMedioAteProducao: { horas: 52.5, amostra: 9 },
  },
  publicacoesPorSemana: semanas.map((semana, i) => ({ semana, total: i })),
  gatePorSemana: semanas.map((semana, i) => ({ semana, liberado: i + 1, bloqueado: 1 })),
  tempoPorEtapa: [{ etapa: 'qa', horas: 6, amostra: 9 }, { etapa: 'liberacao', horas: null, amostra: 0 }],
  ambientes: [
    {
      projeto: { id: 'p1', nome: 'valuto-api' }, aplicacao: { id: 'a', nome: 'Valuto' },
      qa: { estado: 'ocupado', entregaId: ID_A, entregaNome: 'Cadastro de cartões', versao: '3.8.0' },
      hml: { estado: 'em-fila', entregaId: ID_B, entregaNome: 'Pix' },
      prd: { estado: 'livre', versao: '3.7.0' },
    },
    {
      projeto: { id: 'p2', nome: 'valuto-front' }, aplicacao: { id: 'a', nome: 'Valuto' },
      qa: { estado: 'bloqueado', entregaId: ID_B, entregaNome: 'Pix' }, hml: { estado: 'livre' }, prd: { estado: 'livre' },
    },
  ],
  ...over,
});

describe('[X2] conteúdo do painel de indicadores', () => {
  const montar = (d: PainelDeEntregas) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PainelEntregasComponent);
    fixture.componentRef.setInput('estado', 'ok');
    fixture.componentRef.setInput('dados', d);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const q = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const todos = (el: HTMLElement, id: string) => Array.from(el.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));

  it('14: mostra os quatro cartões; Aguardando você leva à rota da E3b e Bloqueadas lista até 3 nomes e o total', () => {
    const el = montar(dados());
    expect(q(el, 'cartao-abertas')!.textContent).toContain('9');
    expect(q(el, 'cartao-aguardando')!.getAttribute('href')).toBe('/aguardando');
    expect(q(el, 'cartao-aguardando')!.textContent).toContain('2');
    expect(q(el, 'cartao-bloqueadas')!.textContent).toContain('4');
    expect(todos(el, 'bloqueada-link').map((a) => a.textContent!.trim())).toEqual(['Cadastro de cartões', 'Outra', 'Terceira']);
    expect(q(el, 'cartao-tempo-medio')!.textContent).toContain('2,2 dias');
  });

  it('14: Aguardando você rotula os tipos reais da caixa da E3b, sem mostrar o código bruto', () => {
    const base = dados();
    const tipos = ['aprovar-fatia', 'hotfix-pronto', 'confirmar-producao', 'aprovar-etapa', 'aprovar-excecao', 'liberar-fatias'];
    const el = montar(dados({ indicadores: { ...base.indicadores, aguardandoVoce: { total: 6, porTipo: tipos.map((tipo) => ({ tipo, total: 1 })) } } }));
    const texto = q(el, 'cartao-aguardando')!.textContent!;
    for (const tipo of tipos) expect(texto).not.toContain(tipo);
    expect(texto).toContain('Fatia em revisão');
  });

  it('14: sem decisões do gate a legenda Liberado/Bloqueado não aparece', () => {
    const el = montar(dados({ gatePorSemana: semanas.map((semana) => ({ semana, liberado: 0, bloqueado: 0 })) }));
    expect(q(el, 'grafico-gate')!.textContent).toContain('Sem decisões do gate');
    expect(q(el, 'grafico-gate')!.textContent).not.toContain('Liberado');
  });

  it('14: com decisões a legenda aparece; a amostra do tempo médio fala em publicações, não em Entregas', () => {
    const el = montar(dados());
    expect(q(el, 'grafico-gate')!.textContent).toContain('Liberado');
    expect(q(el, 'cartao-tempo-medio')!.textContent).toContain('9 publicações');
    expect(q(el, 'cartao-tempo-medio')!.textContent).not.toContain('Entregas');
  });

  it('14: sem aguardandoVoce o cartão não aparece; tempo médio sem amostra mostra "—"', () => {
    const base = dados();
    const el = montar(dados({ indicadores: { ...base.indicadores, aguardandoVoce: undefined, tempoMedioAteProducao: { horas: null, amostra: 0 } } }));
    expect(q(el, 'cartao-aguardando')).toBeNull();
    expect(q(el, 'cartao-tempo-medio')!.textContent).toContain('—');
    expect(q(el, 'cartao-tempo-medio')!.textContent).toContain('sem amostra');
  });

  it('14: os dois gráficos têm role=img, aria-label e tabela equivalente oculta', () => {
    const el = montar(dados());
    for (const id of ['grafico-publicacoes', 'grafico-gate']) {
      const g = q(el, id)!;
      const img = g.querySelector('[role="img"]')!;
      expect(img.getAttribute('aria-label')).toBeTruthy();
      const tabela = g.querySelector('table.sr-only')!;
      expect(tabela.querySelectorAll('tbody tr')).toHaveLength(8);
    }
    expect(q(el, 'grafico-gate')!.querySelector('table.sr-only')!.textContent).toContain('Bloqueado');
    expect(q(el, 'grafico-publicacoes')!.querySelectorAll('[data-testid="coluna"]')).toHaveLength(8);
  });

  it('14: coluna tem tooltip no foco do teclado', () => {
    const el = montar(dados());
    const coluna = q(el, 'grafico-publicacoes')!.querySelector<SVGElement>('[data-testid="coluna"]')!;
    expect(coluna.getAttribute('tabindex')).toBe('0');
    coluna.dispatchEvent(new FocusEvent('focus'));
    TestBed.tick();
    expect(q(el, 'grafico-publicacoes')!.querySelector('[role="tooltip"]')!.textContent).toMatch(/\d/);
  });

  it('14: gráfico sem nenhum dado mostra a mensagem', () => {
    const zero = (s: string) => ({ semana: s, total: 0 });
    const el = montar(dados({ publicacoesPorSemana: semanas.map(zero), gatePorSemana: semanas.map((semana) => ({ semana, liberado: 0, bloqueado: 0 })) }));
    expect(q(el, 'grafico-publicacoes')!.textContent).toContain('Sem publicações nas últimas 8 semanas');
    expect(q(el, 'grafico-gate')!.textContent).toContain('Sem decisões do gate nas últimas 8 semanas');
  });

  it('14: tempo por Etapa mostra "até concluir", horas e "sem dado" na Etapa sem amostra', () => {
    const el = montar(dados());
    const bloco = q(el, 'tempo-etapas')!;
    expect(bloco.textContent).toContain('até concluir');
    const linhas = todos(el, 'tempo-etapa');
    expect(linhas[0].textContent).toContain('QA');
    expect(linhas[0].textContent).toContain('6');
    expect(linhas[1].textContent).toContain('Liberação');
    expect(linhas[1].textContent).toContain('sem dado');
  });

  it('14: a grade mostra Projeto × QA/HML/PRD com estado em texto, Entrega e versão do prd livre', () => {
    const el = montar(dados());
    const grade = q(el, 'grade-ambientes')!;
    expect(grade.textContent).toContain('valuto-api');
    const celulas = todos(el, 'ambiente-celula');
    expect(celulas).toHaveLength(6);
    expect(celulas[0].textContent).toContain('ocupado');
    expect(celulas[0].textContent).toContain('Cadastro de cartões');
    expect(celulas[1].textContent).toContain('em fila');
    expect(celulas[2].textContent).toContain('livre');
    expect(celulas[2].textContent).toContain('3.7.0');
    expect(celulas[3].textContent).toContain('bloqueado');
  });

  it('15: nome bloqueado e célula ocupada abrem /entregas/<id>; célula livre não é link', () => {
    const el = montar(dados());
    expect(todos(el, 'bloqueada-link')[0].getAttribute('href')).toBe(`/entregas/${ID_A}`);
    const celulas = todos(el, 'ambiente-celula');
    expect(celulas[0].querySelector('a')!.getAttribute('href')).toBe(`/entregas/${ID_A}`);
    expect(celulas[5].querySelector('a')).toBeNull();
  });

  it('14: a célula em-fila é o ocupante com outro Fluxo esperando: "ocupado · em fila" com o nome do ocupante', () => {
    const celula = todos(montar(dados()), 'ambiente-celula')[1];
    expect(celula.textContent).toContain('ocupado · em fila');
    expect(celula.textContent).toContain('Pix');
    expect(celula.querySelector('span')!.textContent!.trim()).toBe('ocupado · em fila');
  });

  it('14: em-fila sem ocupante (fila esperando a promoção) é "livre · com fila", nunca "ocupado"', () => {
    const base = dados();
    const el = montar(dados({ ambientes: [{ ...base.ambientes[0], hml: { estado: 'em-fila' } }] }));
    const celula = todos(el, 'ambiente-celula')[1];
    expect(celula.querySelector('span')!.textContent!.trim()).toBe('livre · com fila');
  });

  it('11: o cartão Aguardando você diz que o número é de todas as suas Aplicações (ignora o filtro)', () => {
    expect(q(montar(dados()), 'cartao-aguardando')!.textContent).toContain('em todas as suas Aplicações');
  });
});
