import { CarregandoService } from '../../../core/carregando/carregando.service';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import type { AchadoParaPedido } from '../../excecoes/excecoes.tipos';
import { AnalisesService } from '../analises.service';
import { EntregasService } from '../entregas.service';
import type { Entrega, EntregaEtapa } from '../entregas.tipos';
import { ExcecoesDaEntregaService } from '../excecoes-da-entrega.service';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string): EntregaEtapa => ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-28T10:00:00Z' });
const entrega: Entrega = {
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-11-28T10:00:00Z', estado: 'bloqueada-ou-falha', vezDe: null,
  fluxos: [{ id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'bloqueada'), etapa('prd', 'nao-iniciado')] }],
};

describe('[E2b] EntregaPage (Exceções)', () => {
  const aberta = signal<EntregaEtapa | null>(null);
  const entregas = {
    entrega: signal(entrega), carregando: signal(false), erro: signal(null), etapaAberta: aberta, estadoTempoReal: signal('ao-vivo'),
    acompanhar: vi.fn(async () => undefined), parar: vi.fn(), tentarDeNovo: vi.fn(),
    acompanharEspera: vi.fn(async () => undefined),
    abrirEtapa: vi.fn((_f: string, nome: string) => aberta.set(entrega.fluxos[0].etapas.find((e) => e.etapa === nome) ?? null)),
    fecharEtapa: vi.fn(() => aberta.set(null)),
  };
  const analises = {
    habilitado: signal(true), gate: signal(null), liberados: signal([]), doArtefato: signal([]), doDeploy: signal([]), carregando: signal(false), erro: signal(false), vazio: signal(false),
    analiseAberta: signal(null), severidade: signal(undefined), achados: signal(null), achadosCarregando: signal(false), achadosErro: signal(false), ordemDosAchados: signal(null), ordenarAchados: vi.fn(),
    abrir: vi.fn(async () => undefined), fechar: vi.fn(), tentarDeNovo: vi.fn(), abrirAchados: vi.fn(), fecharAchados: vi.fn(),
    filtrarPorSeveridade: vi.fn(), irParaPagina: vi.fn(), tentarAchadosDeNovo: vi.fn(),
  };
  const pedido = signal<AchadoParaPedido | null>(null);
  const excecoes = {
    habilitado: signal(true), podePedir: signal(true), podeLote: signal(true),
    carregarPermissoes: vi.fn(async () => undefined),
    achadoDoPedido: pedido, pedindo: signal(false), erroDoPedido: signal<string | null>(null),
    abrirPedido: vi.fn(), fecharPedido: vi.fn(() => pedido.set(null)), enviarPedido: vi.fn(async () => true),
    loteAberto: signal(false), loteEtapa: signal('qa'), loteTipos: signal([]), loteCarregando: signal(false), loteErroDosTipos: signal(false), loteEnviando: signal(false), loteErro: signal<string | null>(null),
    abrirLote: vi.fn(async () => undefined), fecharLote: vi.fn(), confirmarLote: vi.fn(async () => true),
  };

  const montar = async () => {
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    await fx.whenStable();
    fx.detectChanges();
    return fx;
  };

  beforeEach(() => {
    aberta.set(null); pedido.set(null);
    excecoes.habilitado.set(true); excecoes.podeLote.set(true); excecoes.loteAberto.set(false);
    for (const f of Object.values(excecoes)) if (typeof f === 'function' && 'mockClear' in f) f.mockClear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasService, useValue: entregas },
        { provide: AnalisesService, useValue: analises },
        { provide: ExcecoesDaEntregaService, useValue: excecoes },
        { provide: FeatureFlagsService, useValue: { isEnabled: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
  });

  it('carrega as permissões da Aplicação da Entrega', async () => {
    await montar();
    expect(excecoes.carregarPermissoes).toHaveBeenCalledWith('a1');
  });

  it('Etapa bloqueada: "Aceitar todos os bloqueantes" abre o lote da Etapa', async () => {
    const fx = await montar();
    entregas.abrirEtapa('f1', 'hml');
    fx.detectChanges();
    (fx.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="aceitar-todos"]')!.click();
    expect(excecoes.abrirLote).toHaveBeenCalledWith('e1', 'f1', 'hml');
  });

  it('flag E2b desligada ou sem permissão: sem o botão', async () => {
    excecoes.podeLote.set(false);
    const fx = await montar();
    entregas.abrirEtapa('f1', 'hml');
    fx.detectChanges();
    expect((fx.nativeElement as HTMLElement).querySelector('[data-testid="aceitar-todos"]')).toBeNull();
    excecoes.podeLote.set(true);
    excecoes.habilitado.set(false);
    fx.detectChanges();
    expect((fx.nativeElement as HTMLElement).querySelector('[data-testid="aceitar-todos"]')).toBeNull();
  });

  it('o pedido a partir do Achado abre a gaveta já preenchida e com o envio desabilitado até o motivo', async () => {
    const fx = await montar();
    pedido.set({ aplicacaoId: 'a1', aplicacaoNome: 'Valuto', chaveDoTipo: 'zap:A', titulo: 'SQL injection do Achado', fonte: 'zap', regraId: 'CWE-89', severidade: 'critica', entregaId: 'e1', fluxoId: 'f1' });
    fx.detectChanges();
    await fx.whenStable();
    fx.detectChanges();
    const gaveta = document.querySelector<HTMLElement>('[data-testid="pedido"]')!;
    expect(gaveta.textContent).toContain('SQL injection do Achado');
    expect(gaveta.querySelector<HTMLButtonElement>('[data-testid="enviar"]')!.disabled).toBe(true);
  });

  it('com o lote aberto, o diálogo aparece', async () => {
    const fx = await montar();
    excecoes.loteAberto.set(true);
    fx.detectChanges();
    await fx.whenStable();
    fx.detectChanges();
    expect(document.querySelector('[data-testid="lote-confirmar"]')).not.toBeNull();
  });

  it('enquanto a API disser que espera o GitLab, avisa e consulta de 3 em 3 s; depois para', async () => {
    vi.useFakeTimers();
    entregas.entrega.set({ ...entrega, fluxos: [{ ...entrega.fluxos[0], aguardandoGitLab: true }] });
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    expect(fx.nativeElement.querySelector('[data-testid="aguardando-gitlab"]')).not.toBeNull();
    expect(TestBed.inject(CarregandoService).ocupado()).toBe(false);
    await vi.advanceTimersByTimeAsync(3000);
    expect(entregas.acompanharEspera).toHaveBeenCalledTimes(1);

    entregas.entrega.set(entrega);
    fx.detectChanges();
    await vi.advanceTimersByTimeAsync(9000);
    expect(entregas.acompanharEspera).toHaveBeenCalledTimes(1);
    expect(fx.nativeElement.querySelector('[data-testid="aguardando-gitlab"]')).toBeNull();
    expect(TestBed.inject(CarregandoService).ocupado()).toBe(false);
    vi.useRealTimers();
  });
});
