import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { EtapaPainelComponent } from './etapa-painel.component';

const etapa = (nome: string, estado: string, extra: Partial<EntregaEtapa> = {}): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z', ...extra,
});
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };
const fluxo = (permissoes: EntregaFluxo['permissoes']): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas: [], permissoes,
});

describe('[E4c] EtapaPainelComponent (Reexecutar e Deploys)', () => {
  const montar = (e: EntregaEtapa, permissoes: EntregaFluxo['permissoes'], extra: Record<string, unknown> = { orquestracaoHabilitada: true }) => {
    const fixture = TestBed.createComponent(EtapaPainelComponent);
    fixture.componentRef.setInput('etapa', e);
    fixture.componentRef.setInput('fluxo', fluxo(permissoes));
    for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return fixture;
  };
  type Fx = ReturnType<typeof montar>;
  const q = (fx: Fx, id: string) => (fx.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const btn = (fx: Fx, id: string) => q(fx, id) as HTMLButtonElement | null;

  it('Etapa falhou com podeReexecutar: Reexecutar habilitado e abre a confirmação', () => {
    const fx = montar(etapa('hml', 'falhou'), { ...PERM, podeReexecutar: true });
    let abriu = 0;
    fx.componentInstance.abrirReexecutar.subscribe(() => abriu++);
    expect(btn(fx, 'reexecutar')!.disabled).toBe(false);
    btn(fx, 'reexecutar')!.click();
    expect(abriu).toBe(1);
  });

  it('sem podeReexecutar: desativado com o motivo no title', () => {
    const fx = montar(etapa('hml', 'falhou'), { ...PERM, podeReexecutar: false });
    expect(btn(fx, 'reexecutar')!.disabled).toBe(true);
    expect(btn(fx, 'reexecutar')!.getAttribute('title')).toMatch(/papel/i);
  });

  it('Fluxo permite mas a Etapa não (etapa.podeReexecutar=false): Reexecutar desativado', () => {
    const fx = montar(etapa('hml', 'falhou', { podeReexecutar: false }), { ...PERM, podeReexecutar: true });
    expect(btn(fx, 'reexecutar')!.disabled).toBe(true);
  });

  it('Etapa barrada no gate: Reexecutar aparece; barrada pelo resultado, não', () => {
    const perm = { ...PERM, podeReexecutar: true };
    expect(q(montar(etapa('qa', 'bloqueada', { codigoFalha: 'gate.bloqueado' }), perm), 'reexecutar')).not.toBeNull();
    expect(q(montar(etapa('qa', 'bloqueada', { codigoFalha: 'resultado.bloqueado' }), perm), 'reexecutar')).toBeNull();
  });

  it('Etapa em outro estado: o botão não existe', () => {
    for (const estado of ['executando', 'concluido', 'nao-iniciado', 'bloqueada']) {
      expect(q(montar(etapa('hml', estado), { ...PERM, podeReexecutar: true }), 'reexecutar')).toBeNull();
    }
  });

  it('Features:E4c desligada: sem Reexecutar nem Deploys', () => {
    const fx = montar(etapa('hml', 'falhou', { deploys: [{ destino: 'k8s-a', estado: 'falhou' }] }), { ...PERM, podeReexecutar: true }, {});
    expect(q(fx, 'reexecutar')).toBeNull();
    expect(q(fx, 'deploys')).toBeNull();
  });

  it('erro da Reexecução em role=alert quando informado', () => {
    const fx = montar(etapa('hml', 'falhou'), { ...PERM, podeReexecutar: true }, { orquestracaoHabilitada: true, erroDaReexecucao: 'Sem permissão.' });
    expect(q(fx, 'erro-da-reexecucao')!.getAttribute('role')).toBe('alert');
    expect(q(fx, 'erro-da-reexecucao')!.textContent).toContain('Sem permissão.');
  });

  it('lista cada Destino com o estado em texto e ícone, sem botão por Destino', () => {
    const deploys = [
      { destino: 'k8s-a', estado: 'executando' }, { destino: 'k8s-b', estado: 'concluido' },
      { destino: 'k8s-c', estado: 'falhou' }, { destino: 'k8s-d', estado: 'cancelado' },
    ];
    const fx = montar(etapa('hml', 'falhou', { deploys }), { ...PERM, podeReexecutar: true });
    const itens = Array.from((fx.nativeElement as HTMLElement).querySelectorAll('[data-testid="deploy"]'));
    expect(itens.map((i) => i.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      expect.stringContaining('k8s-a'), expect.stringContaining('k8s-b'), expect.stringContaining('k8s-c'), expect.stringContaining('k8s-d'),
    ]);
    expect(itens[0].textContent).toContain('Executando');
    expect(itens[1].textContent).toContain('Concluído');
    expect(itens[2].textContent).toContain('Falhou');
    expect(itens[3].textContent).toContain('Cancelado');
    for (const i of itens) {
      expect(i.querySelector('ng-icon')).not.toBeNull();
      expect(i.querySelector('button')).toBeNull();
    }
  });

  it('nome de Destino com HTML entra como texto (escape)', () => {
    const fx = montar(etapa('hml', 'concluido', { deploys: [{ destino: '<img src=x onerror=alert(1)>', estado: 'concluido' }] }), PERM);
    expect(q(fx, 'deploy')!.textContent).toContain('<img src=x');
    expect((fx.nativeElement as HTMLElement).querySelector('img')).toBeNull();
  });
});
