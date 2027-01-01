import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import type { Entrega, EntregaFatia, EntregaFluxo, PermissoesDoFluxo } from '../entregas.tipos';
import { LiberacaoSecaoComponent } from './liberacao-secao.component';

const etapa = (nome: string, estado: string) => ({ etapa: nome, estado });
const EM_PRD = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')];
const lib = (estado: string, extra: Record<string, unknown> = {}) => ({ estado, semFlag: false, decididaPor: null, autoaprovacao: false, ...extra });
const fatia = (codigo: string, liberacao: unknown): EntregaFatia => ({ codigo, comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao }) as EntregaFatia;
const PODE = { podeLiberar: true, podeReexecutarLiberacao: true, podeDesligar: true, podeReaplicar: true } as PermissoesDoFluxo;
const fluxo = (fatias: EntregaFatia[], extra: Partial<EntregaFluxo> = {}): EntregaFluxo =>
  ({ id: 'fa', projeto: { id: 'p', nome: 'api' }, tipoMudanca: 'feature', fatias, etapas: EM_PRD, permissoes: PODE, flagsDeProducao: [], ...extra }) as unknown as EntregaFluxo;
const entrega = (f: EntregaFluxo, estado = 'publicada-aguardando-liberacao'): Entrega =>
  ({ id: 'e1', estado, vezDe: 'aprovador-de-negocio', aplicacao: { id: 'ap1', nome: 'app' }, fluxos: [f] }) as unknown as Entrega;
const flagPrd = (extra: Record<string, unknown> = {}) => ({ fatia: 'E7', ligado: true, estado: 'aplicado', divergente: false, ...extra });

