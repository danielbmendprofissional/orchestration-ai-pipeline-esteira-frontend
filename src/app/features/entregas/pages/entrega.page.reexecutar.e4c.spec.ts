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

const falhou: EntregaEtapa = {
  etapa: 'hml', estado: 'falhou', codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z', deploys: [{ destino: 'k8s-b', estado: 'falhou' }],
};
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeReexecutar: true };
const entrega = (): Entrega => ({
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-11T10:00:00Z', estado: 'bloqueada-ou-falha', vezDe: null,
  fluxos: [{ id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas: [falhou], permissoes: PERM }],
});

describe('[E4c] EntregaPage (Reexecutar)', () => {
  const ligada = signal(true);
  const erro = signal<string | null>(null);
  const orq = {
    habilitado: ligada, enviando: signal(false), erro,
    substituir: vi.fn(async () => true),
    reexecutar: vi.fn<(...a: unknown[]) => Promise<boolean>>(async () => true),
    limparErro: vi.fn(() => erro.set(null)),
  };
  const servico = {
    entrega: signal<Entrega | null>(null), carregando: signal(false), erro: signal(null), etapaAberta: signal<EntregaEtapa | null>(null), estadoTempoReal: signal('ao-vivo'),
    acompanhar: vi.fn(async () => undefined), parar: vi.fn(), tentarDeNovo: vi.fn(async () => undefined), abrirEtapa: vi.fn(), fecharEtapa: vi.fn(),
  };
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const atualizar = async (fx: { detectChanges(): void; whenStable(): Promise<unknown> }) => { fx.detectChanges(); await fx.whenStable(); fx.detectChanges(); };
  const montar = async () => {
    const fx = TestBed.createComponent(EntregaPage);
    await atualizar(fx);
    return fx;
  };

  beforeEach(() => {
    ligada.set(true); erro.set(null); orq.reexecutar.mockReset(); orq.reexecutar.mockResolvedValue(true); orq.limparErro.mockClear();
    const e = entrega();
    servico.entrega.set(e);
    servico.etapaAberta.set(e.fluxos[0].etapas[0]);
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

  it('Reexecutar abre a gaveta; confirmar sem marcar chama uma vez com reconstruir=false e fecha', async () => {
    const fx = await montar();
    q('reexecutar')!.click();
    await atualizar(fx);
    q('reexecutar-confirmar')!.click();
    await atualizar(fx);
    expect(orq.reexecutar).toHaveBeenCalledExactlyOnceWith('e1', 'f1', 'hml', false);
    expect(q('reexecutar-confirmar')).toBeNull();
  });

  it('com a caixa marcada envia reconstruir=true', async () => {
    const fx = await montar();
    q('reexecutar')!.click();
    await atualizar(fx);
    q('reexecutar-reconstruir')!.click();
    await atualizar(fx);
    q('reexecutar-confirmar')!.click();
    await atualizar(fx);
    expect(orq.reexecutar).toHaveBeenCalledExactlyOnceWith('e1', 'f1', 'hml', true);
  });

  it('API recusou (403): gaveta segue aberta com a mensagem da API', async () => {
    orq.reexecutar.mockImplementation(async () => { erro.set('Reconstruir exige Aprovador técnico.'); return false; });
    const fx = await montar();
    q('reexecutar')!.click();
    await atualizar(fx);
    q('reexecutar-confirmar')!.click();
    await atualizar(fx);
    expect(q('reexecutar-confirmar')).not.toBeNull();
    expect(q('reexecutar-erro')!.textContent).toContain('Reconstruir exige Aprovador técnico.');
  });

  it('cancelar fecha sem chamar a API e limpa o erro', async () => {
    const fx = await montar();
    q('reexecutar')!.click();
    await atualizar(fx);
    q('reexecutar-cancelar')!.click();
    await atualizar(fx);
    expect(q('reexecutar-confirmar')).toBeNull();
    expect(orq.reexecutar).not.toHaveBeenCalled();
    expect(orq.limparErro).toHaveBeenCalled();
  });

  it('flag E4c desligada: painel como na E3, sem Reexecutar nem Deploys nem gaveta', async () => {
    ligada.set(false);
    const fx = await montar();
    expect(q('reexecutar')).toBeNull();
    expect(q('deploys')).toBeNull();
    expect(fx.nativeElement.querySelector('est-reexecutar-gaveta')).toBeNull();
  });
});
