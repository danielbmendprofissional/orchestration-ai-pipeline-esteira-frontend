import { TestBed } from '@angular/core/testing';
import { EntregasApiService } from './entregas-api.service.preview';
import { ListaDeEntregasApiService as Real } from './lista-entregas-api.service';
import { ListaDeEntregasApiService } from './lista-entregas-api.service.preview';

describe('[E1c] preview da lista de Entregas', () => {
  let api: ListaDeEntregasApiService;
  beforeEach(() => (api = TestBed.inject(ListaDeEntregasApiService)));

  it('mantém a superfície pública do serviço real', () => {
    const publicos = (c: { prototype: object }) => Object.getOwnPropertyNames(c.prototype).filter((n) => n !== 'constructor').sort();
    expect(publicos(ListaDeEntregasApiService)).toEqual(publicos(Real));
  });

  it('as contagens batem com cada aba e as Entregas falsas cobrem os estados', async () => {
    const contagens = await api.contagens();
    for (const grupo of ['abertas', 'concluidas', 'canceladas', 'todas'] as const) {
      const pagina = await api.listar(grupo, { pagina: 1, tamanho: 100 });
      expect(pagina.total).toBe(contagens[grupo]);
      expect(pagina.total).toBeGreaterThan(0);
    }
    const estados = new Set((await api.listar('todas', { pagina: 1, tamanho: 100 })).itens.map((e) => e.estado));
    for (const estado of ['em-andamento', 'aguardando-aprovacao', 'bloqueada-ou-falha', 'publicada-aguardando-liberacao', 'em-rollback', 'concluida', 'cancelada', 'superada']) {
      expect(estados).toContain(estado);
    }
  });

  it('a primeira linha abre uma Entrega que o preview da tela conhece', async () => {
    const [primeira] = (await api.listar('abertas', { pagina: 1, tamanho: 10 })).itens;
    const detalhe = await TestBed.inject(EntregasApiService).obter(primeira.id);
    expect(detalhe.id).toBe(primeira.id);
  });
});
