import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Achado, AnaliseDaEtapa, EstadoDasAnalises, PedidoDoAchado } from '../analises.tipos';
import { AnalisesAbaComponent } from './analises-aba.component';

const contagem = { critica: 1, alta: 0, media: 0, baixa: 0, info: 0 };
const analise: AnaliseDaEtapa = {
  id: 'a1', escopo: 'deploy', fonte: 'zap', tipo: 'ferramenta', veredito: 'reprovado', destino: 'k8s-a', custoUsd: null, recebidaEm: '2026-11-28T10:00:00Z', contagem,
};
const achado = (over: Partial<Achado> = {}): Achado => ({
  severidade: 'critica', titulo: 'SQL injection', regraId: 'CWE-89', arquivo: 'src/a.cs', linha: 42, descricao: null, chaveDoTipo: 'zap:CWE-89', coberto: false, ...over,
});
const estado = (itens: Achado[]): EstadoDasAnalises => ({
  gate: null, liberados: [], doArtefato: [], doDeploy: [{ destino: 'k8s-a', analises: [analise] }], carregando: false, erro: false, vazio: false,
  analiseAberta: 'a1', severidade: undefined, achados: { itens, total: itens.length, totalPaginas: 1, pagina: 1, tamanho: 20 }, achadosCarregando: false, achadosErro: false,
});

describe('[E2b] AnalisesAbaComponent (Exceção no Achado)', () => {
  const montar = (itens: Achado[], podePedir = true) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(AnalisesAbaComponent);
    fixture.componentRef.setInput('estado', estado(itens));
    fixture.componentRef.setInput('podePedirExcecao', podePedir);
    fixture.detectChanges();
    return fixture;
  };
  // os Achados abrem num diálogo, fora do componente: a busca é no documento
  afterEach(() => TestBed.resetTestingModule());

  it('Achado não coberto mostra "Pedir exceção" e emite o Achado com a fonte da Análise', () => {
    const fx = montar([achado()]);
    const pedidos: PedidoDoAchado[] = [];
    fx.componentInstance.pedirExcecao.subscribe((p) => pedidos.push(p));
    const botao = document.querySelector<HTMLButtonElement>('[data-testid="pedir-excecao"]')!;
    expect(botao.textContent).toContain('Pedir exceção');
    botao.click();
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].fonte).toBe('zap');
    expect(pedidos[0].achado.chaveDoTipo).toBe('zap:CWE-89');
  });

  it('sem permissão de pedir, o botão não aparece', () => {
    expect((montar([achado()], false), document.querySelector('[data-testid="pedir-excecao"]'))).toBeNull();
  });

  it('Achado coberto mostra "Coberto" com link e sem o botão de pedir (texto, não só cor)', () => {
    const fx = montar([achado({ coberto: true, excecaoId: 'x1' })]);
    const abertas: string[] = [];
    fx.componentInstance.verExcecao.subscribe((id) => abertas.push(id));
    const marca = document.querySelector<HTMLElement>('[data-testid="coberto"]')!;
    expect(marca.textContent).toContain('Coberto');
    marca.querySelector<HTMLButtonElement>('[data-testid="ver-excecao"]')!.click();
    expect(abertas).toEqual(['x1']);
    expect(document.querySelector('[data-testid="pedir-excecao"]')).toBeNull();
  });

  it('Achado coberto sem permissão de pedir ainda mostra a marca (sem link se faltar o id)', () => {
    montar([achado({ coberto: true })], false);
    expect(document.querySelector('[data-testid="coberto"]')!.textContent).toContain('Coberto');
    expect(document.querySelector('[data-testid="coberto"] a')).toBeNull();
  });
});
