import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo, PermissoesDoFluxo } from '../entregas.tipos';
import { FluxoFaixaComponent } from './fluxo-faixa.component';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z',
});
const PERM: PermissoesDoFluxo = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };
const ANTES_DA_PRD = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'aguardando-aprovacao'), etapa('prd', 'nao-iniciado')];
const EM_PRODUCAO = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')];
const fluxo = (etapas: EntregaEtapa[], permissoes: Partial<PermissoesDoFluxo>, over: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [{ codigo: 'E6', comFlag: true }], etapas,
  estado: 'em-andamento', permissoes: { ...PERM, ...permissoes }, ...over,
});

describe('[E6] FluxoFaixaComponent (Cancelar, Rollback e estados)', () => {
  const montar = (f: EntregaFluxo, habilitado = true) => {
    const fixture = TestBed.createComponent(FluxoFaixaComponent);
    fixture.componentRef.setInput('fluxo', f);
    fixture.componentRef.setInput('reversaoHabilitada', habilitado);
    fixture.detectChanges();
    return fixture;
  };
  const q = (fx: ReturnType<typeof montar>, id: string) => (fx.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);

  it('Features:E6 desligada: nenhum botão nem estado novo', () => {
    const fx = montar(fluxo(EM_PRODUCAO, { podeCancelar: true, podeReverter: true }, { rollback: { estado: 'falhou', shaAlvo: 'a', motivo: 'm', por: 'p', contractIgnorado: false } }), false);
    for (const id of ['cancelar-fluxo', 'rollback-fluxo', 'reexecutar-rollback', 'fluxo-cancelado', 'fluxo-rollback']) expect(q(fx, id)).toBeNull();
  });

  it('Cancelar habilitado com podeCancelar e emite cancelar', () => {
    const fx = montar(fluxo(ANTES_DA_PRD, { podeCancelar: true }));
    let emitiu = 0;
    fx.componentInstance.cancelar.subscribe(() => emitiu++);
    const b = q(fx, 'cancelar-fluxo')!;
    expect(b.textContent).toContain('Cancelar');
    expect(b.disabled).toBe(false);
    expect(b.getAttribute('title')).toBeNull();
    b.click();
    expect(emitiu).toBe(1);
  });

  it('Cancelar sem permissão: desativado, com o motivo da API no title, e não emite', () => {
    const fx = montar(fluxo(ANTES_DA_PRD, { podeCancelar: false, motivoDeNaoPoder: { cancelar: 'cancelamento.fluxo-invalido' } }));
    let emitiu = 0;
    fx.componentInstance.cancelar.subscribe(() => emitiu++);
    const b = q(fx, 'cancelar-fluxo')!;
    expect(b.disabled).toBe(true);
    expect(b.getAttribute('title')).toBeTruthy();
    b.click();
    expect(emitiu).toBe(0);
  });

  it('Rollback só aparece com a prd concluída ou falhada; habilitado com podeReverter e emite reverter', () => {
    expect(q(montar(fluxo(ANTES_DA_PRD, { podeReverter: true })), 'rollback-fluxo')).toBeNull();
    const fx = montar(fluxo(EM_PRODUCAO, { podeReverter: true }));
    let emitiu = 0;
    fx.componentInstance.reverter.subscribe(() => emitiu++);
    const b = q(fx, 'rollback-fluxo')!;
    expect(b.disabled).toBe(false);
    b.click();
    expect(emitiu).toBe(1);
    const falhou = montar(fluxo([...EM_PRODUCAO.slice(0, 3), etapa('prd', 'falhou')], { podeReverter: true }));
    expect(q(falhou, 'rollback-fluxo')).not.toBeNull();
  });

  it('Rollback sem permissão: desativado com o motivo no title', () => {
    const fx = montar(fluxo(EM_PRODUCAO, { podeReverter: false, motivoDeNaoPoder: { reverter: 'rollback.ja-em-rollback' } }));
    const b = q(fx, 'rollback-fluxo')!;
    expect(b.disabled).toBe(true);
    expect(b.getAttribute('title')).toMatch(/rollback/i);
  });

  it('Fluxo em-rollback: estado em texto + ícone, com o SHA alvo e quem pediu; sem botão de Rollback', () => {
    const fx = montar(fluxo(EM_PRODUCAO, { podeReverter: false }, {
      estado: 'em-rollback', rollback: { estado: 'executando', shaAlvo: 'def5678abcd', motivo: 'quebrou o extrato', por: 'Bia Souza', contractIgnorado: false },
    }));
    const el = q(fx, 'fluxo-rollback')!;
    expect(el.textContent).toContain('Em rollback');
    expect(el.textContent).toContain('def5678');
    expect(el.textContent).toContain('Bia Souza');
    expect(el.textContent).toContain('quebrou o extrato');
    expect(el.querySelector('ng-icon')).not.toBeNull();
    expect(q(fx, 'rollback-fluxo')).toBeNull();
    expect(q(fx, 'reexecutar-rollback')).toBeNull();
  });

  it('rollback que falhou mostra Reexecutar, que emite; fica desativado só sem papel', () => {
    const rollback = { estado: 'falhou', shaAlvo: 'def5678', motivo: 'quebrou o extrato', por: 'Bia', contractIgnorado: false };
    const fx = montar(fluxo(EM_PRODUCAO, {}, { estado: 'em-rollback', rollback }));
    let emitiu = 0;
    fx.componentInstance.reexecutarRollback.subscribe(() => emitiu++);
    const b = q(fx, 'reexecutar-rollback')!;
    expect(b.disabled).toBe(false);
    b.click();
    expect(emitiu).toBe(1);
    const sem = montar(fluxo(EM_PRODUCAO, { motivoDeNaoPoder: { reverter: 'acesso.papel-insuficiente' } }, { estado: 'em-rollback', rollback }));
    expect(q(sem, 'reexecutar-rollback')!.disabled).toBe(true);
    expect(q(sem, 'reexecutar-rollback')!.getAttribute('title')).toMatch(/Publicador/);
  });

  it('contract ignorado pelo MOR fica marcado no estado do rollback', () => {
    const fx = montar(fluxo(EM_PRODUCAO, {}, { estado: 'em-rollback', rollback: { estado: 'concluido', shaAlvo: 'def5678', motivo: 'm', por: 'Ana', contractIgnorado: true } }));
    expect(q(fx, 'fluxo-rollback')!.textContent).toMatch(/contract/i);
  });

  it('Fluxo cancelado revertido ou absorvido: texto, motivo e nome (escapados); sem Cancelar nem Rollback', () => {
    const revertido = montar(fluxo(ANTES_DA_PRD, { podeCancelar: true }, { cancelamento: { destino: 'reverter', motivo: '<b>negócio</b> desistiu', por: 'Ana Lima', em: '2026-12-18T10:00:00Z' } }));
    const t = q(revertido, 'fluxo-cancelado')!;
    expect(t.textContent).toContain('Cancelado, código revertido');
    expect(t.textContent).toContain('Ana Lima');
    expect(t.textContent).toContain('<b>negócio</b> desistiu');
    expect(t.querySelector('b')).toBeNull();
    expect(q(revertido, 'cancelar-fluxo')).toBeNull();
    const absorvido = montar(fluxo(ANTES_DA_PRD, {}, { cancelamento: { destino: 'absorver', motivo: 'mudou a prioridade', por: 'Ana', em: '2026-12-18T10:00:00Z' } }));
    expect(q(absorvido, 'fluxo-cancelado')!.textContent).toContain('Cancelado, código absorvido');
  });

  it('Etapas pendentes de um Fluxo cancelado aparecem como canceladas', () => {
    const fx = montar(fluxo(ANTES_DA_PRD, {}, { cancelamento: { destino: 'absorver', motivo: 'mudou a prioridade', por: 'Ana', em: '2026-12-18T10:00:00Z' } }));
    expect((fx.nativeElement as HTMLElement).querySelector('[data-etapa="hml"]')!.textContent).toContain('Cancelada');
  });

  it('Fatia ComContract é marcada na lista da Entrega', () => {
    const fx = montar(fluxo(EM_PRODUCAO, {}, { fatias: [{ codigo: 'E7', comFlag: false, comContract: true }, { codigo: 'E6', comFlag: true, comContract: false }] }));
    const marcas = Array.from((fx.nativeElement as HTMLElement).querySelectorAll('[data-testid="fatia-contract"]'));
    expect(marcas).toHaveLength(1);
    expect(marcas[0].textContent).toContain('E7');
    expect(marcas[0].textContent).toMatch(/contract/i);
  });
});
