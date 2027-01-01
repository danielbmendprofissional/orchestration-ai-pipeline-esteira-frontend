import { TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import type { Entrega, EntregaFatia, EntregaFluxo } from '../entregas.tipos';
import type { VisaoDasNotas } from '../notas.tipos';
import { LiberacaoSecaoComponent } from './liberacao-secao.component';

const etapa = (nome: string, estado: string) => ({ etapa: nome, estado });
const EM_PRD = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')];
const ANTES = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'aguardando-aprovacao')];
const fatia = (codigo: string, extra: Partial<EntregaFatia> = {}): EntregaFatia =>
  ({ codigo, comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: { estado: 'aguardando', semFlag: false, decididaPor: null, autoaprovacao: false }, ...extra }) as EntregaFatia;
const fluxo = (id: string, projeto: string, fatias: EntregaFatia[], etapas = EM_PRD, extra: Partial<EntregaFluxo> = {}): EntregaFluxo =>
  ({ id, projeto: { id: 'p-' + id, nome: projeto }, tipoMudanca: 'feature', fatias, etapas, estado: undefined, permissoes: { podeLiberar: true }, flagsDeProducao: [], ...extra }) as unknown as EntregaFluxo;
const entrega = (fluxos: EntregaFluxo[], estado = 'publicada-aguardando-liberacao'): Entrega =>
  ({ id: 'e1', estado, vezDe: 'aprovador-de-negocio', fluxos }) as unknown as Entrega;
const visao = (texto: string): VisaoDasNotas => ({
  dados: { estado: 'pronta', notas: [{ codigoFatia: 'E7', titulo: 'Liberação', texto, origem: 'gerada', editadaPor: null, editadaEm: null, versao: 1 }], mudancasTecnicas: null, permissoes: { podeEditar: true, podeGerar: true } },
  carregando: false, erro: null, ocupado: false, erroDaAcao: null, aviso: null,
});

