import { EntregasApiService, ENTREGA_DE_HOTFIX_DO_PREVIEW, reiniciarEntregasDoPreview } from './entregas-api.service.preview';
import { HotfixesPedidosApiService } from './hotfixes-pedidos-api.service.preview';

describe('[E3c] preview da Entrega de hotfix', () => {
  beforeEach(() => reiniciarEntregasDoPreview());

  it('a Entrega de hotfix do preview é do tipo hotfix, tem um Fluxo patch e nenhuma Fatia', async () => {
    const e = await new EntregasApiService().obter(ENTREGA_DE_HOTFIX_DO_PREVIEW);
    expect(e.tipo).toBe('hotfix');
    expect(e.fluxos.length).toBe(1);
    expect(e.fluxos[0].tipoMudanca).toBe('patch');
    expect(e.fluxos[0].fatias).toEqual([]);
  });

  it('um pedido do preview aponta para essa Entrega, e Abrir Entrega devolve um id de Entrega que existe', async () => {
    const api = new HotfixesPedidosApiService();
    const { itens } = await api.listar();
    expect(itens.some((h) => h.entregaId === ENTREGA_DE_HOTFIX_DO_PREVIEW)).toBe(true);
    const id = await api.abrirEntrega('a', 151);
    await expect(new EntregasApiService().obter(id)).resolves.toMatchObject({ id });
  });
});
