import { haQuanto, resumoDaCaixa, rotaDoItem, separarPorSecao } from './aguardando.apresentacao';
import type { ItemDaCaixa } from './aguardando.tipos';

const item = (extra: Partial<ItemDaCaixa> = {}): ItemDaCaixa => ({
  id: 'aprovar-etapa:e1:qa', secao: 'decisoes', tipo: 'aprovar-etapa', titulo: 'Aprovar QA', referencia: 'Entrega #12', contexto: 'Valuto', evidencias: [],
  aplicacao: { id: 'a1', nome: 'Valuto' }, papel: 'Publicador', haMinutos: 5, link: '/aguardando#item=aprovar-etapa:e1:qa', acoes: ['aprovar', 'reprovar'], ...extra,
});

describe('[E3b] aguardando.apresentacao', () => {
  describe('resumoDaCaixa', () => {
    it('conta decisões e itens para corrigir, no singular e no plural', () => {
      const itens = [item(), item({ id: 'b' }), item({ id: 'c', secao: 'para-corrigir', tipo: 'corrigir-gate' })];
      expect(resumoDaCaixa(itens)).toBe('2 decisões · 1 para corrigir');
      expect(resumoDaCaixa([item()])).toBe('1 decisão');
    });

    it('sem nada, diz que nada espera pela pessoa; só acompanhar não vira decisão', () => {
      expect(resumoDaCaixa([])).toBe('Nada esperando por você');
      expect(resumoDaCaixa([item({ secao: 'para-acompanhar', tipo: 'pedido-hotfix' })])).toBe('1 para acompanhar');
    });
  });

  it('separarPorSecao mantém a ordem recebida (a API manda do mais antigo)', () => {
    const a = item({ id: 'a' });
    const b = item({ id: 'b', secao: 'para-corrigir', tipo: 'corrigir-gate' });
    const c = item({ id: 'c' });
    const s = separarPorSecao([a, b, c]);
    expect(s.decisoes.map((i) => i.id)).toEqual(['a', 'c']);
    expect(s.paraCorrigir).toEqual([b]);
    expect(s.paraAcompanhar).toEqual([]);
  });

  describe('haQuanto', () => {
    it('escolhe minutos, horas ou dias', () => {
      expect(haQuanto(0)).toBe('agora há pouco');
      expect(haQuanto(1)).toBe('há 1 min');
      expect(haQuanto(59)).toBe('há 59 min');
      expect(haQuanto(60)).toBe('há 1 h');
      expect(haQuanto(180)).toBe('há 3 h');
      expect(haQuanto(60 * 24)).toBe('há 1 dia');
      expect(haQuanto(60 * 24 * 3)).toBe('há 3 dias');
    });
  });

  describe('rotaDoItem (no computador o item leva à tela da Entrega, da Fatia ou da Exceção)', () => {
    it('itens de Entrega abrem /entregas/:id', () => {
      expect(rotaDoItem(item({ id: 'aprovar-etapa:e1:qa' }))).toEqual({ caminho: ['/entregas', 'e1'] });
      expect(rotaDoItem(item({ id: 'confirmar-producao:e2', tipo: 'confirmar-producao' }))).toEqual({ caminho: ['/entregas', 'e2'] });
      expect(rotaDoItem(item({ id: 'corrigir-gate:e3:hml', tipo: 'corrigir-gate' }))).toEqual({ caminho: ['/entregas', 'e3'] });
    });

    it('itens de Exceção abrem /excecoes/:id', () => {
      expect(rotaDoItem(item({ id: 'aprovar-excecao:x1', tipo: 'aprovar-excecao' }))).toEqual({ caminho: ['/excecoes', 'x1'] });
      expect(rotaDoItem(item({ id: 'excecao-vencendo:x2', tipo: 'excecao-vencendo' }))).toEqual({ caminho: ['/excecoes', 'x2'] });
    });

    it('Fatia abre o Painel de Fatias; hotfix pronto abre a Abertura com o pedido escolhido', () => {
      expect(rotaDoItem(item({ id: 'aprovar-fatia:a1:E3b', tipo: 'aprovar-fatia' }))).toEqual({ caminho: ['/fatias'] });
      expect(rotaDoItem(item({ id: 'hotfix-pronto:a1:77', tipo: 'hotfix-pronto' }))).toEqual({
        caminho: ['/entregas/abrir'], queryParams: { hotfix: '77', aplicacao: 'a1' },
      });
    });

    it('pedido de hotfix a acompanhar também é da Entrega: abre a lista de Entregas', () => {
      expect(rotaDoItem(item({ id: 'pedido-hotfix:a1:77', tipo: 'pedido-hotfix' }))).toEqual({ caminho: ['/entregas'] });
    });
  });
});