describe('[E7c] LiberacaoSecaoComponent: estado da Liberação e do flag', () => {
  const montar = (e: Entrega, entradas: Record<string, unknown> = {}) => {
    const fx = TestBed.createComponent(LiberacaoSecaoComponent);
    fx.componentRef.setInput('entrega', e);
    for (const [k, v] of Object.entries(entradas)) fx.componentRef.setInput(k, v);
    const ev = { desligar: [] as string[], reexecutar: [] as string[], reaplicar: [] as string[] };
    fx.componentInstance.desligar.subscribe((c) => ev.desligar.push(c));
    fx.componentInstance.reexecutar.subscribe((c) => ev.reexecutar.push(c));
    fx.componentInstance.reaplicar.subscribe((c) => ev.reaplicar.push(c));
    fx.detectChanges();
    return { fx, ev, el: fx.nativeElement as HTMLElement };
  };
  const q = <T extends HTMLElement>(el: HTMLElement, id: string) => el.querySelector<T>(`[data-testid="${id}"]`);
  const so = (l: ReturnType<typeof lib>, f: Partial<EntregaFluxo> = {}) => entrega(fluxo([fatia('E7', l)], f));

  it('mostra o estado da Liberação por Fatia em ícone e texto (critério 10)', () => {
    for (const [estado, texto] of [['aguardando', 'Aguardando'], ['liberando', 'Liberando'], ['liberada', 'Liberada'], ['falha-ao-liberar', 'Falha ao liberar']]) {
      const { el } = montar(so(lib(estado)));
      const s = q(el, 'estado-liberacao')!;
      expect(s.textContent).toContain(texto);
      expect(s.querySelector('ng-icon')).not.toBeNull();
    }
  });

  it('depois da decisão, aguardando aparece como Desligada e quem pode tem "Ligar de novo"', () => {
    const pode = { ...PODE, podeLiberarDepois: true } as PermissoesDoFluxo;
    const { el, fx } = montar(entrega(fluxo([fatia('E7', lib('aguardando', { decididaPor: 'Ana' }))], {
      permissoes: pode, flagsDeProducao: [flagPrd({ ligado: false })] } as Partial<EntregaFluxo>), 'concluida'));
    const ligar: string[] = [];
    fx.componentInstance.ligar.subscribe((c) => ligar.push(c));
    expect(q(el, 'estado-liberacao')!.textContent).toContain('Desligada');
    expect(q(el, 'liberacao-decidida')).toBeNull();
    expect(q(el, 'ligar-fatia')!.textContent).toContain('Ligar o flag');
    q<HTMLButtonElement>(el, 'ligar-fatia')!.click();
    expect(ligar).toEqual(['E7']);
  });

  it('sem permissão não há botão de ligar; com a pipeline desligando, o estado é Desligando', () => {
    const { el } = montar(entrega(fluxo([fatia('E7', lib('aguardando'))], {
      flagsDeProducao: [flagPrd({ ligado: false, estado: 'aplicando' })] } as Partial<EntregaFluxo>), 'concluida'));
    expect(q(el, 'estado-liberacao')!.textContent).toContain('Desligando');
    expect(q(el, 'ligar-fatia')).toBeNull();
    expect(q<HTMLButtonElement>(el, 'desligar-fatia')!.disabled).toBe(true);
  });

  it('ligando: o botão continua no lugar, inativo; quando termina, vira "Desligar o flag"', () => {
    const ligando = montar(entrega(fluxo([fatia('E7', lib('liberando'))], { flagsDeProducao: [flagPrd({ estado: 'aplicando' })] } as Partial<EntregaFluxo>), 'concluida')).el;
    expect(q<HTMLButtonElement>(ligando, 'ligar-fatia')!.disabled).toBe(true);
    expect(q(ligando, 'desligar-fatia')).toBeNull();
    expect(q(ligando, 'liberacao-concluida')).toBeNull();

    const pronto = montar(entrega(fluxo([fatia('E7', lib('liberada'))], { flagsDeProducao: [flagPrd()] } as Partial<EntregaFluxo>), 'concluida')).el;
    expect(q(pronto, 'ligar-fatia')).toBeNull();
    expect(q<HTMLButtonElement>(pronto, 'desligar-fatia')!.disabled).toBe(false);
  });

  it('liberando mostra spinner que respeita motion-safe', () => {
    const { el } = montar(so(lib('liberando')));
    expect(q(el, 'estado-liberacao')!.querySelector('ng-icon.motion-safe\\:animate-spin')).not.toBeNull();
  });

  it('mostra decididaPor e a autoaprovação quando houver (critério 10)', () => {
    const { el } = montar(so(lib('liberada', { decididaPor: 'Ana <b>X</b>', autoaprovacao: true })));
    const t = q(el, 'liberacao-decidida')!.textContent!;
    expect(t).toContain('Ana <b>X</b>');
    expect(t).toMatch(/autoaprovação/i);
    expect(el.querySelector('b')).toBeNull();
    expect(q(montar(so(lib('liberada'))).el, 'liberacao-decidida')).toBeNull();
  });

  it('estado do flag em qa, hml e prd, com ícone e texto (critério 14)', () => {
    const { el } = montar(so(lib('liberada'), { flagsDeProducao: [flagPrd()] } as Partial<EntregaFluxo>));
    const itens = [...el.querySelectorAll('[data-testid="flag-ambiente"]')];
    expect(itens.map((i) => i.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['qa Ligado', 'hml Ligado', 'prd Ligado']);
    expect(itens.every((i) => i.querySelector('ng-icon'))).toBe(true);
  });

  it('prd divergente e falhou usam texto próprio', () => {
    const { el } = montar(so(lib('liberada'), { flagsDeProducao: [flagPrd({ estado: 'falhou', divergente: true })] } as Partial<EntregaFluxo>));
    expect(el.querySelectorAll('[data-testid="flag-ambiente"]')[2].textContent).toMatch(/Falhou, divergente/);
  });

  it('Reexecutar só existe em falha-ao-liberar; pede confirmação simples e emite uma vez (critério 11)', () => {
    expect(q(montar(so(lib('liberada'))).el, 'reexecutar-fatia')).toBeNull();
    expect(q(montar(so(lib('aguardando'))).el, 'reexecutar-fatia')).toBeNull();
    const { el, ev, fx } = montar(so(lib('falha-ao-liberar')));
    q<HTMLButtonElement>(el, 'reexecutar-fatia')!.click();
    fx.detectChanges();
    expect(ev.reexecutar).toEqual([]);
    expect(q(el, 'confirmar-acao')!.textContent).toMatch(/Reexecutar/);
    q<HTMLButtonElement>(el, 'confirmar-acao-ok')!.click();
    fx.detectChanges();
    expect(ev.reexecutar).toEqual(['E7']);
    expect(q(el, 'confirmar-acao')).toBeNull();
  });

  it('cancelar a confirmação não emite', () => {
    const { el, ev, fx } = montar(so(lib('falha-ao-liberar')));
    q<HTMLButtonElement>(el, 'reexecutar-fatia')!.click();
    fx.detectChanges();
    q<HTMLButtonElement>(el, 'confirmar-acao-cancelar')!.click();
    fx.detectChanges();
    expect(ev.reexecutar).toEqual([]);
    expect(q(el, 'confirmar-acao')).toBeNull();
  });

  it('Desligar em liberada e falha-ao-liberar emite o código (a page abre a gaveta); em aguardando não existe (critério 12)', () => {
    expect(q(montar(so(lib('aguardando'))).el, 'desligar-fatia')).toBeNull();
    expect(q(montar(so(lib('liberando'))).el, 'desligar-fatia')).toBeNull();
    for (const estado of ['liberada', 'falha-ao-liberar']) {
      const { el, ev } = montar(so(lib(estado)));
      q<HTMLButtonElement>(el, 'desligar-fatia')!.click();
      expect(ev.desligar).toEqual(['E7']);
    }
  });

  it('Reaplicar aparece com divergente ou falhou, junto do aviso; some quando o flag está em ordem (critério 13)', () => {
    const ok = montar(so(lib('liberada'), { flagsDeProducao: [flagPrd()] } as Partial<EntregaFluxo>));
    expect(q(ok.el, 'reaplicar-fatia')).toBeNull();
    expect(q(ok.el, 'aviso-divergencia')).toBeNull();
    for (const extra of [{ divergente: true }, { estado: 'falhou' }]) {
      const { el, ev, fx } = montar(so(lib('liberada'), { flagsDeProducao: [flagPrd(extra)] } as Partial<EntregaFluxo>));
      expect(q(el, 'aviso-divergencia')!.textContent).toMatch(/diverg/i);
      q<HTMLButtonElement>(el, 'reaplicar-fatia')!.click();
      fx.detectChanges();
      expect(ev.reaplicar).toEqual([]);
      q<HTMLButtonElement>(el, 'confirmar-acao-ok')!.click();
      expect(ev.reaplicar).toEqual(['E7']);
    }
  });

  it('sem permissão, Desligar, Reaplicar e Reexecutar ficam desativados com o motivo no title', () => {
    const sem = { podeLiberar: false, podeReexecutarLiberacao: false, podeDesligar: false, podeReaplicar: false } as PermissoesDoFluxo;
    const { el } = montar(so(lib('falha-ao-liberar'), { permissoes: sem, flagsDeProducao: [flagPrd({ divergente: true })] } as Partial<EntregaFluxo>));
    for (const id of ['desligar-fatia', 'reaplicar-fatia', 'reexecutar-fatia']) {
      const b = q<HTMLButtonElement>(el, id)!;
      expect(b.disabled).toBe(true);
      expect(b.getAttribute('title')).toMatch(/papel/i);
      expect(b.getAttribute('aria-describedby')).toBeTruthy();
    }
  });

  it('enviando desativa as ações', () => {
    const { el } = montar(so(lib('falha-ao-liberar'), { flagsDeProducao: [flagPrd({ divergente: true })] } as Partial<EntregaFluxo>), { enviando: true });
    for (const id of ['desligar-fatia', 'reaplicar-fatia', 'reexecutar-fatia']) expect(q<HTMLButtonElement>(el, id)!.disabled).toBe(true);
  });

  it('Excluir fica desativado, com o motivo no title, quando não há Fatia aguardando ou falta a decisão', () => {
    const semFatia = q<HTMLButtonElement>(montar(so(lib('liberada'))).el, 'excluir-liberacao')!;
    expect(semFatia.disabled).toBe(true);
    expect(semFatia.getAttribute('aria-describedby')).toBeTruthy();
    const semDecisao = q<HTMLButtonElement>(montar(entrega(fluxo([fatia('E7', lib('aguardando'))]), 'publicada-aguardando-liberacao')).el, 'excluir-liberacao')!;
    expect(semDecisao.getAttribute('title')).toContain('Decida a Liberação primeiro');
  });

  it('Excluir: aguardando depois da decisão exige o papel', () => {
    const dados = entrega(fluxo([fatia('E7', lib('aguardando'))]), 'concluida');
    const botao = () => q<HTMLButtonElement>(montar(dados).el, 'excluir-liberacao')!;
    expect(botao().getAttribute('title')).toContain('Aprovador de negócio');
    for (const f of dados.fluxos) f.permissoes = { ...f.permissoes!, podeExcluir: true };
    expect(botao().disabled).toBe(false);
  });

  it('sem sujeira: Fatia sem liberação na leitura não mostra estado nem ações', () => {
    const { el } = montar(entrega(fluxo([fatia('E7', null)])));
    expect(q(el, 'estado-liberacao')).toBeNull();
    expect(q(el, 'desligar-fatia')).toBeNull();
  });

  describe('[E7c] erro das ações da Fatia e Reaplicar sem liberacao', () => {
    it('mostra o erro recebido num role=alert e nada sem erro', () => {
      const e = so(lib('falha-ao-liberar'));
      expect(montar(e).el.querySelector('[role="alert"]')).toBeNull();
      const { el } = montar(e, { erro: 'A Fatia já está em aplicação.' });
      expect(el.querySelector('[role="alert"]')!.textContent).toContain('A Fatia já está em aplicação.');
    });

    it('Fatia com flag com problema e liberacao null mostra aviso e Reaplicar', () => {
      const { el } = montar(entrega(fluxo([fatia('E7', null)], { flagsDeProducao: [flagPrd({ divergente: true })] } as Partial<EntregaFluxo>)));
      expect(q(el, 'aviso-divergencia')).not.toBeNull();
      expect(q<HTMLButtonElement>(el, 'reaplicar-fatia')!.disabled).toBe(false);
    });
  });

  it('sem violações de acessibilidade (axe), com confirmação aberta', async () => {
    const { fx, el } = montar(so(lib('falha-ao-liberar', { decididaPor: 'Ana', autoaprovacao: true }), { flagsDeProducao: [flagPrd({ divergente: true })] } as Partial<EntregaFluxo>));
    q<HTMLButtonElement>(el, 'reaplicar-fatia')!.click();
    fx.detectChanges();
    document.body.appendChild(el);
    await fx.whenStable();
    const r = await axe.run(el, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    el.remove();
    expect(r.violations).toEqual([]);
  });
});
