import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { AplicacoesApiService } from '../../aplicacoes/aplicacoes-api.service';
import { AberturaApiService } from '../abertura-api.service';
import type { Abertura, FatiaDaAbertura } from '../abertura.tipos';
import { AberturaPage } from './abertura.page';

const API = 'p-api';
const FRONT = 'p-front';
const fatia = (codigo: string, extra: Partial<FatiaDaAbertura> = {}): FatiaDaAbertura => ({
  codigo, titulo: `Fatia ${codigo}`, projetos: [FRONT], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null, ...extra,
});
const abertura = (over: Partial<Abertura> = {}): Abertura => ({
  aplicacaoId: 'a1',
  projetos: [
    { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
    { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] },
  ],
  fatias: [fatia('V6'), fatia('V7', { projetos: [API, FRONT] }), fatia('V8', { projetos: [API], flag: false, risco: 'alto' }), fatia('V15', { projetos: [API] })],
  permissoes: { podeAbrir: true },
  avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
  ...over,
});
const erroDaApi = (code: string, message: string) => new HttpErrorResponse({ status: 422, error: { errors: [{ code, message, type: 'Failure' }] } });

describe('[E1a] AberturaPage', () => {
  const api = { obter: vi.fn(), abrir: vi.fn() };
  const aplicacoes = { listar: vi.fn() };

  const montar = async (query: Record<string, string> = { fatias: 'V6,V7' }) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AberturaApiService, useValue: api },
        { provide: AplicacoesApiService, useValue: aplicacoes },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } },
      ],
    });
    const fx = TestBed.createComponent(AberturaPage);
    fx.detectChanges();
    await assentar(fx);
    return fx;
  };
  /** Zoneless: promessa de mock não entra no `whenStable`; cede o turno e renderiza. */
  const assentar = async (fx: { detectChanges: () => void }) => {
    await new Promise((r) => setTimeout(r, 0));
    fx.detectChanges();
  };
  const el = (fx: { nativeElement: unknown }) => fx.nativeElement as HTMLElement;
  const q = (fx: { nativeElement: unknown }, id: string) => el(fx).querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const botao = (fx: { nativeElement: unknown }) => q(fx, 'abrir') as HTMLButtonElement;
  const digitar = (fx: Awaited<ReturnType<typeof montar>>, nome: string) => {
    const campo = q(fx, 'nome') as HTMLInputElement;
    campo.value = nome;
    campo.dispatchEvent(new Event('input'));
    fx.detectChanges();
  };

  beforeEach(() => {
    api.obter.mockReset().mockResolvedValue(abertura());
    api.abrir.mockReset().mockResolvedValue('e-novo');
    aplicacoes.listar.mockReset().mockResolvedValue({ itens: [{ id: 'a1', nome: 'Valuto', ativa: true }], total: 1, totalPaginas: 1, pagina: 1, tamanho: 100 });
  });

  describe('carregada com as Fatias (critério 13)', () => {
    it('Aplicação, nome da Entrega, Tipo Normal marcado e Resumo', async () => {
      const fx = await montar();
      expect(q(fx, 'aplicacao')!.textContent).toContain('Valuto');
      expect(q(fx, 'nome')).not.toBeNull();
      expect((q(fx, 'tipo-normal') as HTMLInputElement).checked).toBe(true);
      expect(q(fx, 'resumo')!.textContent).toContain('V6');
      expect(q(fx, 'resumo')!.textContent).toContain('sem nome');
    });

    it('tabela de Fatias: sem flag com cadeado e sem X; com flag com X', async () => {
      const fx = await montar();
      expect(q(fx, 'fatia-V8')!.textContent).toContain('sem flag');
      expect(q(fx, 'travada-V8')).not.toBeNull();
      expect(q(fx, 'remover-V8')).toBeNull();
      expect(q(fx, 'remover-V6')).not.toBeNull();
      expect(q(fx, 'remover-V7')).not.toBeNull();
      expect(q(fx, 'fatia-V15')).toBeNull();
    });

    it('um Fluxo por Projeto, com checkbox de compatibilidade e versão prevista minor sobre a de produção', async () => {
      const fx = await montar();
      expect(q(fx, 'fluxo-valuto-api')!.textContent).toContain('v3.7.0');
      expect(q(fx, 'versao-prevista-valuto-api')!.textContent).toContain('minor → v3.8.0');
      expect(q(fx, 'versao-prevista-valuto-frontend')!.textContent).toContain('minor → v2.1.0');
      expect(q(fx, 'major-valuto-api') as HTMLInputElement).toBeTruthy();
    });

    it('marcar a compatibilidade mostra major e recalcula', async () => {
      const fx = await montar();
      (q(fx, 'major-valuto-api') as HTMLInputElement).click();
      fx.detectChanges();
      expect(q(fx, 'versao-prevista-valuto-api')!.textContent).toContain('major → v4.0.0');
      expect(q(fx, 'versao-prevista-valuto-frontend')!.textContent).toContain('minor → v2.1.0');
    });

    it('ordem API → front quando há dois Fluxos', async () => {
      const fx = await montar();
      expect(q(fx, 'ordem')!.textContent!.replace(/\s+/g, ' ')).toContain('valuto-api valuto-frontend');
      expect(q(fx, 'ordem')!.textContent).toContain('pelo tipo do Projeto');
    });

    it('sem ?fatias só as sem flag, travadas', async () => {
      const fx = await montar({});
      expect(q(fx, 'fatia-V8')).not.toBeNull();
      expect(q(fx, 'fatia-V6')).toBeNull();
      expect(q(fx, 'remover-V8')).toBeNull();
    });

    it('?aplicacao escolhe a Aplicação da leitura', async () => {
      await montar({ aplicacao: 'a1', fatias: 'V6' });
      expect(api.obter).toHaveBeenCalledWith('a1');
    });

    it('[ADR-0029] código já em produção: o aviso aparece no Fluxo antes de Abrir Entrega', async () => {
      api.obter.mockResolvedValue(abertura({ avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [], jaEmProducao: [{ fatia: 'V6', projetoId: FRONT, versao: '2.0.3' }] } }));
      const fx = await montar();
      expect(q(fx, 'ja-em-producao-valuto-frontend')!.textContent).toContain('O código da V6 já está em produção no front (v2.0.3), desligado');
      expect(api.abrir).not.toHaveBeenCalled();
    });

    it('remover uma Fatia tira da tabela e do Fluxo', async () => {
      const fx = await montar();
      (q(fx, 'remover-V7') as HTMLButtonElement).click();
      fx.detectChanges();
      expect(q(fx, 'fatia-V7')).toBeNull();
      expect(q(fx, 'fluxo-valuto-api')?.textContent ?? '').not.toContain('V7');
    });

    it('Abertura não encontrada (sem papel) mostra o estado, sem formulário', async () => {
      api.obter.mockRejectedValue(new HttpErrorResponse({ status: 404 }));
      const fx = await montar();
      expect(q(fx, 'nao-encontrada')).not.toBeNull();
      expect(q(fx, 'nome')).toBeNull();
    });
  });

  describe('botão Abrir Entrega (critério 14)', () => {
    it('sem nome: desativado com title "Falta: dê um nome à Entrega"', async () => {
      const fx = await montar();
      expect(botao(fx).disabled).toBe(true);
      expect(botao(fx).title).toBe('Falta: dê um nome à Entrega');
    });

    it('com nome e Fatias: ativo e sem title', async () => {
      const fx = await montar();
      digitar(fx, 'Cartões');
      expect(botao(fx).disabled).toBe(false);
      expect(botao(fx).title).toBe('');
    });

    it('limpeza pendente que bloqueia: faixa de bloqueio e botão desativado com o motivo', async () => {
      api.obter.mockResolvedValue(abertura({ avisos: { vaoJunto: [], dependenciaNaoPublicada: [], limpezasPendentes: [{ projetoId: API, itens: [{ codigo: 'V16-L', fatia: 'V16', bloqueia: true }] }] } }));
      const fx = await montar();
      digitar(fx, 'Cartões');
      expect(q(fx, 'faixa-bloqueio')!.textContent).toContain('V16-L');
      expect(botao(fx).disabled).toBe(true);
      expect(botao(fx).title).toBe('Falta: limpeza pendente em valuto-api (V16-L)');
    });

    it('Fatia numa Entrega aberta bloqueia', async () => {
      api.obter.mockResolvedValue(abertura({ fatias: [fatia('V6', { emEntrega: true, entregaId: 'e9' })] }));
      const fx = await montar({ fatias: 'V6' });
      digitar(fx, 'x');
      expect(botao(fx).disabled).toBe(true);
      expect(botao(fx).title).toBe('Falta: a Fatia V6 já está numa Entrega aberta');
    });

    it('dependência não publicada só avisa: faixa de aviso e botão ativo', async () => {
      api.obter.mockResolvedValue(abertura({ avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [{ fatia: 'V6', dependencia: 'V9' }] } }));
      const fx = await montar();
      digitar(fx, 'x');
      expect(q(fx, 'faixa-aviso')!.textContent).toContain('V9');
      expect(botao(fx).disabled).toBe(false);
    });

    it('sem permissão: desativado com o motivo', async () => {
      api.obter.mockResolvedValue(abertura({ permissoes: { podeAbrir: false } }));
      const fx = await montar();
      digitar(fx, 'x');
      expect(botao(fx).disabled).toBe(true);
      expect(botao(fx).title).toContain('permissão');
    });
  });

  describe('Conferência de escopo e tipo (critério 15)', () => {
    const comAvisos = () => api.obter.mockResolvedValue(abertura({ avisos: {
      dependenciaNaoPublicada: [],
      vaoJunto: [{ fatia: 'V6', projetoId: FRONT, arrasta: [{ codigo: 'V20', titulo: 'Filtros <b>salvos</b>', flag: true }] }],
      limpezasPendentes: [{ projetoId: FRONT, itens: [{ codigo: 'V14-L', fatia: 'V14', bloqueia: false }] }],
    } }));

    it('recolhida por padrão; aberta mostra "Vão junto, com o flag desligado" e "Limpezas pendentes"', async () => {
      comAvisos();
      const fx = await montar();
      const vao = q(fx, 'conferencia-vao-junto') as HTMLDetailsElement;
      const lim = q(fx, 'conferencia-limpezas') as HTMLDetailsElement;
      expect(vao.open).toBe(false);
      expect(lim.open).toBe(false);
      vao.open = true;
      lim.open = true;
      expect(vao.textContent).toContain('Vão junto, com o flag desligado');
      expect(vao.textContent).toContain('V20');
      expect(vao.textContent).toContain('Filtros <b>salvos</b>');
      expect(vao.querySelector('b')).toBeNull();
      expect(lim.textContent).toContain('Limpezas pendentes');
      expect(lim.textContent).toContain('V14-L');
    });

    it('só avisa: nada na Conferência desativa o botão e o bloco "MRs sem Fatia" não existe', async () => {
      comAvisos();
      const fx = await montar();
      digitar(fx, 'x');
      expect(botao(fx).disabled).toBe(false);
      expect(el(fx).textContent).not.toContain('MRs mergeadas sem Fatia');
      expect(el(fx).textContent).not.toContain('sem Fatia');
      expect(q(fx, 'conferencia-sem-fatia')).toBeNull();
    });

    it('blocos sem item não aparecem', async () => {
      const fx = await montar();
      expect(q(fx, 'conferencia-vao-junto')).toBeNull();
      expect(q(fx, 'conferencia-limpezas')).toBeNull();
    });

    it('radio Hotfix desativado com o motivo da spec', async () => {
      const fx = await montar();
      const hotfix = q(fx, 'tipo-hotfix') as HTMLInputElement;
      expect(hotfix.disabled).toBe(true);
      expect(q(fx, 'motivo-hotfix')!.textContent).toContain('Hotfix é aberto pela tela de Entregas, quando a MR chega à main (E3c)');
      expect(hotfix.getAttribute('aria-describedby')).toBe('motivo-hotfix');
    });
  });

  describe('resultado da abertura (critério 17)', () => {
    it('sucesso navega para /entregas/<id>', async () => {
      const fx = await montar();
      const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      digitar(fx, 'Cartões');
      botao(fx).click();
      await assentar(fx);
      expect(api.abrir).toHaveBeenCalledWith('a1', expect.objectContaining({ nome: 'Cartões' }));
      expect(navegar).toHaveBeenCalledWith(['/entregas', 'e-novo']);
    });

    it('erro de domínio: mostra a mensagem e mantém o formulário preenchido, sem navegar', async () => {
      api.abrir.mockRejectedValue(erroDaApi('entrega.main-vermelha', 'A pipeline da main de valuto-api está vermelha.'));
      const fx = await montar();
      const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      digitar(fx, 'Cartões');
      (q(fx, 'major-valuto-api') as HTMLInputElement).click();
      botao(fx).click();
      await assentar(fx);
      fx.detectChanges();
      expect(q(fx, 'erro-dominio')!.textContent).toContain('A pipeline da main de valuto-api está vermelha.');
      expect(q(fx, 'erro-dominio')!.getAttribute('role')).toBe('alert');
      expect((q(fx, 'nome') as HTMLInputElement).value).toBe('Cartões');
      expect(q(fx, 'fatia-V6')).not.toBeNull();
      expect(q(fx, 'versao-prevista-valuto-api')!.textContent).toContain('major → v4.0.0');
      expect(navegar).not.toHaveBeenCalled();
      expect(botao(fx).disabled).toBe(true);
      expect(botao(fx).title).toBe('Falta: main vermelha');
    });

    it('erro de Fluxo parado também mantém tudo e mostra a mensagem', async () => {
      api.abrir.mockRejectedValue(erroDaApi('entrega.projeto-com-fluxo-parado', 'O Projeto valuto-api tem um Fluxo parado.'));
      const fx = await montar();
      digitar(fx, 'Cartões');
      botao(fx).click();
      await assentar(fx);
      fx.detectChanges();
      expect(q(fx, 'erro-dominio')!.textContent).toContain('O Projeto valuto-api tem um Fluxo parado.');
      expect((q(fx, 'nome') as HTMLInputElement).value).toBe('Cartões');
    });
  });
});
