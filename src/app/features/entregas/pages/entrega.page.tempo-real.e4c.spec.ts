import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { TempoRealService } from '../../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../../core/tempo-real/tempo-real.tipos';
import { AnalisesService } from '../analises.service';
import { EntregasApiService } from '../entregas-api.service';
import type { Entrega, EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string, extra: Partial<EntregaEtapa> = {}): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z', ...extra,
});
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: true, podeReexecutar: true };
const fluxo = (over: Partial<EntregaFluxo>): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], permissoes: PERM,
  etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], ...over,
});
const entrega = (f: EntregaFluxo, estado = 'em-andamento'): Entrega => ({
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-11T10:00:00Z', estado, vezDe: null, fluxos: [f],
});

describe('[E4c] EntregaPage · entrega.atualizada recarrega sem fechar painel nem gaveta', () => {
  let eventos: Subject<EventoTempoReal>;
  let api: { obter: ReturnType<typeof vi.fn> };
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const ciclo = async (fx: { detectChanges: () => void; whenStable: () => Promise<unknown> }) => { fx.detectChanges(); await fx.whenStable(); fx.detectChanges(); };
  const evento = (): EventoTempoReal => ({ tipo: 'entrega.atualizada', aplicacaoId: 'a1', entregaId: 'e1', fluxoId: 'f1', etapa: 'hml', estado: 'executando' });

  const montar = async (inicial: Entrega) => {
    api = { obter: vi.fn(async () => inicial) };
    eventos = new Subject<EventoTempoReal>();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasApiService, useValue: api },
        { provide: TempoRealService, useValue: { eventos, estado: signal('ao-vivo'), ativo: signal(true), iniciar: vi.fn(), parar: vi.fn() } },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn(), ordemDosAchados: () => null } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (f: string) => f === 'E4c' } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
    const fx = TestBed.createComponent(EntregaPage);
    await ciclo(fx);
    await ciclo(fx);
    return fx;
  };
  const chegou = async (fx: Awaited<ReturnType<typeof montar>>, nova: Entrega) => {
    api.obter.mockResolvedValue(nova);
    eventos.next(evento());
    await vi.advanceTimersByTimeAsync(1500);
    await ciclo(fx);
  };

  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }));
  afterEach(() => vi.useRealTimers());

  it('Fluxo sai da fila: a faixa vira Em andamento e a gaveta Substituir aberta continua aberta, com o motivo digitado', async () => {
    const fx = await montar(entrega(fluxo({ estado: 'em-fila', posicaoNaFila: 2, ocupadoPor: 'Fluxo do Pedro' })));
    expect(q('estado-do-fluxo')!.textContent).toContain('Em fila');
    q('substituir')!.click();
    await ciclo(fx);
    const campo = q<HTMLTextAreaElement>('substituir-motivo')!;
    campo.value = 'urgência da folha';
    campo.dispatchEvent(new Event('input'));
    await ciclo(fx);

    await chegou(fx, entrega(fluxo({ estado: 'em-andamento', permissoes: { ...PERM, podeSubstituir: false } })));

    expect(q('estado-do-fluxo')?.textContent ?? '').not.toContain('Em fila');
    expect(q('substituir')).toBeNull();
    expect(q<HTMLTextAreaElement>('substituir-motivo')).not.toBeNull();
    expect(q<HTMLTextAreaElement>('substituir-motivo')!.value).toBe('urgência da folha');
  });

  it('Fluxo vira Superado: a faixa mostra "Superado por" e o painel da Etapa aberto continua aberto', async () => {
    const fx = await montar(entrega(fluxo({ estado: 'em-andamento', etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'executando'), etapa('prd', 'nao-iniciado')] })));
    (document.querySelector('[data-etapa="hml"]') as HTMLElement).click();
    await ciclo(fx);
    expect(q('etapa-painel')).not.toBeNull();

    await chegou(fx, entrega(fluxo({
      estado: 'superado', superadoPor: 'valuto-api (Entrega 43)', fatias: [{ codigo: 'E4c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: true }],
      etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'executando'), etapa('prd', 'nao-iniciado')],
    }), 'superada'));

    expect(q('estado-do-fluxo')!.textContent).toContain('Superado por valuto-api (Entrega 43)');
    expect(q('aviso-flag-no-qa')).not.toBeNull();
    expect(q('entrega-superada')).not.toBeNull();
    expect(q('etapa-painel')).not.toBeNull();
  });

  it('Deploy muda: o painel aberto da Etapa mostra os Deploys novos sem fechar', async () => {
    const falhou = etapa('hml', 'falhou', { codigoFalha: 'pipeline.falhou', podeReexecutar: true, deploys: [{ destino: 'hml-a', estado: 'falhou' }] });
    const antes = fluxo({ estado: 'em-andamento', etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), falhou, etapa('prd', 'nao-iniciado')] });
    const fx = await montar(entrega(antes, 'bloqueada-ou-falha'));
    (document.querySelector('[data-etapa="hml"]') as HTMLElement).click();
    await ciclo(fx);
    expect(q('deploys')!.textContent).toContain('hml-a');
    expect(q('reexecutar')).not.toBeNull();

    await chegou(fx, entrega(fluxo({
      estado: 'em-andamento',
      etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'executando', { deploys: [{ destino: 'hml-a', estado: 'executando' }, { destino: 'hml-b', estado: 'executando' }] }), etapa('prd', 'nao-iniciado')],
    })));

    expect(q('etapa-painel')).not.toBeNull();
    expect(document.querySelectorAll('[data-testid="deploy"]').length).toBe(2);
    expect(q('deploys')!.textContent).toContain('hml-b');
    expect(q('reexecutar')).toBeNull();
  });
});
