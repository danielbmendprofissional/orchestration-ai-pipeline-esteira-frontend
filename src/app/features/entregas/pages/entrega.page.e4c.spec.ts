import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AnalisesService } from '../analises.service';
import { EntregasService } from '../entregas.service';
import type { Entrega, EntregaEtapa } from '../entregas.tipos';
import { OrquestracaoDaEntregaService } from '../orquestracao-da-entrega.service';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z',
});
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: true };
const entrega = (): Entrega => ({
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-11T10:00:00Z', estado: 'em-andamento', vezDe: null,
  fluxos: [{
    id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], estado: 'em-fila', posicaoNaFila: 2, ocupadoPor: 'Fluxo do Pedro',
    etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], permissoes: PERM,
  }],
});

describe('[E4c] EntregaPage (Substituir)', () => {
  const ligada = signal(true);
  const erro = signal<string | null>(null);
  const enviando = signal(false);
  const orq = {
    habilitado: ligada, enviando, erro,
    substituir: vi.fn<(...a: unknown[]) => Promise<boolean>>(async () => true),
    reexecutar: vi.fn(async () => true),
    limparErro: vi.fn(() => erro.set(null)),
  };
  const servico = {
    entrega: signal<Entrega | null>(null), carregando: signal(false), erro: signal(null), etapaAberta: signal(null), estadoTempoReal: signal('ao-vivo'),
    acompanhar: vi.fn(async () => undefined), parar: vi.fn(), tentarDeNovo: vi.fn(async () => undefined), abrirEtapa: vi.fn((fluxoId: string, nome: string) => servico.etapaAberta.set((servico.entrega()?.fluxos.find((f) => f.id === fluxoId)?.etapas.find((x) => x.etapa === nome) ?? null) as never)), fecharEtapa: vi.fn(),
  };
  const montar = async () => {
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    await fx.whenStable();
    fx.detectChanges();
    return fx;
  };
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const atualizar = async (fx: Awaited<ReturnType<typeof montar>>) => { fx.detectChanges(); await fx.whenStable(); fx.detectChanges(); };

  beforeEach(() => {
    ligada.set(true); erro.set(null); enviando.set(false); orq.substituir.mockReset(); orq.substituir.mockResolvedValue(true); orq.limparErro.mockClear();
    servico.entrega.set(entrega());
    servico.etapaAberta.set(null);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasService, useValue: servico },
        { provide: OrquestracaoDaEntregaService, useValue: orq },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn(), ordemDosAchados: () => null } },
        { provide: FeatureFlagsService, useValue: { isEnabled: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
  });

  it('Substituir abre a gaveta com quem será Superado; confirmar envia uma vez e fecha', async () => {
    const fx = await montar();
    q('substituir')!.click();
    await atualizar(fx);
    expect(q('substituir-alvo')!.textContent).toContain('Fluxo do Pedro');
    const campo = q<HTMLTextAreaElement>('substituir-motivo')!;
    campo.value = 'urgência da folha';
    campo.dispatchEvent(new Event('input'));
    await atualizar(fx);
    q('substituir-confirmar')!.click();
    await atualizar(fx);
    expect(orq.substituir).toHaveBeenCalledExactlyOnceWith('e1', 'f1', 'urgência da folha');
    expect(q('substituir-motivo')).toBeNull();
  });

  it('API recusou: a gaveta continua aberta com a mensagem da API', async () => {
    orq.substituir.mockImplementation(async () => { erro.set('O Fluxo não está mais na fila.'); return false; });
    const fx = await montar();
    q('substituir')!.click();
    await atualizar(fx);
    const campo = q<HTMLTextAreaElement>('substituir-motivo')!;
    campo.value = 'urgência da folha';
    campo.dispatchEvent(new Event('input'));
    await atualizar(fx);
    q('substituir-confirmar')!.click();
    await atualizar(fx);
    expect(q('substituir-motivo')).not.toBeNull();
    expect(q('substituir-erro')!.textContent).toContain('O Fluxo não está mais na fila.');
  });

  it('erro do Substituir fica na gaveta e não aparece no painel de uma Etapa que falhou', async () => {
    const e = entrega();
    const falhada = { ...etapa('hml', 'falhou'), podeReexecutar: true };
    e.fluxos.push({
      ...e.fluxos[0], id: 'f2', estado: 'em-andamento', posicaoNaFila: null, ocupadoPor: null,
      etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), falhada, etapa('prd', 'nao-iniciado')],
      permissoes: { ...PERM, podeSubstituir: false, podeReexecutar: true },
    } as never);
    servico.entrega.set(e);
    servico.etapaAberta.set(e.fluxos[0].etapas[2] as never);
    orq.substituir.mockImplementation(async () => { erro.set('O Fluxo não está mais na fila.'); return false; });
    const fx = await montar();
    q('substituir')!.click();
    await atualizar(fx);
    const campo = q<HTMLTextAreaElement>('substituir-motivo')!;
    campo.value = 'urgência da folha';
    campo.dispatchEvent(new Event('input'));
    await atualizar(fx);
    q('substituir-confirmar')!.click();
    await atualizar(fx);
    servico.etapaAberta.set(falhada as never);
    await atualizar(fx);
    expect(q('substituir-erro')!.textContent).toContain('O Fluxo não está mais na fila.');
    expect(q('erro-da-reexecucao')).toBeNull();
    servico.etapaAberta.set(null);
  });

  it('flag E4c desligada: sem estado de fila nem Substituir (tela da E3)', async () => {
    ligada.set(false);
    const fx = await montar();
    expect(q('estado-do-fluxo')).toBeNull();
    expect(q('substituir')).toBeNull();
    expect(fx.nativeElement.querySelector('est-substituir-gaveta')).toBeNull();
  });

  it('cancelar fecha a gaveta e limpa o erro', async () => {
    const fx = await montar();
    q('substituir')!.click();
    await atualizar(fx);
    q('substituir-cancelar')!.click();
    await atualizar(fx);
    expect(q('substituir-motivo')).toBeNull();
    expect(orq.limparErro).toHaveBeenCalled();
    expect(orq.substituir).not.toHaveBeenCalled();
  });
});
