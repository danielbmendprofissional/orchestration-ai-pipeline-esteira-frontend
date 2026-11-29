import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { ExcecoesApiService } from '../excecoes/excecoes-api.service';
import { ExcecoesService } from '../excecoes/excecoes.service';
import type { PedidoDeExcecao } from '../excecoes/excecoes.tipos';
import { AnalisesApiService } from './analises-api.service';
import { AnalisesService } from './analises.service';
import type { Achado } from './analises.tipos';
import { EntregasService } from './entregas.service';
import { ExcecoesDaEntregaService } from './excecoes-da-entrega.service';

const achado = (over: Partial<Achado> = {}): Achado => ({
  severidade: 'critica', titulo: 'SQL injection', regraId: 'CWE-89', arquivo: null, linha: null, descricao: null, chaveDoTipo: 'zap:A', coberto: false, ...over,
});
const pagina = (itens: Achado[]) => ({ itens, total: itens.length, totalPaginas: 1, pagina: 1, tamanho: 100 });
const CTX = { aplicacao: { id: 'a1', nome: 'Valuto' }, entregaId: 'e1', fluxoId: 'f1' };

describe('[E2b] ExcecoesDaEntregaService', () => {
  let ligada = true;
  const api = {
    permissoes: vi.fn(async () => ({ podePedirExcecao: true, podeAceitarExcecaoEmLote: true })),
    aceitarEmLote: vi.fn(async () => ({ criadas: 2, jaCobertas: 0, etapaLiberada: true })),
  };
  const analisesApi = { achados: vi.fn(async (_e: string, _f: string, _a: string, _p: unknown, sev?: string) => pagina(sev === 'critica' ? [achado(), achado({ coberto: true, chaveDoTipo: 'zap:C' }), achado({ titulo: 'repetido' })] : [achado({ severidade: 'alta', chaveDoTipo: 'zap:B', titulo: 'Header', regraId: null })])) };
  const excecoes = { pedir: vi.fn<(p: PedidoDeExcecao) => Promise<object | null>>(async () => ({ id: 'x1' })), erroDoPedido: vi.fn(() => null as string | null) };
  const entregas = { recarregar: vi.fn(async () => undefined) };
  const analises = { recarregar: vi.fn(async () => undefined), analises: vi.fn(() => [{ id: 'an1', fonte: 'zap' }, { id: 'an2', fonte: 'trivy' }]) };

  const servico = () => TestBed.inject(ExcecoesDaEntregaService);
  const ordem = { ordenadoPor: 'Diretoria', motivo: 'Risco aceito até o próximo ciclo.', validaAte: '2026-12-20' };

  beforeEach(() => {
    ligada = true;
    for (const f of [api.permissoes, api.aceitarEmLote, analisesApi.achados, excecoes.pedir, entregas.recarregar, analises.recarregar]) f.mockClear();
    TestBed.configureTestingModule({
      providers: [
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ligada && c === 'E2b' } },
        { provide: ExcecoesApiService, useValue: api },
        { provide: AnalisesApiService, useValue: analisesApi },
        { provide: ExcecoesService, useValue: { pedir: (p: PedidoDeExcecao) => excecoes.pedir(p), erroDoPedido: excecoes.erroDoPedido } },
        { provide: EntregasService, useValue: entregas },
        { provide: AnalisesService, useValue: analises },
      ],
    });
  });

  it('flag ausente = desligado: nem consulta permissão', async () => {
    ligada = false;
    await servico().carregarPermissoes('a1');
    expect(servico().habilitado()).toBe(false);
    expect(servico().podePedir()).toBe(false);
    expect(api.permissoes).not.toHaveBeenCalled();
  });

  it('com a flag, lê o que a pessoa pode na Aplicação da Entrega', async () => {
    await servico().carregarPermissoes('a1');
    expect(servico().podePedir()).toBe(true);
    expect(servico().podeLote()).toBe(true);
    api.permissoes.mockResolvedValueOnce({ podePedirExcecao: false, podeAceitarExcecaoEmLote: false });
    await servico().carregarPermissoes('a2');
    expect(servico().podePedir()).toBe(false);
    expect(servico().podeLote()).toBe(false);
  });

  it('falha ao ler permissão deixa tudo escondido (a API recusa de qualquer forma)', async () => {
    api.permissoes.mockRejectedValueOnce(new Error('x'));
    await servico().carregarPermissoes('a1');
    expect(servico().podePedir()).toBe(false);
  });

  it('abrirPedido preenche o Achado com Aplicação, Entrega, Fluxo, fonte e chave do tipo', () => {
    servico().abrirPedido(CTX, { achado: achado(), fonte: 'zap' });
    expect(servico().achadoDoPedido()).toMatchObject({
      aplicacaoId: 'a1', aplicacaoNome: 'Valuto', entregaId: 'e1', fluxoId: 'f1', chaveDoTipo: 'zap:A', titulo: 'SQL injection', fonte: 'zap', regraId: 'CWE-89', severidade: 'critica',
    });
    servico().fecharPedido();
    expect(servico().achadoDoPedido()).toBeNull();
  });

  it('enviarPedido ok: fecha a gaveta e recarrega a Entrega e as Análises', async () => {
    servico().abrirPedido(CTX, { achado: achado(), fonte: 'zap' });
    const ok = await servico().enviarPedido({ tipo: 'falso-positivo' } as PedidoDeExcecao);
    expect(ok).toBe(true);
    expect(servico().achadoDoPedido()).toBeNull();
    expect(entregas.recarregar).toHaveBeenCalled();
    expect(analises.recarregar).toHaveBeenCalled();
  });

  it('enviarPedido com falha: mantém a gaveta aberta com o código do erro e não recarrega', async () => {
    excecoes.pedir.mockResolvedValueOnce(null);
    excecoes.erroDoPedido.mockReturnValueOnce('excecao.pedido-pendente-existe');
    servico().abrirPedido(CTX, { achado: achado(), fonte: 'zap' });
    expect(await servico().enviarPedido({} as PedidoDeExcecao)).toBe(false);
    expect(servico().achadoDoPedido()).not.toBeNull();
    expect(servico().erroDoPedido()).toBe('excecao.pedido-pendente-existe');
    expect(entregas.recarregar).not.toHaveBeenCalled();
  });

  it('abrirLote lista os tipos críticos e altos ainda não cobertos, sem repetir o tipo', async () => {
    await servico().abrirLote('e1', 'f1', 'hml');
    expect(servico().loteAberto()).toBe(true);
    expect(servico().loteTipos().map((t) => t.chaveDoTipo).sort()).toEqual(['zap:A', 'zap:B']);
    expect(servico().loteTipos().find((t) => t.chaveDoTipo === 'zap:A')!.titulo).toBe('SQL injection');
  });

  it('abrirLote com falha ao listar marca o erro dos tipos', async () => {
    analisesApi.achados.mockRejectedValueOnce(new Error('x'));
    await servico().abrirLote('e1', 'f1', 'hml');
    expect(servico().loteErroDosTipos()).toBe(true);
  });

  it('confirmarLote chama a API da Etapa, fecha e recarrega ao vivo', async () => {
    await servico().abrirLote('e1', 'f1', 'hml');
    const ok = await servico().confirmarLote(ordem);
    expect(api.aceitarEmLote).toHaveBeenCalledWith('e1', 'f1', 'hml', ordem);
    expect(ok).toBe(true);
    expect(servico().loteAberto()).toBe(false);
    expect(entregas.recarregar).toHaveBeenCalled();
    expect(analises.recarregar).toHaveBeenCalled();
  });

  it('confirmarLote recusado pela API: continua aberto com o código do erro', async () => {
    api.aceitarEmLote.mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error: { errors: [{ code: 'excecao.lote-sem-bloqueantes' }] } }));
    await servico().abrirLote('e1', 'f1', 'hml');
    expect(await servico().confirmarLote(ordem)).toBe(false);
    expect(servico().loteAberto()).toBe(true);
    expect(servico().loteErro()).toBe('excecao.lote-sem-bloqueantes');
  });
});
