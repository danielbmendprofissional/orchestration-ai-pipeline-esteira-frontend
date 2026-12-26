import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { TempoRealService } from '../../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../../core/tempo-real/tempo-real.tipos';
import { AnalisesService } from '../analises.service';
import { BackupsApiService } from '../backups-api.service';
import type { BackupDaEntrega } from '../backups.tipos';
import { DEBOUNCE_ENTREGA_MS, EntregasService } from '../entregas.service';
import type { Entrega } from '../entregas.tipos';
import { EntregaPage } from './entrega.page';

const entrega = (id = 'e1'): Entrega => ({
  id, aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-13T10:00:00Z', estado: 'aguardando-aprovacao', vezDe: null, fluxos: [],
});
const BACKUPS: BackupDaEntrega[] = [
  { nome: 'valuto-20261220.dump', projeto: 'valuto-api', versao: '1.4.0', feitoEm: '2026-12-20T15:30:00Z' },
  { nome: 'valuto-20261210.dump', projeto: 'valuto-worker', versao: null, feitoEm: '2026-12-10T15:30:00Z' },
];

describe('[X4] EntregaPage (backups antes de publicar)', () => {
  let ligada: boolean;
  let listar: ReturnType<typeof vi.fn<(id: string) => Promise<BackupDaEntrega[]>>>;
  let eventos: Subject<EventoTempoReal>;
  const servico = {
    entrega: signal<Entrega | null>(null), carregando: signal(false), erro: signal(null), etapaAberta: signal(null), estadoTempoReal: signal('ao-vivo'),
    acompanhar: vi.fn(async () => undefined), parar: vi.fn(), tentarDeNovo: vi.fn(async () => undefined), abrirEtapa: vi.fn(), fecharEtapa: vi.fn(),
  };
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const todos = (id: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  const montar = async () => {
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    await fx.whenStable();
    fx.detectChanges();
    return fx;
  };

  beforeEach(() => {
    ligada = true;
    listar = vi.fn(async () => BACKUPS);
    eventos = new Subject();
    servico.entrega.set(entrega());
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasService, useValue: servico },
        { provide: BackupsApiService, useValue: { listar: (id: string) => listar(id) } },
        { provide: TempoRealService, useValue: { eventos } },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn() } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'X4' && ligada } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('mostra nome, Projeto, versão (ou "sem versão") e data, na ordem da API, e diz que o restore é manual pelo MOR (critério 9)', async () => {
    await montar();
    expect(listar).toHaveBeenCalledWith('e1');
    const bloco = q('backups')!;
    expect(bloco.textContent).toContain('Backups antes de publicar');
    expect(bloco.textContent).toMatch(/restore é manual.*MOR/i);
    const itens = todos('backup');
    expect(itens).toHaveLength(2);
    expect(itens[0].textContent).toContain('valuto-20261220.dump');
    expect(itens[0].textContent).toContain('valuto-api');
    expect(itens[0].textContent).toContain('1.4.0');
    expect(itens[0].textContent).toContain('20/12/2026');
    expect(itens[0].querySelector('time')!.getAttribute('datetime')).toBe('2026-12-20T15:30:00Z');
    expect(itens[1].textContent).toContain('sem versão');
    expect(bloco.querySelectorAll('button, a')).toHaveLength(0);
  });

  it('carregando enquanto a leitura não responde', async () => {
    listar.mockImplementation(() => new Promise(() => undefined));
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    TestBed.tick();
    fx.detectChanges();
    expect(q('backups-carregando')!.getAttribute('role')).toBe('status');
    expect(q('backups-vazio')).toBeNull();
  });

  it('sem backup: estado vazio (critério 10)', async () => {
    listar.mockResolvedValue([]);
    await montar();
    expect(q('backups-vazio')).not.toBeNull();
    expect(todos('backup')).toHaveLength(0);
    expect(q('backups-erro')).toBeNull();
  });

  it('falha na leitura: erro com "tentar de novo", que refaz a leitura (critério 10)', async () => {
    listar.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
    const fx = await montar();
    expect(q('backups-erro')!.getAttribute('role')).toBe('alert');
    expect(q('backups-vazio')).toBeNull();
    q('backups-tentar-de-novo')!.click();
    await fx.whenStable();
    fx.detectChanges();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(q('backups-erro')).toBeNull();
    expect(todos('backup')).toHaveLength(2);
  });

  it('flag X4 desligada: o bloco não aparece e a API não é chamada, nem pelo tempo real (critério 11)', async () => {
    ligada = false;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    eventos.next({ tipo: 'entrega.atualizada', entregaId: 'e1' } as EventoTempoReal);
    await vi.advanceTimersByTimeAsync(DEBOUNCE_ENTREGA_MS);
    fx.detectChanges();
    expect(q('backups')).toBeNull();
    expect(listar).not.toHaveBeenCalled();
  });

  it('entrega.atualizada da Entrega em tela e recarga releem uma vez por rajada; a de outra Entrega não', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    expect(listar).toHaveBeenCalledTimes(1);
    const evento = (entregaId: string) => ({ tipo: 'entrega.atualizada', entregaId }) as EventoTempoReal;
    eventos.next(evento('outra'));
    await vi.advanceTimersByTimeAsync(DEBOUNCE_ENTREGA_MS);
    expect(listar).toHaveBeenCalledTimes(1);
    listar.mockResolvedValue([]);
    eventos.next(evento('e1'));
    eventos.next(evento('e1'));
    await vi.advanceTimersByTimeAsync(DEBOUNCE_ENTREGA_MS);
    fx.detectChanges();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(q('backups-vazio')).not.toBeNull();
    eventos.next({ tipo: 'recarga' } as EventoTempoReal);
    await vi.advanceTimersByTimeAsync(DEBOUNCE_ENTREGA_MS);
    expect(listar).toHaveBeenCalledTimes(3);
  });

  it('a mesma Entrega relida não refaz a leitura; outra Entrega lê de novo e sair da tela para de ouvir', async () => {
    const fx = await montar();
    servico.entrega.set(entrega());
    await fx.whenStable();
    expect(listar).toHaveBeenCalledTimes(1);
    servico.entrega.set(entrega('e2'));
    await fx.whenStable();
    expect(listar).toHaveBeenLastCalledWith('e2');
    fx.destroy();
    expect(eventos.observed).toBe(false);
  });
});