describe('[E7c] LiberacaoSecaoComponent', () => {
  const montar = (e: Entrega, entradas: Record<string, unknown> = {}) => {
    const fx = TestBed.createComponent(LiberacaoSecaoComponent);
    fx.componentRef.setInput('entrega', e);
    for (const [k, v] of Object.entries(entradas)) fx.componentRef.setInput(k, v);
    const eventos = { alternar: [] as string[], todas: 0, liberar: 0 };
    fx.componentInstance.alternar.subscribe((c) => eventos.alternar.push(c));
    fx.componentInstance.selecionarTodas.subscribe(() => eventos.todas++);
    fx.componentInstance.liberar.subscribe(() => eventos.liberar++);
    fx.detectChanges();
    return { fx, eventos, el: fx.nativeElement as HTMLElement };
  };
  const q = <T extends HTMLElement>(el: HTMLElement, id: string) => el.querySelector<T>(`[data-testid="${id}"]`);
  const caixa = (el: HTMLElement, codigo: string) => el.querySelector<HTMLInputElement>(`input[aria-label="Liberar ${codigo}"]`)!;
  const duas = () => entrega([fluxo('fa', 'api', [fatia('E7'), fatia('E8', { comFlag: false, liberacao: { estado: 'liberada', semFlag: true, decididaPor: null, autoaprovacao: false } })]), fluxo('ff', 'front', [fatia('E7')])]);

  it('mostra a ordem API para front e o texto das não marcadas (critério 2)', () => {
    const { el } = montar(duas());
    expect(q(el, 'ordem-liberacao')!.textContent).toMatch(/1\s*·\s*API[\s\S]*2\s*·\s*Front/);
    expect(q(el, 'texto-nao-marcadas')!.textContent).toMatch(/Desligada[\s\S]*ligada depois/);
    expect(el.querySelectorAll('[data-testid="fatia-liberacao"]').length).toBe(2);
  });

  it('Entrega concluída mostra "Concluída" e nenhuma ação de liberar', () => {
    const { el } = montar(duas(), {});
    const concl = montar(entrega(duas().fluxos, 'concluida'));
    expect(q(concl.el, 'liberacao-concluida')!.textContent).toContain('Concluída');
    expect(q(concl.el, 'liberar-selecionadas')).toBeNull();
    expect(q(el, 'liberacao-concluida')).toBeNull();
  });

  it('Notas de cada Fluxo em leitura: sem Editar, Regenerar nem Gerar (critério 3)', () => {
    const { el } = montar(duas(), { notas: [{ fluxoId: 'fa', visao: visao('Nota da API') }, { fluxoId: 'ff', visao: visao('Nota do front') }] });
    expect(el.textContent).toContain('Nota da API');
    expect(el.textContent).toContain('Nota do front');
    expect(q(el, 'editar-nota')).toBeNull();
    expect(q(el, 'regenerar-nota')).toBeNull();
    expect(q(el, 'gerar-notas')).toBeNull();
  });

  it('Fatia com flag aguardando é marcável e a caixa tem rótulo; marcar emite (critério 4)', () => {
    const { el, eventos } = montar(entrega([fluxo('fa', 'api', [fatia('E7')])]), { selecao: [] });
    const c = caixa(el, 'E7');
    expect(c.disabled).toBe(false);
    c.click();
    expect(eventos.alternar).toEqual(['E7']);
  });

  it('Fatia sem flag aparece "liberada sem flag" e travada (critério 4)', () => {
    const { el } = montar(duas());
    expect(caixa(el, 'E8').disabled).toBe(true);
    expect(el.textContent).toContain('liberada sem flag');
  });

  it('api + frontend com um Fluxo fora de produção: desativada com o motivo no title (critério 4)', () => {
    const { el } = montar(entrega([fluxo('fa', 'api', [fatia('E7')]), fluxo('ff', 'front', [fatia('E7')], ANTES)]));
    const c = caixa(el, 'E7');
    expect(c.disabled).toBe(true);
    expect(c.getAttribute('title')).toMatch(/os dois Fluxos estão em produção/);
    expect(el.textContent).toMatch(/espera os dois Fluxos em produção/);
  });

  it('caixa reflete a seleção e Selecionar todas emite', () => {
    const { el, eventos } = montar(entrega([fluxo('fa', 'api', [fatia('E7'), fatia('E9')])]), { selecao: ['E9'] });
    expect(caixa(el, 'E9').checked).toBe(true);
    expect(caixa(el, 'E7').checked).toBe(false);
    q<HTMLButtonElement>(el, 'selecionar-todas')!.click();
    expect(eventos.todas).toBe(1);
  });

  it('Liberar selecionadas emite com podeLiberar; sem papel fica desativado com title (critério 6)', () => {
    const { el, eventos } = montar(duas(), { selecao: ['E7'] });
    const b = q<HTMLButtonElement>(el, 'liberar-selecionadas')!;
    expect(b.textContent).toContain('Liberar selecionadas');
    expect(b.disabled).toBe(false);
    b.click();
    expect(eventos.liberar).toBe(1);
    const sem = montar(entrega([fluxo('fa', 'api', [fatia('E7')], EM_PRD, { permissoes: { podeLiberar: false } } as Partial<EntregaFluxo>)]), { selecao: ['E7'] });
    const bs = q<HTMLButtonElement>(sem.el, 'liberar-selecionadas')!;
    expect(bs.disabled).toBe(true);
    expect(bs.getAttribute('title')).toMatch(/Aprovador de negócio/);
  });

  it('sem nenhuma marcada, a ação é "Concluir sem liberar nada" (critério 7)', () => {
    const { el, eventos } = montar(duas(), { selecao: [] });
    const b = q<HTMLButtonElement>(el, 'liberar-selecionadas')!;
    expect(b.textContent).toContain('Concluir sem liberar nada');
    b.click();
    expect(eventos.liberar).toBe(1);
  });

  it('nome de Fatia e de Projeto entram escapados', () => {
    const { el } = montar(entrega([fluxo('fa', '<img src=x onerror=alert(1)>', [fatia('<b>E7</b>')])]));
    expect(el.querySelector('img')).toBeNull();
    expect(el.textContent).toContain('<b>E7</b>');
  });

  it('sem violações de acessibilidade (axe)', async () => {
    const { fx, el } = montar(duas(), { selecao: ['E7'], notas: [{ fluxoId: 'fa', visao: visao('Nota da API') }, { fluxoId: 'ff', visao: visao('Nota do front') }] });
    document.body.appendChild(el);
    await fx.whenStable();
    const r = await axe.run(el, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    el.remove();
    expect(r.violations).toEqual([]);
  });
});
