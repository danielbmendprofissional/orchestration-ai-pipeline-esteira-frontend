import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AnalisesService } from '../analises.service';
import { EntregasService } from '../entregas.service';
import type { Entrega, EntregaEtapa } from '../entregas.tipos';
import { NotasDoFluxoService } from '../notas.service';
import type { VisaoDasNotas } from '../notas.tipos';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-13T10:00:00Z',
});
const hml = etapa('hml', 'aguardando-aprovacao');
const qa = etapa('qa', 'concluido');
const entrega = (): Entrega => ({
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-13T10:00:00Z', estado: 'aguardando-aprovacao', vezDe: null,
  fluxos: [{
    id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], estado: 'aguardando-aprovacao',
    etapas: [etapa('abertura', 'concluido'), qa, hml, etapa('prd', 'nao-iniciado')],
  }],
});
const VISAO: VisaoDasNotas = {
  dados: { estado: 'pronta', mudancasTecnicas: null, permissoes: { podeEditar: true, podeGerar: true }, notas: [{ codigoFatia: 'E5', titulo: 'Notas', texto: 'Texto', origem: 'gerada', editadaPor: null, editadaEm: null, versao: 4 }] },
  carregando: false, erro: null, ocupado: false, erroDaAcao: null, aviso: null,
};

describe('[E5] EntregaPage (Notas de entrega)', () => {
  const habilitado = signal(true);
  const visao = signal<VisaoDasNotas>(VISAO);
  const notas = {
    habilitado, visao, abrir: vi.fn(async () => undefined), fechar: vi.fn(), tentarDeNovo: vi.fn(async () => undefined),
    editar: vi.fn(async () => true), regenerar: vi.fn(async () => true), gerar: vi.fn(async () => true),
  };
  const etapaAberta = signal<EntregaEtapa | null>(null);
  const servico = {
    entrega: signal<Entrega | null>(null), carregando: signal(false), erro: signal(null), etapaAberta, estadoTempoReal: signal('ao-vivo'),
    acompanhar: vi.fn(async () => undefined), parar: vi.fn(), tentarDeNovo: vi.fn(async () => undefined), abrirEtapa: vi.fn(), fecharEtapa: vi.fn(),
  };
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  const montar = async () => {
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    await fx.whenStable();
    fx.detectChanges();
    return fx;
  };

  beforeEach(() => {
    habilitado.set(true); visao.set(VISAO); etapaAberta.set(null);
    for (const f of [notas.abrir, notas.fechar, notas.editar, notas.regenerar, notas.gerar]) f.mockClear();
    const e = entrega();
    servico.entrega.set(e);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasService, useValue: servico },
        { provide: NotasDoFluxoService, useValue: notas },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn(), ordemDosAchados: () => null } },
        { provide: FeatureFlagsService, useValue: { isEnabled: () => false } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
  });
  const abrirHml = () => etapaAberta.set(servico.entrega()!.fluxos[0].etapas[2]);

  it('com a flag E5 ligada e a Etapa hml aberta: abre as Notas do Fluxo e mostra a seção', async () => {
    abrirHml();
    await montar();
    expect(notas.abrir).toHaveBeenCalledWith('e1', 'f1');
    expect(q('notas-de-entrega')).not.toBeNull();
    expect(q('nota-texto')!.textContent).toContain('Texto');
  });

  it('flag E5 desligada (critério 14): a seção não renderiza e a API não é chamada', async () => {
    habilitado.set(false);
    abrirHml();
    await montar();
    expect(q('notas-de-entrega')).toBeNull();
    expect(notas.abrir).not.toHaveBeenCalled();
  });

  it('Etapa que não é hml: sem seção', async () => {
    etapaAberta.set(servico.entrega()!.fluxos[0].etapas[1]);
    await montar();
    expect(q('notas-de-entrega')).toBeNull();
    expect(notas.abrir).not.toHaveBeenCalled();
  });

  it('indisponivel (critério 15): o texto de espera aparece', async () => {
    visao.set({ ...VISAO, dados: { ...VISAO.dados!, estado: 'indisponivel', notas: [] } });
    abrirHml();
    await montar();
    expect(q('notas-espera')!.textContent).toContain('As Notas saem quando o QA começa');
  });

  it('Salvar, Regenerar (depois de confirmar) e Gerar chegam ao serviço', async () => {
    abrirHml();
    const fx = await montar();
    q('editar-nota')!.click();
    fx.detectChanges();
    const ta = q<HTMLTextAreaElement>('nota-textarea')!;
    ta.value = 'Novo texto';
    ta.dispatchEvent(new Event('input'));
    fx.detectChanges();
    q('salvar-nota')!.click();
    expect(notas.editar).toHaveBeenCalledWith('E5', 'Novo texto', 4);
    q('cancelar-edicao')!.click();
    fx.detectChanges();
    q('regenerar-nota')!.click();
    fx.detectChanges();
    q('confirmar-regenerar')!.click();
    expect(notas.regenerar).toHaveBeenCalledWith('E5');
    visao.set({ ...VISAO, dados: { ...VISAO.dados!, estado: 'pendente', notas: [] } });
    fx.detectChanges();
    q('gerar-notas')!.click();
    expect(notas.gerar).toHaveBeenCalled();
  });

  it('fechar a Etapa fecha as Notas', async () => {
    abrirHml();
    const fx = await montar();
    etapaAberta.set(null);
    fx.detectChanges();
    await fx.whenStable();
    expect(notas.fechar).toHaveBeenCalled();
  });
});
