import { TestBed } from '@angular/core/testing';
import { PainelDeEntregasApiService } from './painel-entregas-api.service';
import { PainelDeEntregasService } from './painel-entregas.service';
import type { PainelDeEntregas } from './painel-entregas.tipos';

const ambiente = { estado: 'livre' as const };
const painel = (extra: Partial<PainelDeEntregas['indicadores']['abertas']> = {}, ambientes = true): PainelDeEntregas => ({
  indicadores: {
    abertas: { total: 4, aplicacoes: 2, ...extra },
    bloqueadasOuComFalha: { total: 0, entregas: [] },
    tempoMedioAteProducao: { horas: null, amostra: 0 },
  },
  publicacoesPorSemana: [{ semana: '2026-12-21', total: 3 }],
  gatePorSemana: [{ semana: '2026-12-21', liberado: 1, bloqueado: 0 }],
  tempoPorEtapa: [],
  ambientes: ambientes ? [{ projeto: { id: 'p', nome: 'api' }, aplicacao: { id: 'a', nome: 'Valuto' }, qa: ambiente, hml: ambiente, prd: ambiente }] : [],
});
const VAZIO: PainelDeEntregas = {
  indicadores: { abertas: { total: 0, aplicacoes: 0 }, bloqueadasOuComFalha: { total: 0, entregas: [] }, tempoMedioAteProducao: { horas: null, amostra: 0 } },
  publicacoesPorSemana: [{ semana: '2026-12-21', total: 0 }], gatePorSemana: [{ semana: '2026-12-21', liberado: 0, bloqueado: 0 }], tempoPorEtapa: [], ambientes: [],
};

function pendente<T>() {
  let resolver!: (v: T) => void;
  let rejeitar!: (e: unknown) => void;
  const promessa = new Promise<T>((res, rej) => ((resolver = res), (rejeitar = rej)));
  return { promessa, resolver, rejeitar };
}

describe('[X2] PainelDeEntregasService', () => {
  let service: PainelDeEntregasService;
  let obter: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    obter = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: PainelDeEntregasApiService, useValue: { obter } }] });
    service = TestBed.inject(PainelDeEntregasService);
  });

  it('enquanto carrega mostra "carregando" e sem dado', async () => {
    const p = pendente<PainelDeEntregas>();
    obter.mockReturnValue(p.promessa);
    const feito = service.carregar(['a1']);
    expect(service.estado()).toBe('carregando');
    expect(service.dados()).toBeNull();
    expect(obter).toHaveBeenCalledWith(['a1']);
    p.resolver(painel());
    await feito;
  });

  it('com dado vira "ok" e expõe o painel', async () => {
    obter.mockResolvedValue(painel());
    await service.carregar([]);
    expect(service.estado()).toBe('ok');
    expect(service.dados()?.indicadores.abertas.total).toBe(4);
  });

  it('tudo zerado e sem Ambientes vira "vazio"', async () => {
    obter.mockResolvedValue(VAZIO);
    await service.carregar([]);
    expect(service.estado()).toBe('vazio');
  });

  it('tudo zerado mas com itens em "Aguardando você" não é "vazio" (o cartão e o link têm de aparecer)', async () => {
    obter.mockResolvedValue({ ...VAZIO, indicadores: { ...VAZIO.indicadores, aguardandoVoce: { total: 5, porTipo: [{ tipo: 'aprovar-etapa', total: 5 }] } } });
    await service.carregar([]);
    expect(service.estado()).toBe('ok');
  });

  it('erro da API vira "erro" e não deixa dado', async () => {
    obter.mockRejectedValue(new Error('500'));
    await service.carregar([]);
    expect(service.estado()).toBe('erro');
    expect(service.dados()).toBeNull();
  });

  it('ao recarregar (filtro novo ou Atualizar) o número antigo some enquanto a nova leitura não chega', async () => {
    obter.mockResolvedValueOnce(painel());
    await service.carregar([]);
    const p = pendente<PainelDeEntregas>();
    obter.mockReturnValueOnce(p.promessa);
    const feito = service.carregar(['a2']);
    expect(service.estado()).toBe('carregando');
    expect(service.dados()).toBeNull();
    p.resolver(painel({ total: 9 }));
    await feito;
    expect(service.dados()?.indicadores.abertas.total).toBe(9);
  });

  it('depois de um erro, recarregar volta a "carregando" e então "ok"', async () => {
    obter.mockRejectedValueOnce(new Error('500'));
    await service.carregar([]);
    const p = pendente<PainelDeEntregas>();
    obter.mockReturnValueOnce(p.promessa);
    const feito = service.carregar([]);
    expect(service.estado()).toBe('carregando');
    p.resolver(painel());
    await feito;
    expect(service.estado()).toBe('ok');
  });

  it('resposta de uma consulta velha não vale depois de uma nova', async () => {
    const velha = pendente<PainelDeEntregas>();
    obter.mockReturnValueOnce(velha.promessa);
    const a = service.carregar(['a1']);
    obter.mockResolvedValueOnce(painel({ total: 7 }));
    await service.carregar(['a2']);
    velha.resolver(painel({ total: 1 }));
    await a;
    expect(service.dados()?.indicadores.abertas.total).toBe(7);
  });

  it('reiniciar esquece o que ficou da visita anterior', async () => {
    obter.mockResolvedValue(painel());
    await service.carregar([]);
    service.reiniciar();
    expect(service.dados()).toBeNull();
    expect(service.estado()).toBe('carregando');
  });
});
