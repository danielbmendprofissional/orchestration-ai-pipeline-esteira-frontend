import { TestBed } from '@angular/core/testing';
import type { MudancasTecnicas, NotaDeEntrega, NotasDoFluxo, PermissoesDasNotas, VisaoDasNotas } from '../notas.tipos';
import { NotasDeEntregaComponent } from './notas-de-entrega.component';

const nota = (extra: Partial<NotaDeEntrega> = {}): NotaDeEntrega => ({
  codigoFatia: 'E5', titulo: 'Notas de entrega', texto: 'O aprovador lê o que mudou.', origem: 'gerada', editadaPor: null, editadaEm: null, versao: 1, ...extra,
});
const PODE: PermissoesDasNotas = { podeEditar: true, podeGerar: true };
const SEM: PermissoesDasNotas = { podeEditar: false, podeGerar: false };
const dados = (extra: Partial<NotasDoFluxo> = {}): NotasDoFluxo => ({ estado: 'pronta', notas: [nota()], mudancasTecnicas: null, permissoes: PODE, ...extra });
const visao = (extra: Partial<VisaoDasNotas> = {}): VisaoDasNotas => ({ dados: dados(), carregando: false, erro: null, ocupado: false, erroDaAcao: null, aviso: null, ...extra });
const mudancas = (extra: Partial<MudancasTecnicas> = {}): MudancasTecnicas => ({
  endpoints: [{ metodo: 'GET', caminho: '/api/v1/notas', mudanca: 'adicionado', resumo: null }],
  rotas: [{ caminho: '/entregas/:id', mudanca: 'alterada' }],
  screenshots: [{ rota: '/entregas/:id', url: 'https://ci.exemplo/shot.png' }],
  recebidoEm: '2026-12-13T10:00:00Z', ...extra,
});

