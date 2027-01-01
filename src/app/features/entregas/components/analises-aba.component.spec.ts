import { TestBed } from '@angular/core/testing';
import type { Achado, AnaliseDaEtapa, EstadoDasAnalises } from '../analises.tipos';
import { AnalisesAbaComponent } from './analises-aba.component';

const contagem = { critica: 1, alta: 2, media: 0, baixa: 3, info: 0 };
const analise = (id: string, fonte: string, over: Partial<AnaliseDaEtapa> = {}): AnaliseDaEtapa => ({
  id, escopo: 'artefato', fonte, tipo: 'ferramenta', veredito: 'reprovado', destino: null, custoUsd: null, recebidaEm: '2026-11-28T10:00:00Z', contagem, ...over,
});
const achado = (over: Partial<Achado> = {}): Achado => ({ severidade: 'critica', titulo: 'SQL injection', regraId: 'CWE-89', arquivo: 'src/a.cs', linha: 42, descricao: 'concatenação de entrada', chaveDoTipo: 'opengrep:CWE-89', coberto: false, ...over });
const pagina = (itens: Achado[], over: Record<string, number> = {}) => ({ itens, total: itens.length, totalPaginas: 1, pagina: 1, tamanho: 20, ...over });
const base: EstadoDasAnalises = {
  gate: null, liberados: [], doArtefato: [], doDeploy: [], carregando: false, erro: false, vazio: false,
  analiseAberta: null, severidade: undefined, achados: null, achadosCarregando: false, achadosErro: false,
};

