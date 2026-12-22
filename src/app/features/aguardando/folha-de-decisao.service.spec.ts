import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AguardandoDecisaoService } from './aguardando-decisao.service';
import { AguardandoService } from './aguardando.service';
import type { ItemDaCaixa } from './aguardando.tipos';
import { FolhaDeDecisaoService } from './folha-de-decisao.service';

const item = (id: string, extra: Partial<ItemDaCaixa> = {}): ItemDaCaixa => ({
  id, secao: 'decisoes', tipo: 'aprovar-etapa', titulo: `Item ${id}`, referencia: 'r', contexto: 'c', evidencias: [], aplicacao: { id: 'a1', nome: 'Valuto' },
  papel: 'Publicador', haMinutos: 3, link: `/aguardando#item=${id}`, acoes: ['aprovar', 'reprovar'], ...extra,
});

describe('[E3b] FolhaDeDecisaoService', () => {
  const decisoes = signal<ItemDaCaixa[]>([]);
  const caixa = { decisoes, paraCorrigir: signal<ItemDaCaixa[]>([]), paraAcompanhar: signal<ItemDaCaixa[]>([]), carregar: vi.fn(async () => undefined), falhou: signal(false) };
  const decisao = { decidir: vi.fn() };
  const router = { navigate: vi.fn(async () => true) };
  let s: FolhaDeDecisaoService;

  beforeEach(() => {
    decisoes.set([item('aprovar-etapa:e1:qa'), item('hotfix-pronto:a1:77', { tipo: 'hotfix-pronto', acoes: ['abrir-entrega'] })]);
    caixa.paraCorrigir.set([]); caixa.paraAcompanhar.set([]);
    caixa.falhou.set(false); caixa.carregar.mockClear(); decisao.decidir.mockReset(); router.navigate.mockClear();
    TestBed.configureTestingModule({
      providers: [{ provide: AguardandoService, useValue: caixa }, { provide: AguardandoDecisaoService, useValue: decisao }, { provide: Router, useValue: router }],
    });
    s = TestBed.inject(FolhaDeDecisaoService);
  });

  it('abrir pelo link acha o item na caixa e abre a folha, sem chamar a API de decisão (abrir o link nunca muda nada)', () => {
    s.abrirPorLink('aprovar-etapa:e1:qa');
    expect(s.item()?.id).toBe('aprovar-etapa:e1:qa');
    expect(s.jaDecidida()).toBe(false);
    expect(decisao.decidir).not.toHaveBeenCalled();
  });

  it('id que não está na caixa (já decidido) mostra "já decidida" e não abre folha', () => {
    s.abrirPorLink('aprovar-etapa:outra:qa');
    expect(s.item()).toBeNull();
    expect(s.jaDecidida()).toBe(true);
  });

  it('caixa que não carregou (API fora do ar) não diz "já decidida": a tela só mostra o erro de carga', () => {
    caixa.falhou.set(true);
    caixa.decisoes.set([]);
    s.abrirPorLink('aprovar-etapa:e1:qa');
    expect(s.item()).toBeNull();
    expect(s.jaDecidida()).toBe(false);
  });

  it('decisão feita fecha a folha e recarrega a caixa', async () => {
    decisao.decidir.mockResolvedValue({ resultado: 'feita' });
    s.abrirPorLink('aprovar-etapa:e1:qa');
    await s.decidir({ acao: 'aprovar', motivo: 'm' });
    expect(decisao.decidir).toHaveBeenCalledWith(expect.objectContaining({ id: 'aprovar-etapa:e1:qa' }), 'aprovar', 'm');
    expect(s.item()).toBeNull();
    expect(s.jaDecidida()).toBe(false);
    expect(caixa.carregar).toHaveBeenCalled();
  });

  it('API diz que já foi decidida: fecha a folha, avisa e recarrega', async () => {
    decisao.decidir.mockResolvedValue({ resultado: 'ja-decidida' });
    s.abrirPorLink('aprovar-etapa:e1:qa');
    await s.decidir({ acao: 'aprovar', motivo: '' });
    expect(s.item()).toBeNull();
    expect(s.jaDecidida()).toBe(true);
    expect(caixa.carregar).toHaveBeenCalled();
  });

  it('erro da API mantém a folha aberta com a mensagem e destrava o envio', async () => {
    decisao.decidir.mockResolvedValue({ resultado: 'erro', mensagem: 'Sem permissão.' });
    s.abrirPorLink('aprovar-etapa:e1:qa');
    await s.decidir({ acao: 'aprovar', motivo: '' });
    expect(s.item()).not.toBeNull();
    expect(s.erro()).toBe('Sem permissão.');
    expect(s.enviando()).toBe(false);
  });

  it('item que some da caixa com a folha aberta (outra pessoa decidiu) vira "já decidida"', async () => {
    s.abrirPorLink('aprovar-etapa:e1:qa');
    decisoes.set([]);
    TestBed.tick();
    expect(s.item()).toBeNull();
    expect(s.jaDecidida()).toBe(true);
  });

  it('hotfix pronto abre a Abertura da Entrega de hotfix com o pedido já escolhido, sem chamar a decisão', async () => {
    s.abrirPorLink('hotfix-pronto:a1:77');
    await s.decidir({ acao: 'abrir-entrega', motivo: '' });
    expect(router.navigate).toHaveBeenCalledWith(['/entregas/abrir'], { queryParams: { hotfix: '77', aplicacao: 'a1' } });
    expect(decisao.decidir).not.toHaveBeenCalled();
    expect(s.item()).toBeNull();
  });

  it('fechar limpa a folha e o aviso', () => {
    s.abrirPorLink('nada');
    s.fechar();
    expect(s.jaDecidida()).toBe(false);
  });
});
