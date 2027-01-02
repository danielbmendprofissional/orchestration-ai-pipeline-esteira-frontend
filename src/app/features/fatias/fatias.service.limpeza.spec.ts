import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { AberturaApiService } from '../entregas/abertura-api.service';
import { FatiasApiService } from './fatias-api.service';
import { FatiasService } from './fatias.service';
import type { FatiaDoPainel, PainelLista } from './fatias.tipos';

const limpeza = {
  aplicacaoId: 'a1', aplicacao: 'Apresentação', sigla: 'APR', codigo: 'B10-L', titulo: 'Limpeza', estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: false, dependeDe: [], entregaId: null,
} satisfies FatiaDoPainel;
const lista: PainelLista = { itens: [limpeza], pagina: 1, tamanhoPagina: 5, total: 1, totalPaginas: 1, avisos: [], aplicacoes: [], geradoEm: null, desatualizado: false };

describe('FatiasService: limpeza e releitura sozinha', () => {
  let listar: ReturnType<typeof vi.fn>;

  async function montar() {
    listar = vi.fn(async () => lista);
    TestBed.configureTestingModule({
      providers: [
        { provide: FatiasApiService, useValue: { listar } },
        { provide: AberturaApiService, useValue: { obter: async () => ({ permissoes: { podeAbrir: true } }) } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'E1a' } },
      ],
    });
    const s = TestBed.inject(FatiasService);
    await s.selecionarAba('prontas');
    return s;
  }

  it('a limpeza (sem flag, <código>-L) entra na seleção e abre Entrega', async () => {
    const s = await montar();
    s.alternarSelecao(s.itens()[0]);
    await new Promise((r) => setTimeout(r, 0));
    expect(s.estaSelecionada(s.itens()[0])).toBe(true);
    expect(s.botaoAbrir().habilitado).toBe(true);
    expect(s.destinoDaAbertura()).toEqual({ aplicacao: 'a1', fatias: 'B10-L' });
  });

  it('reler não liga o carregando da tela e pede a lista em silêncio', async () => {
    const s = await montar();
    const leitura = s.reler();
    expect(s.carregando()).toBe(false);
    await leitura;
    expect(listar.mock.lastCall?.[2]).toBe(true);
  });
});
