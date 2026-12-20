import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { AberturaApiService } from '../entregas/abertura-api.service';
import { FatiasApiService } from './fatias-api.service';
import { FatiasService } from './fatias.service';
import type { FatiaDoPainel } from './fatias.tipos';

const fatia = (codigo: string): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: codigo, estado: 'pronta-para-entrega', progresso: null,
  emCorrecao: false, formatoAnterior: false, risco: 'baixo', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  flag: true, dependeDe: [], entregaId: null,
});

describe('[E1a] FatiasService (correções de review)', () => {
  it('falha ao conferir a permissão não fica cacheada: a próxima marcação tenta de novo', async () => {
    const obter = vi.fn().mockRejectedValueOnce(new Error('rede')).mockResolvedValue({ permissoes: { podeAbrir: true } });
    const itens = [fatia('V6'), fatia('V7')];
    TestBed.configureTestingModule({
      providers: [
        { provide: FatiasApiService, useValue: { listar: vi.fn(async () => ({ itens, pagina: 1, tamanhoPagina: 20, total: 2, totalPaginas: 1, avisos: [], aplicacoes: [], geradoEm: null, desatualizado: false })) } },
        { provide: AberturaApiService, useValue: { obter } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'E1a' } },
      ],
    });
    const s = TestBed.inject(FatiasService);
    await s.selecionarAba('prontas');
    const assentar = () => new Promise((r) => setTimeout(r, 0));
    s.alternarSelecao(itens[0]);
    await assentar();
    expect(s.botaoAbrir().motivo).toBe('Não foi possível conferir a permissão para abrir Entrega.');
    s.alternarSelecao(itens[1]);
    await assentar();
    expect(obter).toHaveBeenCalledTimes(2);
    expect(s.botaoAbrir().habilitado).toBe(true);
  });
});
