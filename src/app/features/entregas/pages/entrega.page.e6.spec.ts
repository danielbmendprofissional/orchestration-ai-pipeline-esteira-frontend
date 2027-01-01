import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AnalisesService } from '../analises.service';
import { EntregasService } from '../entregas.service';
import type { Entrega, EntregaEtapa, EntregaFluxo, PermissoesDoFluxo } from '../entregas.tipos';
import { ReversaoDaEntregaService } from '../reversao-da-entrega.service';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z',
});
const PERM: PermissoesDoFluxo = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };
const ANTES = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'aguardando-aprovacao'), etapa('prd', 'nao-iniciado')];
const EM_PRODUCAO = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido')];
const fluxo = (id: string, projeto: string, etapas: EntregaEtapa[], permissoes: Partial<PermissoesDoFluxo>, over: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id, projeto: { id: 'p-' + id, nome: projeto }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [{ codigo: 'E6', comFlag: true }], etapas,
  estado: 'em-andamento', permissoes: { ...PERM, ...permissoes }, ...over,
});
const entrega = (estado: string, fluxos: EntregaFluxo[]): Entrega => ({
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-11T10:00:00Z', estado, vezDe: null, fluxos,
});
const ALVO = { sha: '9d1e4c7a22b1', versao: '1.3.2' };
const CANCELAMENTO = { destino: 'absorver', motivo: 'mudou a prioridade', por: 'Ana', em: '2026-12-18T10:00:00Z' };

