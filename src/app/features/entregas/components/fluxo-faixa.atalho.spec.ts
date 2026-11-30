import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { FluxoFaixaComponent } from './fluxo-faixa.component';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-27T10:00:00Z',
});
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };
const fluxo = (etapas: EntregaEtapa[], podeUsarAtalho: boolean): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas, permissoes: { ...PERM, podeUsarAtalho },
});
const EM_ANDAMENTO = [etapa('abertura', 'concluido'), etapa('qa', 'executando'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')];

describe('[E3] FluxoFaixaComponent (Usar o Atalho)', () => {
  const montar = (f: EntregaFluxo, habilitado = true) => {
    const fixture = TestBed.createComponent(FluxoFaixaComponent);
    fixture.componentRef.setInput('fluxo', f);
    fixture.componentRef.setInput('atalhoHabilitado', habilitado);
    fixture.detectChanges();
    return fixture;
  };
  const botao = (fx: ReturnType<typeof montar>) => (fx.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="usar-atalho"]');

  it('com permissão: botão habilitado que emite usarAtalho', () => {
    const fx = montar(fluxo(EM_ANDAMENTO, true));
    let emitiu = 0;
    fx.componentInstance.usarAtalho.subscribe(() => emitiu++);
    expect(botao(fx)!.textContent).toContain('Usar o Atalho');
    expect(botao(fx)!.disabled).toBe(false);
    botao(fx)!.click();
    expect(emitiu).toBe(1);
  });

  it('sem permissão: desativado com o papel no title', () => {
    const fx = montar(fluxo(EM_ANDAMENTO, false));
    expect(botao(fx)!.disabled).toBe(true);
    expect(botao(fx)!.getAttribute('title')).toMatch(/Publicador/);
  });

  it('com a flag E3 desligada o botão não existe, mesmo com permissão', () => {
    expect(botao(montar(fluxo(EM_ANDAMENTO, true), false))).toBeNull();
  });

  it('sem Etapa a pular (qa e hml já decididas ou puladas) o botão não aparece', () => {
    const decididas = [etapa('abertura', 'concluido'), etapa('qa', 'pulada'), etapa('hml', 'concluido'), etapa('prd', 'aguardando-aprovacao')];
    expect(botao(montar(fluxo(decididas, true)))).toBeNull();
  });

  it('qa reprovada: o Atalho não é oferecido', () => {
    const reprovada = [etapa('abertura', 'concluido'), etapa('qa', 'reprovada'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')];
    expect(botao(montar(fluxo(reprovada, true)))).toBeNull();
  });
});
