import { HttpErrorResponse } from '@angular/common/http';
import { signal, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { TempoRealService } from '../../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../../core/tempo-real/tempo-real.tipos';
import { DesligarDialogoComponent } from '../../../shared/ui/desligar/desligar-dialogo.component';
import { LiberarGavetaComponent } from '../components/liberar-gaveta.component';
import { AnalisesService } from '../analises.service';
import { EntregasApiService } from '../entregas-api.service';
import type { Entrega, EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { LiberacaoApiService } from '../liberacao-api.service';
import { NotasApiService } from '../notas-api.service';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string): EntregaEtapa => ({ etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-18T10:00:00Z' });
const PRD_OK = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')];
const PERM = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: false, podeReexecutar: false, podeLiberar: true, podeReexecutarLiberacao: true, podeDesligar: true, podeReaplicar: true };
const aguardando = { estado: 'aguardando', semFlag: false, decididaPor: null, autoaprovacao: false };
const fluxo = (over: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', estado: 'em-andamento', permissoes: PERM, etapas: PRD_OK,
  fatias: [
    { codigo: 'E7c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: aguardando },
    { codigo: 'E7d', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: aguardando },
  ],
  ...over,
});
const entrega = (over: Partial<Entrega> = {}, f: EntregaFluxo = fluxo()): Entrega => ({
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-18T10:00:00Z', estado: 'publicada-aguardando-liberacao', vezDe: 'aprovador-de-negocio', fluxos: [f], ...over,
});

describe('[E7c] EntregaPage · Liberação', () => {
  let eventos: Subject<EventoTempoReal>;
  let api: { obter: ReturnType<typeof vi.fn>; liberar: ReturnType<typeof vi.fn>; reexecutarLiberacao: ReturnType<typeof vi.fn> };
  let flagApi: { desligarFlag: ReturnType<typeof vi.fn>; reaplicarFlag: ReturnType<typeof vi.fn> };
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const qa = (id: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`));
  const ciclo = async (fx: { detectChanges: () => void; whenStable: () => Promise<unknown> }) => { fx.detectChanges(); await vi.advanceTimersByTimeAsync(0); await fx.whenStable(); fx.detectChanges(); };
  /** A gaveta fecha com animação (o DOM some depois): a verdade é o input `aberta`. */
  const aberta = (fx: Awaited<ReturnType<typeof montar>>, tipo: Type<{ aberta: () => boolean }>) => fx.debugElement.query(By.directive(tipo)).componentInstance.aberta() as boolean;
  const dialogoAberto = (fx: Awaited<ReturnType<typeof montar>>) => fx.debugElement.query(By.directive(DesligarDialogoComponent)).componentInstance.aberto() as boolean;

  const montar = async (inicial: Entrega, flags: string[] = ['E7c']) => {
    api = { obter: vi.fn(async () => inicial), liberar: vi.fn(async () => ({})), reexecutarLiberacao: vi.fn(async () => ({})) };
    flagApi = { desligarFlag: vi.fn(async () => undefined), reaplicarFlag: vi.fn(async () => undefined) };
    eventos = new Subject<EventoTempoReal>();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasApiService, useValue: api },
        { provide: LiberacaoApiService, useValue: flagApi },
        { provide: NotasApiService, useValue: { obter: vi.fn(async () => ({ estado: 'indisponivel', notas: [], mudancasTecnicas: null, permissoes: { podeEditar: false, podeGerar: false } })) } },
        { provide: TempoRealService, useValue: { eventos, estado: signal('ao-vivo'), ativo: signal(true), iniciar: vi.fn(), parar: vi.fn() } },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn(), ordemDosAchados: () => null } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (f: string) => flags.includes(f) } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
    const fx = TestBed.createComponent(EntregaPage);
    await ciclo(fx);
    await ciclo(fx);
    // A Liberação é um módulo da tela: fora do "aguardando Liberação" ela abre pelo cartão.
    q('liberacao-do-mapa')?.click();
    await ciclo(fx);
    return fx;
  };
  const digitar = async (fx: Awaited<ReturnType<typeof montar>>, id: string, valor: string) => {
    const campo = q<HTMLTextAreaElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await ciclo(fx);
  };
  const marcar = async (fx: Awaited<ReturnType<typeof montar>>, codigo: string) => {
    document.querySelector<HTMLInputElement>(`input[type="checkbox"][aria-label="Liberar ${codigo}"]`)!.click();
    await ciclo(fx);
  };

  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }));
  afterEach(() => vi.useRealTimers());

  it('com a flag E7c desligada: sem seção Liberação (tela da E5), mesmo com Fatias com liberacao', async () => {
    await montar(entrega(), []);
    expect(q('liberacao-secao')).toBeNull();
    expect(q('cabecalho')).not.toBeNull();
  });

  it('flag ligada e Entrega publicada-aguardando-liberacao: cabeçalho legível, vez do Aprovador de negócio e seção abaixo das faixas', async () => {
    await montar(entrega());
    expect(q('estado-da-entrega')!.textContent).toContain('Aguardando Liberação');
    expect(q('vez-de')!.textContent).toContain('Aprovador de negócio');
    expect(q('liberacao-secao')).not.toBeNull();
    expect(qa('fatia-liberacao').length).toBe(2);
  });

  it('Entrega concluida: cabeçalho "Concluída" e seção visível', async () => {
    await montar(entrega({ estado: 'concluida', vezDe: null }));
    expect(q('estado-da-entrega')!.textContent).toContain('Concluída');
    expect(q('liberacao-secao')).not.toBeNull();
  });

  it('Entrega em andamento sem nenhuma liberacao na leitura: sem seção', async () => {
    await montar(entrega({ estado: 'em-andamento', vezDe: null }, fluxo({ fatias: [{ codigo: 'E7c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false }] })));
    expect(q('liberacao-secao')).toBeNull();
  });

  it('Liberar selecionadas: a gaveta lista as marcadas, confirmar chama a API e só fecha ao sucesso', async () => {
    const fx = await montar(entrega());
    await marcar(fx, 'E7d');
    q('liberar-selecionadas')!.click();
    await ciclo(fx);
    expect(q('liberar')).not.toBeNull();
    expect(qa('liberar-item').map((i) => i.textContent)).toEqual([expect.stringContaining('E7d')]);

    api.liberar.mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { errors: [{ code: 'flag.dependencia-nao-liberada', message: 'A dependência ainda não foi liberada.' }] } }));
    q('liberar-confirmar')!.click();
    await ciclo(fx);
    expect(q('liberar-erro')!.textContent).toContain('A dependência ainda não foi liberada.');
    expect(aberta(fx, LiberarGavetaComponent)).toBe(true);

    q('liberar-confirmar')!.click();
    await ciclo(fx);
    expect(api.liberar).toHaveBeenLastCalledWith('e1', ['E7d'], null);
    expect(aberta(fx, LiberarGavetaComponent)).toBe(false);
  });

  it('autoaprovação do MOR: a gaveta pede o motivo e o envia', async () => {
    const fx = await montar(entrega({}, fluxo({ permissoes: { ...PERM, seraAutoaprovacao: true } })));
    await marcar(fx, 'E7c');
    q('liberar-selecionadas')!.click();
    await ciclo(fx);
    await digitar(fx, 'liberar-motivo', 'urgência da folha');
    q('liberar-confirmar')!.click();
    await ciclo(fx);
    expect(api.liberar).toHaveBeenCalledWith('e1', ['E7c'], 'urgência da folha');
  });

  it('sem nenhuma marcada: "Concluir sem liberar nada" envia lista vazia', async () => {
    const fx = await montar(entrega());
    q('liberar-selecionadas')!.click();
    await ciclo(fx);
    expect(q('liberar-vazia')).not.toBeNull();
    q('liberar-confirmar')!.click();
    await ciclo(fx);
    expect(api.liberar).toHaveBeenCalledWith('e1', [], null);
  });

  it('Desligar: diálogo com motivo, chama a API da Aplicação e fecha ao sucesso; Cancelar fecha sem enviar', async () => {
    const liberada = { estado: 'liberada', semFlag: false, decididaPor: 'Rita', autoaprovacao: false };
    const fx = await montar(entrega({ estado: 'concluida' }, fluxo({ fatias: [{ codigo: 'E7c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: liberada }] })));
    q('desligar-fatia')!.click();
    await ciclo(fx);
    expect(q('desligar-dialogo')).not.toBeNull();
    q('desligar-cancelar')!.click();
    await ciclo(fx);
    expect(dialogoAberto(fx)).toBe(false);
    expect(flagApi.desligarFlag).not.toHaveBeenCalled();

    q('desligar-fatia')!.click();
    await ciclo(fx);
    await digitar(fx, 'desligar-motivo', 'regressão em produção');
    q('desligar-confirmar')!.click();
    await ciclo(fx);
    expect(flagApi.desligarFlag).toHaveBeenCalledWith('a1', 'E7c', 'regressão em produção');
    expect(dialogoAberto(fx)).toBe(false);
  });

  it('Reexecutar e Reaplicar chamam a API certa (Reaplicar com a Aplicação da Entrega)', async () => {
    const falha = { estado: 'falha-ao-liberar', semFlag: false, decididaPor: 'Rita', autoaprovacao: false };
    const liberada = { estado: 'liberada', semFlag: false, decididaPor: 'Rita', autoaprovacao: false };
    const f = fluxo({
      fatias: [
        { codigo: 'E7c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: falha },
        { codigo: 'E7d', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: liberada },
      ],
      flagsDeProducao: [{ fatia: 'E7d', ligado: true, estado: 'aplicado', divergente: true }],
    });
    const fx = await montar(entrega({ estado: 'concluida' }, f));
    q('reexecutar-fatia')!.click();
    await ciclo(fx);
    q('confirmar-acao-ok')!.click();
    await ciclo(fx);
    expect(api.reexecutarLiberacao).toHaveBeenCalledWith('e1', 'E7c');

    q('reaplicar-fatia')!.click();
    await ciclo(fx);
    q('confirmar-acao-ok')!.click();
    await ciclo(fx);
    expect(flagApi.reaplicarFlag).toHaveBeenCalledWith('a1', 'E7d');
  });

  it('[E7c] Reaplicar rejeitado pela API mostra a mensagem da API na seção (sem gaveta)', async () => {
    const liberada = { estado: 'liberada', semFlag: false, decididaPor: 'Rita', autoaprovacao: false };
    const f = fluxo({ fatias: [{ codigo: 'E7d', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: liberada }], flagsDeProducao: [{ fatia: 'E7d', ligado: true, estado: 'aplicado', divergente: true }] });
    const fx = await montar(entrega({ estado: 'concluida' }, f));
    flagApi.reaplicarFlag.mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { errors: [{ code: 'flag.em-aplicacao', message: 'O flag já está em aplicação.' }] } }));
    q('reaplicar-fatia')!.click();
    await ciclo(fx);
    q('confirmar-acao-ok')!.click();
    await ciclo(fx);
    expect(q('liberacao-secao')!.querySelector('[role="alert"]')!.textContent).toContain('O flag já está em aplicação.');
  });

  it('entrega.atualizada: o fim da Liberação chega sem fechar a gaveta aberta nem perder o motivo digitado', async () => {
    const fx = await montar(entrega({}, fluxo({ permissoes: { ...PERM, seraAutoaprovacao: true } })));
    await marcar(fx, 'E7c');
    q('liberar-selecionadas')!.click();
    await ciclo(fx);
    await digitar(fx, 'liberar-motivo', 'urgência');

    const liberando = { estado: 'liberando', semFlag: false, decididaPor: 'Rita', autoaprovacao: false };
    api.obter.mockResolvedValue(entrega({}, fluxo({ permissoes: { ...PERM, seraAutoaprovacao: true }, fatias: [{ codigo: 'E7c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: liberando }, { codigo: 'E7d', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: aguardando }] })));
    eventos.next({ tipo: 'entrega.atualizada', aplicacaoId: 'a1', entregaId: 'e1', fluxoId: 'f1', etapa: 'prd', estado: 'concluido' });
    await vi.advanceTimersByTimeAsync(1500);
    await ciclo(fx);

    expect(qa('estado-liberacao').map((x) => x.textContent!.trim())).toContain('Liberando');
    expect(aberta(fx, LiberarGavetaComponent)).toBe(true);
    expect(q<HTMLTextAreaElement>('liberar-motivo')!.value).toBe('urgência');
  });

  describe('[E7c] seleção desatualizada após recarga', () => {
    it('Fatia marcada que deixou de ser marcável não entra na gaveta nem no envio', async () => {
      const fx = await montar(entrega());
      await marcar(fx, 'E7c');
      await marcar(fx, 'E7d');
      const liberada = { estado: 'liberada', semFlag: false, decididaPor: 'Rita', autoaprovacao: false };
      api.obter.mockResolvedValue(entrega({}, fluxo({ fatias: [{ codigo: 'E7c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: liberada }, { codigo: 'E7d', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: aguardando }] })));
      eventos.next({ tipo: 'entrega.atualizada', aplicacaoId: 'a1', entregaId: 'e1', fluxoId: 'f1', etapa: 'prd', estado: 'concluido' });
      await vi.advanceTimersByTimeAsync(1500);
      await ciclo(fx);

      q('liberar-selecionadas')!.click();
      await ciclo(fx);
      expect(qa('liberar-item').map((i) => i.textContent)).toEqual([expect.stringContaining('E7d')]);
      q('liberar-confirmar')!.click();
      await ciclo(fx);
      expect(api.liberar).toHaveBeenCalledWith('e1', ['E7d'], null);
    });
  });

  it('escapa decididaPor, nome de Fatia e de Projeto (texto puro, sem criar elementos)', async () => {
    const liberada = { estado: 'liberada', semFlag: false, decididaPor: '<img src=x onerror=alert(1)>', autoaprovacao: false };
    await montar(entrega({ estado: 'concluida' }, fluxo({ projeto: { id: 'p1', nome: '<b>api</b>' }, fatias: [{ codigo: '<i>E7</i>', comFlag: true, flagLigadoNoQaAteOProximoDeploy: false, liberacao: liberada }] })));
    const secao = q('liberacao-secao')!;
    expect(secao.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(secao.textContent).toContain('<i>E7</i>');
    expect(secao.querySelector('img, i, b')).toBeNull();
  });
});