describe('[E6] EntregaPage (Cancelar, Rollback e Voltar a Entrega)', () => {
  const flags = new Set<string>();
  const reversao = {
    habilitado: () => flags.has('E6'),
    enviando: signal(false),
    erro: signal<string | null>(null),
    codigoDoErro: signal<string | null>(null),
    ehMor: signal(false),
    limparErro: vi.fn(),
    cancelarFluxo: vi.fn(async () => true),
    cancelarEntrega: vi.fn(async () => true),
    reverter: vi.fn(async () => true),
    voltarEntrega: vi.fn(async () => true),
    reexecutarRollback: vi.fn(async () => true),
  };
  /** Como o serviço real: abrir a Etapa guarda a Etapa daquele Fluxo. As ações do Fluxo moram no painel dela. */
  const servicoCom = (e: Entrega) => {
    const etapaAberta = signal<EntregaEtapa | null>(null);
    return {
      entrega: signal(e), carregando: signal(false), erro: signal(null), etapaAberta, estadoTempoReal: signal('ao-vivo'),
      acompanhar: vi.fn(async () => undefined), parar: vi.fn(), tentarDeNovo: vi.fn(), fecharEtapa: vi.fn(() => etapaAberta.set(null)),
      abrirEtapa: vi.fn((fluxoId: string, nome: string) => etapaAberta.set(e.fluxos.find((f) => f.id === fluxoId)?.etapas.find((x) => x.etapa === nome) ?? null)),
    };
  };
  const montar = async (e: Entrega) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasService, useValue: servicoCom(e) },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn(), ordemDosAchados: () => null } },
        { provide: ReversaoDaEntregaService, useValue: reversao },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flags.has(c) } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    await fx.whenStable();
    fx.detectChanges();
    return fx;
  };
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const depois = async (fx: { detectChanges(): void; whenStable(): Promise<unknown> }) => { fx.detectChanges(); await fx.whenStable(); fx.detectChanges(); };
  const escrever = async (fx: Parameters<typeof depois>[0], id: string, valor: string) => {
    const c = q<HTMLTextAreaElement>(id)!;
    c.value = valor;
    c.dispatchEvent(new Event('input'));
    await depois(fx);
  };
  beforeEach(() => {
    flags.clear();
    flags.add('E6');
    reversao.erro.set(null);
    reversao.codigoDoErro.set(null);
    reversao.ehMor.set(false);
    for (const f of [reversao.limparErro, reversao.cancelarFluxo, reversao.cancelarEntrega, reversao.reverter, reversao.voltarEntrega, reversao.reexecutarRollback]) f.mockClear();
  });

  it('Features:E6 desligada esconde botões, estados e gavetas', async () => {
    flags.delete('E6');
    const fx = await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeCancelar: true, podeReverter: true, podeVoltarEntrega: true })]));
    for (const id of ['cancelar-entrega', 'voltar-entrega', 'cancelar-fluxo', 'rollback-fluxo', 'cancelar-gaveta', 'rollback-gaveta']) expect(q(id)).toBeNull();
    expect(fx.nativeElement.textContent).not.toContain('Cancelar');
  });

  it('Cancelar a Entrega e Voltar a Entrega vão para o cabeçalho, habilitados por permissoes', async () => {
    await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeCancelar: true, podeCancelarEntrega: true, podeVoltarEntrega: true })]));
    const cab = q('cabecalho')!;
    expect(cab.contains(q('cancelar-entrega'))).toBe(true);
    expect(cab.contains(q('voltar-entrega'))).toBe(true);
    expect(q<HTMLButtonElement>('cancelar-entrega')!.disabled).toBe(false);
    expect(q<HTMLButtonElement>('voltar-entrega')!.disabled).toBe(false);
  });

  it('sem permissão os botões do cabeçalho ficam desativados com o motivo no title', async () => {
    await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeCancelar: false, podeCancelarEntrega: false, podeVoltarEntrega: false, motivoDeNaoPoder: { cancelarEntrega: 'acesso.papel-insuficiente', voltarEntrega: 'rollback.ja-em-rollback' } })]));
    expect(q<HTMLButtonElement>('cancelar-entrega')!.disabled).toBe(true);
    expect(q('cancelar-entrega')!.getAttribute('title')).toMatch(/Publicador/);
    expect(q<HTMLButtonElement>('voltar-entrega')!.disabled).toBe(true);
    expect(q('voltar-entrega')!.getAttribute('title')).toMatch(/rollback/i);
  });

  it('estado em-rollback no cabeçalho, em texto e ícone', async () => {
    await montar(entrega('em-rollback', [fluxo('f1', 'valuto-api', EM_PRODUCAO, {}, { estado: 'em-rollback', rollback: { estado: 'executando', shaAlvo: 'def5678', motivo: 'quebrou', por: 'Bia', contractIgnorado: false } })]));
    const pill = q('estado-da-entrega')!;
    expect(pill.textContent).toContain('Em rollback');
    expect(pill.querySelector('ng-icon')).not.toBeNull();
  });

  it('Entrega com todos os Fluxos cancelados vira "Cancelada", sem botões de ação', async () => {
    await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', ANTES, {}, { cancelamento: CANCELAMENTO })]));
    expect(q('estado-da-entrega')!.textContent).toContain('Cancelada');
    expect(q('cancelar-entrega')).toBeNull();
    expect(q('voltar-entrega')).toBeNull();
  });

  it('Cancelar o Fluxo: a gaveta traz o destino e o escopo (outro Fluxo vivo) e envia ao serviço', async () => {
    const fx = await montar(entrega('aguardando-aprovacao', [
      fluxo('f1', 'valuto-api', ANTES, { podeCancelar: true }),
      fluxo('f2', 'valuto-frontend', ANTES, { podeCancelar: true }, { permissoes: { ...PERM, podeCancelar: true, podeDesvincular: true } }),
    ]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="cancelar-fluxo"]')!.click();
    await depois(fx);
    expect(q('cancelar-gaveta')).not.toBeNull();
    expect(q('cancelar-escopo-desvincular')).not.toBeNull();
    q('cancelar-destino-absorver')!.click();
    q('cancelar-escopo-entrega')!.click();
    await escrever(fx, 'cancelar-motivo', 'mudou a prioridade do negócio');
    q('cancelar-confirmar')!.click();
    await depois(fx);
    expect(reversao.cancelarFluxo).toHaveBeenCalledExactlyOnceWith('e1', 'f1', { destino: 'absorver', motivo: 'mudou a prioridade do negócio', escopo: 'entrega-inteira' });
    expect(q('cancelar-gaveta')).toBeNull();
  });

  it('Desvincular some quando a leitura diz que o Fluxo que fica depende do cancelado (podeDesvincular=false)', async () => {
    const fx = await montar(entrega('aguardando-aprovacao', [
      fluxo('f1', 'valuto-api', ANTES, { podeCancelar: true, podeDesvincular: false }),
      fluxo('f2', 'valuto-frontend', ANTES, {}),
    ]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="cancelar-fluxo"]')!.click();
    await depois(fx);
    expect(q('cancelar-escopo-desvincular')).toBeNull();
  });

  it('Cancelar a Entrega inteira chama cancelarEntrega', async () => {
    const fx = await montar(entrega('aguardando-aprovacao', [fluxo('f1', 'valuto-api', ANTES, { podeCancelar: true, podeCancelarEntrega: true })]));
    q('cancelar-entrega')!.click();
    await depois(fx);
    q('cancelar-destino-reverter')!.click();
    await escrever(fx, 'cancelar-motivo', 'mudou a prioridade do negócio');
    q('cancelar-confirmar')!.click();
    await depois(fx);
    expect(reversao.cancelarEntrega).toHaveBeenCalledExactlyOnceWith('e1', { destino: 'reverter', motivo: 'mudou a prioridade do negócio' });
  });

  it('erro de domínio fica dentro da gaveta e ela segue aberta (nada muda na Entrega)', async () => {
    reversao.cancelarFluxo.mockResolvedValueOnce(false);
    const fx = await montar(entrega('aguardando-aprovacao', [fluxo('f1', 'valuto-api', ANTES, { podeCancelar: true, podeCancelarEntrega: true })]));
    q('cancelar-entrega')!.click();
    await depois(fx);
    reversao.erro.set('A prd está em execução: espere terminar ou falhar.');
    await depois(fx);
    expect(q('cancelar-erro')!.textContent).toContain('A prd está em execução');
    expect(q('cancelar-gaveta')).not.toBeNull();
  });

  it('Rollback do Fluxo: duas confirmações e o pedido vai ao serviço com o motivo', async () => {
    const fx = await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeReverter: true }, { alvoDoRollback: ALVO })]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="rollback-fluxo"]')!.click();
    await depois(fx);
    await escrever(fx, 'rollback-motivo', 'produção quebrou depois da versão');
    q('rollback-continuar')!.click();
    await depois(fx);
    expect(reversao.reverter).not.toHaveBeenCalled();
    q('rollback-confirmar')!.click();
    await depois(fx);
    expect(reversao.reverter).toHaveBeenCalledExactlyOnceWith('e1', 'f1', { motivo: 'produção quebrou depois da versão', ignorarContract: false, motivoContract: null });
    expect(q('rollback-gaveta')).toBeNull();
  });

  it('Voltar a Entrega chama voltarEntrega; Fatia com contract bloqueia e o MOR pode seguir mesmo assim', async () => {
    reversao.ehMor.set(true);
    const fx = await montar(entrega('em-andamento', [
      fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeVoltarEntrega: true, podeReverter: true }, { alvoDoRollback: ALVO, fatias: [{ codigo: 'E7', comFlag: false, comContract: true }] }),
      fluxo('f2', 'valuto-frontend', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: { sha: 'ccccccc3333', versao: null } }),
    ]));
    q('voltar-entrega')!.click();
    await depois(fx);
    expect(q('rollback-aviso-contract')!.textContent).toContain('E7');
    await escrever(fx, 'rollback-motivo', 'produção quebrou depois da versão');
    q('rollback-ignorar-contract')!.click();
    await depois(fx);
    await escrever(fx, 'rollback-motivo-contract', 'o MOR assume o risco');
    q('rollback-continuar')!.click();
    await depois(fx);
    q('rollback-confirmar')!.click();
    await depois(fx);
    expect(reversao.voltarEntrega).toHaveBeenCalledExactlyOnceWith('e1', { motivo: 'produção quebrou depois da versão', ignorarContract: true, motivoContract: 'o MOR assume o risco' });
  });

  it('Cancelar a Entrega segue permissoes.podeCancelarEntrega, não o podeCancelar dos Fluxos', async () => {
    await montar(entrega('aguardando-aprovacao', [fluxo('f1', 'valuto-api', ANTES, { podeCancelar: true, podeCancelarEntrega: false, motivoDeNaoPoder: { cancelarEntrega: 'acesso.papel-insuficiente' } })]));
    expect(q<HTMLButtonElement>('cancelar-entrega')!.disabled).toBe(true);
    expect(q('cancelar-entrega')!.getAttribute('title')).toMatch(/Publicador/);
  });

  it('Desvincular desativado mostra o motivo de permissoes.motivoDeNaoPoder.desvincular', async () => {
    const fx = await montar(entrega('aguardando-aprovacao', [
      fluxo('f1', 'valuto-api', ANTES, { podeCancelar: true, podeDesvincular: false, motivoDeNaoPoder: { desvincular: 'acesso.papel-insuficiente' } }),
      fluxo('f2', 'valuto-frontend', ANTES, {}),
    ]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="cancelar-fluxo"]')!.click();
    await depois(fx);
    expect(q('cancelar-escopo-desvincular')).toBeNull();
    expect(q('cancelar-escopo-dependente')!.textContent).toMatch(/Publicador/);
  });

  it('Rollback do Fluxo mostra o SHA e a versão alvo antes da confirmação', async () => {
    const fx = await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeReverter: true }, { alvoDoRollback: ALVO })]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="rollback-fluxo"]')!.click();
    await depois(fx);
    expect(q('rollback-alvo')!.textContent).toContain('9d1e4c7');
    expect(q('rollback-alvo')!.textContent).toContain('1.3.2');
  });

  it('Rollback sem alvo não deixa continuar', async () => {
    const fx = await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeReverter: true })]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="rollback-fluxo"]')!.click();
    await depois(fx);
    await escrever(fx, 'rollback-motivo', 'produção quebrou depois da versão');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
  });

  it('Voltar a Entrega lista o alvo de cada Fluxo publicado', async () => {
    const fx = await montar(entrega('em-andamento', [
      fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: ALVO }),
      fluxo('f2', 'valuto-frontend', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: { sha: 'ccccccc3333', versao: null } }),
    ]));
    q('voltar-entrega')!.click();
    await depois(fx);
    const lista = q('rollback-alvos')!.textContent!;
    expect(lista).toContain('valuto-api');
    expect(lista).toContain('9d1e4c7');
    expect(lista).toContain('1.3.2');
    expect(lista).toContain('valuto-frontend');
    expect(lista).toContain('ccccccc');
  });

  it('E6: Desvincular desativado por outro código mostra o texto do código, não o de dependência', async () => {
    const fx = await montar(entrega('aguardando-aprovacao', [
      fluxo('f1', 'valuto-api', ANTES, { podeCancelar: true, podeDesvincular: false, motivoDeNaoPoder: { desvincular: 'cancelamento.fluxo-invalido' } }),
      fluxo('f2', 'valuto-frontend', ANTES, {}),
    ]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="cancelar-fluxo"]')!.click();
    await depois(fx);
    const texto = q('cancelar-escopo-dependente')!.textContent!;
    expect(texto).toMatch(/não pode mais ser cancelado/);
    expect(texto).not.toMatch(/depende/);
  });

  it('E6: Rollback sem alvo mostra o motivo da API (projeto da Esteira), e "versão anterior" só com sem-versao-anterior', async () => {
    const fx = await montar(entrega('em-andamento', [fluxo('f1', 'esteira-api', EM_PRODUCAO, { podeReverter: true, motivoDeNaoPoder: { reverter: 'rollback.projeto-da-esteira' } })]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="rollback-fluxo"]')!.click();
    await depois(fx);
    expect(q('rollback-sem-alvo')!.textContent).toMatch(/Esteira/);
    expect(q('rollback-sem-alvo')!.textContent).not.toMatch(/anterior/);
  });

  it('E6: Rollback sem alvo com sem-versao-anterior diz que não há versão anterior', async () => {
    const fx = await montar(entrega('em-andamento', [fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeReverter: true, motivoDeNaoPoder: { reverter: 'rollback.sem-versao-anterior' } })]));
    q('fluxo-f1')!.querySelector<HTMLButtonElement>('[data-testid="rollback-fluxo"]')!.click();
    await depois(fx);
    expect(q('rollback-sem-alvo')!.textContent).toMatch(/anterior/);
  });

  it('E6: Voltar a Entrega avisa o Fluxo publicado sem alvo e bloqueia a confirmação', async () => {
    const fx = await montar(entrega('em-andamento', [
      fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: ALVO }),
      fluxo('f2', 'valuto-frontend', EM_PRODUCAO, { podeVoltarEntrega: true }),
    ]));
    q('voltar-entrega')!.click();
    await depois(fx);
    expect(q('rollback-alvos-ausentes')!.textContent).toContain('valuto-frontend');
    await escrever(fx, 'rollback-motivo', 'produção quebrou depois da versão');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(true);
  });

  it('E6: Voltar a Entrega não bloqueia por Fluxo ainda em hml nem por Fluxo já revertido (a API só considera prd concluído e não revertido)', async () => {
    const REVERTIDO = { estado: 'concluido', shaAlvo: 'def5678', motivo: 'quebrou', por: 'Bia', contractIgnorado: false };
    const fx = await montar(entrega('em-andamento', [
      fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: ALVO }),
      fluxo('f2', 'valuto-frontend', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: { sha: 'ccccccc3333', versao: null } }),
      fluxo('f3', 'valuto-worker', ANTES, { podeVoltarEntrega: true }),
      fluxo('f4', 'valuto-jobs', EM_PRODUCAO, {}, { rollback: REVERTIDO }),
    ]));
    q('voltar-entrega')!.click();
    await depois(fx);
    expect(q('rollback-alvos-ausentes')).toBeNull();
    await escrever(fx, 'rollback-motivo', 'produção quebrou depois da versão');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(false);
  });

  it('Reexecutar do rollback que falhou chama reexecutarRollback', async () => {
    const fx = await montar(entrega('em-rollback', [fluxo('f1', 'valuto-api', EM_PRODUCAO, {}, { estado: 'em-rollback', rollback: { estado: 'falhou', shaAlvo: 'def5678', motivo: 'quebrou', por: 'Bia', contractIgnorado: false } })]));
    q('reexecutar-rollback')!.click();
    await depois(fx);
    expect(reversao.reexecutarRollback).toHaveBeenCalledExactlyOnceWith('e1', 'f1');
  });

  it('Voltar a Entrega ignora Fluxo cancelado ao contar o contract (não-MOR segue)', async () => {
    const fx = await montar(entrega('em-andamento', [
      fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: ALVO }),
      fluxo('f2', 'valuto-frontend', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: { sha: 'ccccccc3333', versao: null } }),
      fluxo('f3', 'valuto-jobs', ANTES, {}, { cancelamento: CANCELAMENTO, fatias: [{ codigo: 'E7', comFlag: false, comContract: true }] }),
    ]));
    q('voltar-entrega')!.click();
    await depois(fx);
    expect(q('rollback-aviso-contract')).toBeNull();
    await escrever(fx, 'rollback-motivo', 'produção quebrou depois da versão');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(false);
  });

  it('Voltar a Entrega ignora o Projeto da própria Esteira (a API o ignora)', async () => {
    const fx = await montar(entrega('em-andamento', [
      fluxo('f1', 'valuto-api', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: ALVO }),
      fluxo('f2', 'valuto-frontend', EM_PRODUCAO, { podeVoltarEntrega: true }, { alvoDoRollback: { sha: 'ccccccc3333', versao: null } }),
      fluxo('f3', 'esteira', EM_PRODUCAO, { motivoDeNaoPoder: { reverter: 'rollback.projeto-da-esteira' } }),
    ]));
    q('voltar-entrega')!.click();
    await depois(fx);
    expect(q('rollback-alvos-ausentes')).toBeNull();
    expect(q('rollback-sem-alvo')).toBeNull();
    await escrever(fx, 'rollback-motivo', 'produção quebrou depois da versão');
    expect(q<HTMLButtonElement>('rollback-continuar')!.disabled).toBe(false);
  });
});