describe('[E2] AnalisesAbaComponent', () => {
  const montar = (estado: Partial<EstadoDasAnalises> = {}) => {
    const fixture = TestBed.createComponent(AnalisesAbaComponent);
    fixture.componentRef.setInput('estado', { ...base, ...estado });
    fixture.detectChanges();
    return fixture;
  };
  const el = (fx: ReturnType<typeof montar>) => fx.nativeElement as HTMLElement;
  /** Os Achados abrem num diálogo, fora do componente: a busca é no documento. */
  const q = (_fx: ReturnType<typeof montar>, id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const todos = (seletor: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(seletor));
  afterEach(() => TestBed.resetTestingModule());

  it('uma tabela só, com onde cada Análise rodou, o veredito e a contagem', () => {
    const fx = montar({
      doArtefato: [analise('a1', 'opengrep')],
      doDeploy: [
        { destino: 'k8s-a', analises: [analise('a2', 'zap', { escopo: 'deploy', destino: 'k8s-a', veredito: 'aprovado' })] },
        { destino: 'k8s-b', analises: [analise('a3', 'smoke', { escopo: 'deploy', destino: 'k8s-b' })] },
      ],
    });
    const linhas = Array.from(el(fx).querySelectorAll('[data-testid="analise"]')).map((l) => l.textContent!);
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toContain('SAST (Opengrep)');
    expect(linhas[0]).toContain('Artefato');
    expect(linhas[0]).toContain('Reprovado');
    expect(linhas[0]).toMatch(/1 crítica/);
    expect(linhas[1]).toContain('k8s-a');
    expect(linhas[1]).toContain('Aprovado');
    expect(linhas[2]).toContain('k8s-b');
  });

  it('o olhinho: não existe para o Smoke e fica desativado sem Achado', () => {
    const semAchado = { critica: 0, alta: 0, media: 0, baixa: 0, info: 0 };
    const fx = montar({ doArtefato: [analise('a1', 'opengrep', { contagem: semAchado }), analise('a2', 'smoke'), analise('a3', 'trivy-fs')] });
    const linhas = Array.from(el(fx).querySelectorAll('[data-testid="analise"]'));
    const olho = (i: number) => linhas[i].querySelector<HTMLButtonElement>('[data-testid="ver-achados"]');
    expect(olho(0)!.disabled).toBe(true);
    expect(olho(0)!.title).toBe('Nenhum achado');
    expect(olho(1)).toBeNull();
    expect(olho(2)!.disabled).toBe(false);
  });

  it('Análise de agente mostra o custo discreto; de ferramenta não', () => {
    const fx = montar({ doArtefato: [analise('a1', 'agent-security', { tipo: 'agente', custoUsd: 0.31 }), analise('a2', 'trivy-fs')] });
    const linhas = el(fx).querySelectorAll('[data-testid="analise"]');
    expect(linhas[0].textContent).toContain('US$ 0,31');
    expect(linhas[1].textContent).not.toContain('US$');
  });

  it('clicar numa Análise pede os Achados dela', () => {
    const fx = montar({ doArtefato: [analise('a1', 'opengrep')] });
    const pedidos: string[] = [];
    fx.componentInstance.abrirAchados.subscribe((id) => pedidos.push(id));
    el(fx).querySelector<HTMLButtonElement>('[data-testid="ver-achados"]')!.click();
    expect(pedidos).toEqual(['a1']);
  });

  it('estado vazio: "nenhuma Análise recebida ainda"', () => {
    expect(q(montar({ vazio: true }), 'vazio')!.textContent).toContain('Nenhuma Análise recebida ainda');
  });

  it('carregando mostra status; erro mostra alerta com "Tentar de novo" que emite', () => {
    expect(q(montar({ carregando: true }), 'carregando')!.getAttribute('role')).toBe('status');
    const fx = montar({ erro: true });
    let n = 0;
    fx.componentInstance.tentarDeNovo.subscribe(() => n++);
    expect(q(fx, 'erro')!.getAttribute('role')).toBe('alert');
    q(fx, 'tentar-de-novo')!.click();
    expect(n).toBe(1);
  });

  it('lista os Achados com severidade, título, regra, arquivo:linha e descrição', () => {
    const fx = montar({ doArtefato: [analise('a1', 'opengrep')], analiseAberta: 'a1', achados: pagina([achado()]) });
    const t = q(fx, 'achado')!.textContent!;
    expect(t).toContain('Crítica');
    expect(t).toContain('SQL injection');
    expect(t).toContain('CWE-89');
    expect(t).toContain('src/a.cs:42');
    expect(t).toContain('concatenação de entrada');
  });

  it('texto de terceiro é só texto: <script> e <img> não viram elementos', () => {
    const fx = montar({
      analiseAberta: 'a1',
      achados: pagina([achado({ titulo: '<script>alert(1)</script>', descricao: '<img src=x onerror=alert(1)>', arquivo: '<b>x</b>', regraId: '<i>r</i>' })]),
    });
    const item = q(fx, 'achado')!;
    expect(item.textContent).toContain('<script>alert(1)</script>');
    expect(item.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(item.querySelector('script, img, b, i')).toBeNull();
  });

  it('Achado sem arquivo, linha, regra e descrição não mostra lixo', () => {
    const fx = montar({ analiseAberta: 'a1', achados: pagina([achado({ arquivo: null, linha: null, regraId: null, descricao: null })]) });
    const t = q(fx, 'achado')!.textContent!;
    expect(t).not.toContain('null');
    expect(t).not.toContain(':42');
  });

  it('filtro de severidade emite a escolha; "Todas" emite undefined', () => {
    const fx = montar({ analiseAberta: 'a1', achados: pagina([achado()]) });
    const filtros: unknown[] = [];
    fx.componentInstance.filtrar.subscribe((s) => filtros.push(s));
    const botoes = todos('[data-testid="filtro-severidade"] button');
    expect(botoes.map((b) => b.textContent!.trim())).toEqual(['Todas', 'Crítica', 'Alta', 'Média', 'Baixa', 'Info']);
    botoes[2].click();
    botoes[0].click();
    expect(filtros).toEqual(['alta', undefined]);
  });

  it('o filtro ativo fica marcado com aria-pressed', () => {
    montar({ analiseAberta: 'a1', severidade: 'alta', achados: pagina([achado()]) });
    const botoes = todos('[data-testid="filtro-severidade"] button');
    expect(botoes.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true', 'false', 'false', 'false']);
  });

  it('paginação: "Página 2 de 3", os botões emitem a página vizinha e a última desabilita "Próxima"', () => {
    const fx = montar({ analiseAberta: 'a1', achados: pagina([achado()], { total: 45, totalPaginas: 3, pagina: 2 }) });
    const paginas: number[] = [];
    fx.componentInstance.irParaPagina.subscribe((p) => paginas.push(p));
    const botao = (rotulo: string) => todos(`[aria-label="${rotulo}"]`).at(-1)!;
    expect(document.body.textContent).toContain('de 45');
    botao('Página anterior').click();
    botao('Próxima página').click();
    expect(paginas).toEqual([1, 3]);
    TestBed.resetTestingModule();
    montar({ analiseAberta: 'a1', achados: pagina([achado()], { total: 45, totalPaginas: 3, pagina: 3 }) });
    expect(botao('Próxima página').disabled).toBe(true);
  });

  it('Achados vazio e carregando: a tabela continua, com uma célula só', () => {
    const fx = montar({ analiseAberta: 'a1', severidade: 'critica', achados: pagina([], { totalPaginas: 0 }) });
    const vazio = q(fx, 'achados-vazio')!;
    expect(vazio.textContent).toContain('Nenhum Achado com essa severidade.');
    expect(vazio.getAttribute('colspan')).toBe('4');
    expect(vazio.closest('table')!.querySelectorAll('thead th')).toHaveLength(4);
    TestBed.resetTestingModule();
    expect(q(montar({ analiseAberta: 'a1', achadosCarregando: true }), 'achados-carregando')!.closest('table')).not.toBeNull();
  });

  it('Achados com erro: alerta, "Tentar de novo" e o ✕ emite fecharAchados', () => {
    const fx = montar({ analiseAberta: 'a1', achadosErro: true });
    let tentou = 0;
    let fechou = 0;
    fx.componentInstance.tentarAchadosDeNovo.subscribe(() => tentou++);
    fx.componentInstance.fecharAchados.subscribe(() => fechou++);
    expect(q(fx, 'achados-erro')!.getAttribute('role')).toBe('alert');
    q(fx, 'achados-tentar-de-novo')!.click();
    q(fx, 'voltar-analises')!.click();
    expect([tentou, fechou]).toEqual([1, 1]);
  });

  it('não tem botão de Exceção, aprovar nem Atalho', () => {
    const fx = montar({ doArtefato: [analise('a1', 'opengrep')], analiseAberta: 'a1', achados: pagina([achado()]) });
    expect(q(fx, 'pedir-excecao')).toBeNull();
    expect(document.body.textContent).not.toMatch(/aprovar|atalho/i);
  });
});
