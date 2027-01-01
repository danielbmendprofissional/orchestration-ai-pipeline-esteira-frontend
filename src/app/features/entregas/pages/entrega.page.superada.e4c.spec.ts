import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AnalisesService } from '../analises.service';
import { EntregasService } from '../entregas.service';
import type { Entrega, EntregaEtapa } from '../entregas.tipos';
import { EntregaPage } from './entrega.page';

const etapa = (nome: string, estado: string): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-12-11T10:00:00Z',
});
const entrega: Entrega = {
  id: 'e1', aplicacao: { id: 'a1', nome: 'Valuto' }, abertaPor: { nome: 'Ana' }, abertaEm: '2026-12-11T10:00:00Z', estado: 'superada', vezDe: null,
  fluxos: [{
    id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [{ codigo: 'E1b', comFlag: true }], estado: 'superado', superadoPor: 'Entrega 42',
    etapas: [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')],
  }],
};

describe('[E4c] EntregaPage (Entrega superada)', () => {
  const flags = new Set<string>();
  const montar = () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: EntregasService, useValue: { entrega: signal(entrega), carregando: signal(false), erro: signal(null), etapaAberta: signal(null), estadoTempoReal: signal('ao-vivo'), acompanhar: vi.fn(async () => undefined), parar: vi.fn(), abrirEtapa: vi.fn(), fecharEtapa: vi.fn(), tentarDeNovo: vi.fn() } },
        { provide: AnalisesService, useValue: { habilitado: () => false, abrir: vi.fn(), fechar: vi.fn(), ordemDosAchados: () => null } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flags.has(c) } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'e1' })) } },
      ],
    });
    const fx = TestBed.createComponent(EntregaPage);
    fx.detectChanges();
    return fx.nativeElement as HTMLElement;
  };
  beforeEach(() => flags.clear());

  it('cabeçalho mostra "Superada", o texto das Fatias de volta a Prontas para Entrega e nenhum botão de ação', () => {
    flags.add('E4c');
    const el = montar();
    const cab = el.querySelector('[data-testid="cabecalho"]')!;
    expect(cab.querySelector('[data-testid="estado-da-entrega"]')!.textContent).toContain('Superada');
    expect(cab.querySelector('[data-testid="estado-da-entrega"] ng-icon')).not.toBeNull();
    expect(cab.textContent).toContain('Entrega superada: um Artefato mais novo tomou o QA; as Fatias voltaram a Prontas para Entrega');
    expect(cab.querySelector('.acoes-topo button')).toBeNull();
  });

  it('Features:E4c desligada: sem o texto da Entrega superada', () => {
    const el = montar();
    expect(el.querySelector('[data-testid="cabecalho"]')!.textContent).not.toContain('voltaram a Prontas para Entrega');
  });
});