describe('[E5] NotasDeEntregaComponent', () => {
  const montar = (v: VisaoDasNotas) => {
    const fx = TestBed.createComponent(NotasDeEntregaComponent);
    fx.componentRef.setInput('visao', v);
    fx.detectChanges();
    return fx;
  };
  const el = (fx: ReturnType<typeof montar>) => fx.nativeElement as HTMLElement;
  const q = <T extends HTMLElement>(fx: ReturnType<typeof montar>, id: string) => el(fx).querySelector<T>(`[data-testid="${id}"]`);
  const digitar = (fx: ReturnType<typeof montar>, texto: string) => {
    const ta = q<HTMLTextAreaElement>(fx, 'nota-textarea')!;
    ta.value = texto;
    ta.dispatchEvent(new Event('input'));
    fx.detectChanges();
  };

  it('indisponivel: texto de espera e nenhuma Nota (critério 15)', () => {
    const fx = montar(visao({ dados: dados({ estado: 'indisponivel', notas: [] }) }));
    expect(q(fx, 'notas-espera')!.textContent).toContain('As Notas saem quando o Fluxo chega ao HML');
    expect(q(fx, 'nota')).toBeNull();
  });

  it('carregando e erro (com tentar de novo)', () => {
    expect(q(montar(visao({ dados: null, carregando: true })), 'notas-carregando')).not.toBeNull();
    const fx = montar(visao({ dados: null, erro: 'Leitura indisponível.' }));
    expect(q(fx, 'notas-erro')!.textContent).toContain('Leitura indisponível.');
    let tentou = false;
    fx.componentInstance.tentarDeNovo.subscribe(() => (tentou = true));
    q<HTMLButtonElement>(fx, 'tentar-de-novo-notas')!.click();
    expect(tentou).toBe(true);
  });

  it('pendente: Gerar notas habilitado com podeGerar, emite gerar', () => {
    const fx = montar(visao({ dados: dados({ estado: 'pendente', notas: [] }) }));
    let gerou = false;
    fx.componentInstance.gerar.subscribe(() => (gerou = true));
    const b = q<HTMLButtonElement>(fx, 'gerar-notas')!;
    expect(b.disabled).toBe(false);
    b.click();
    expect(gerou).toBe(true);
  });

  it('pendente sem podeGerar: botão desativado com o motivo no title (critério 12)', () => {
    const b = q<HTMLButtonElement>(montar(visao({ dados: dados({ estado: 'pendente', notas: [], permissoes: SEM }) })), 'gerar-notas')!;
    expect(b.disabled).toBe(true);
    expect(b.getAttribute('title')).toMatch(/.+/);
  });

  it('pronta: uma Nota por Fatia com título e texto', () => {
    const fx = montar(visao({ dados: dados({ notas: [nota(), nota({ codigoFatia: 'E4', titulo: 'Fluxo', texto: 'Segundo texto' })] }) }));
    const notas = Array.from(el(fx).querySelectorAll('[data-testid="nota"]'));
    expect(notas).toHaveLength(2);
    expect(notas[1].textContent).toContain('Fluxo');
    expect(notas[1].textContent).toContain('Segundo texto');
    expect(notas[0].textContent).not.toContain('editada por');
  });

  it('origem editada: mostra "editada por X em <data>"', () => {
    const fx = montar(visao({ dados: dados({ notas: [nota({ origem: 'editada', editadaPor: 'Bia Souza', editadaEm: '2026-12-13T14:30:00Z' })] }) }));
    const t = q(fx, 'nota-editada-por')!.textContent!;
    expect(t).toContain('editada por Bia Souza');
    expect(t).toMatch(/13\/12\/2026/);
  });

  it('texto da Nota é texto puro: HTML não vira elemento (critério 16)', () => {
    const fx = montar(visao({ dados: dados({ notas: [nota({ titulo: '<b>t</b>', texto: '<img src=x onerror=alert(1)>' })] }) }));
    expect(el(fx).querySelector('img')).toBeNull();
    expect(q(fx, 'nota-texto')!.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(q(fx, 'nota-titulo')!.textContent).toContain('<b>t</b>');
  });

  it('sem podeEditar: Editar e Regenerar desativados com o motivo; nenhum textarea (critério 12)', () => {
    const fx = montar(visao({ dados: dados({ permissoes: SEM }) }));
    for (const id of ['editar-nota', 'regenerar-nota']) {
      const b = q<HTMLButtonElement>(fx, id)!;
      expect(b.disabled).toBe(true);
      expect(b.getAttribute('title')).toMatch(/.+/);
    }
    expect(q(fx, 'nota-textarea')).toBeNull();
  });

  it('Editar abre textarea com o texto atual, foco nele e contador de 4000', () => {
    const fx = montar(visao());
    q<HTMLButtonElement>(fx, 'editar-nota')!.click();
    fx.detectChanges();
    const ta = q<HTMLTextAreaElement>(fx, 'nota-textarea')!;
    expect(ta.value).toBe('O aprovador lê o que mudou.');
    expect(ta.getAttribute('maxlength')).toBe('4000');
    expect(document.activeElement).toBe(ta);
    expect(q(fx, 'nota-contador')!.textContent).toContain('/4000');
  });

  it('Salvar emite código, texto e a versão atual; fica desativado sem mudança, vazio ou acima de 4000', () => {
    const fx = montar(visao({ dados: dados({ notas: [nota({ versao: 7 })] }) }));
    let emitido: unknown;
    fx.componentInstance.salvar.subscribe((e) => (emitido = e));
    q<HTMLButtonElement>(fx, 'editar-nota')!.click();
    fx.detectChanges();
    const salvar = () => q<HTMLButtonElement>(fx, 'salvar-nota')!;
    expect(salvar().disabled).toBe(true);
    digitar(fx, '   ');
    expect(salvar().disabled).toBe(true);
    digitar(fx, 'x'.repeat(4001));
    expect(salvar().disabled).toBe(true);
    digitar(fx, 'Texto novo');
    expect(salvar().disabled).toBe(false);
    salvar().click();
    expect(emitido).toEqual({ codigoFatia: 'E5', texto: 'Texto novo', versao: 7 });
  });

  it('Cancelar fecha a edição sem emitir', () => {
    const fx = montar(visao());
    let emitiu = false;
    fx.componentInstance.salvar.subscribe(() => (emitiu = true));
    q<HTMLButtonElement>(fx, 'editar-nota')!.click();
    fx.detectChanges();
    q<HTMLButtonElement>(fx, 'cancelar-edicao')!.click();
    fx.detectChanges();
    expect(q(fx, 'nota-textarea')).toBeNull();
    expect(emitiu).toBe(false);
  });

  it('a edição fecha quando a leitura refeita traz outra versão da Nota (salvou ou conflito)', () => {
    const fx = montar(visao());
    q<HTMLButtonElement>(fx, 'editar-nota')!.click();
    fx.detectChanges();
    fx.componentRef.setInput('visao', visao({ dados: dados({ notas: [nota({ versao: 2, origem: 'editada', editadaPor: 'Ana', editadaEm: '2026-12-13T10:00:00Z' })] }) }));
    fx.detectChanges();
    expect(q(fx, 'nota-textarea')).toBeNull();
  });

  it('Regenerar pede confirmação que avisa do descarte; só emite ao confirmar', () => {
    const fx = montar(visao({ dados: dados({ notas: [nota({ origem: 'editada', editadaPor: 'Ana', editadaEm: '2026-12-13T10:00:00Z' })] }) }));
    const emitidos: string[] = [];
    fx.componentInstance.regenerar.subscribe((c) => emitidos.push(c));
    q<HTMLButtonElement>(fx, 'regenerar-nota')!.click();
    fx.detectChanges();
    expect(q(fx, 'confirmar-regenerar-aviso')!.textContent).toMatch(/descarta/i);
    expect(emitidos).toEqual([]);
    q<HTMLButtonElement>(fx, 'cancelar-regenerar')!.click();
    fx.detectChanges();
    expect(q(fx, 'confirmar-regenerar')).toBeNull();
    expect(emitidos).toEqual([]);
    q<HTMLButtonElement>(fx, 'regenerar-nota')!.click();
    fx.detectChanges();
    q<HTMLButtonElement>(fx, 'confirmar-regenerar')!.click();
    expect(emitidos).toEqual(['E5']);
  });

  it('aviso de conflito e erro da ação aparecem; ocupado desativa os botões e anuncia no aria-live', () => {
    const fx = montar(visao({ aviso: 'A Nota foi alterada.', erroDaAcao: 'Texto inválido.', ocupado: true }));
    expect(q(fx, 'aviso-notas')!.textContent).toContain('A Nota foi alterada.');
    expect(q(fx, 'erro-da-acao-notas')!.textContent).toContain('Texto inválido.');
    expect(q<HTMLButtonElement>(fx, 'editar-nota')!.disabled).toBe(true);
    expect(q(fx, 'notas-status')!.getAttribute('aria-live')).toBe('polite');
    expect(q(fx, 'notas-status')!.textContent).toMatch(/Salvando|Aguarde/);
  });

  it('Mudanças técnicas: endpoints e rotas agrupados por mudança, tudo como texto puro', () => {
    const fx = montar(visao({ dados: dados({ mudancasTecnicas: mudancas({
      endpoints: [{ metodo: 'GET', caminho: '/a/<b>x</b>', mudanca: 'adicionado', resumo: '<i>novo</i>' }, { metodo: 'DELETE', caminho: '/b', mudanca: 'removido', resumo: null }],
    }) }) }));
    const bloco = q(fx, 'mudancas-tecnicas')!;
    expect(bloco.querySelectorAll('b, i').length).toBe(0);
    expect(bloco.textContent).toContain('/a/<b>x</b>');
    expect(bloco.textContent).toContain('<i>novo</i>');
    expect(bloco.textContent).toContain('adicionado');
    expect(bloco.textContent).toContain('removido');
    expect(bloco.textContent).toContain('/entregas/:id');
  });

  it('screenshot https vira link com target _blank e rel noopener noreferrer (critério 16)', () => {
    const a = q<HTMLAnchorElement>(montar(visao({ dados: dados({ mudancasTecnicas: mudancas() }) })), 'screenshot-link')!;
    expect(a.getAttribute('href')).toBe('https://ci.exemplo/shot.png');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('screenshot com javascript:, http: ou data: não vira link; a URL aparece como texto', () => {
    for (const url of ['javascript:alert(1)', 'http://ci.exemplo/x.png', 'data:text/html,<script>alert(1)</script>']) {
      const fx = montar(visao({ dados: dados({ mudancasTecnicas: mudancas({ screenshots: [{ rota: '/r', url }] }) }) }));
      expect(q(fx, 'screenshot-link')).toBeNull();
      expect(q(fx, 'screenshot')!.textContent).toContain(url);
    }
  });

  it('sem mudancasTecnicas (null) o bloco some', () => {
    expect(q(montar(visao()), 'mudancas-tecnicas')).toBeNull();
  });
});
