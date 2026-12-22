/* eslint-disable @typescript-eslint/no-unused-vars -- o preview ignora os argumentos: a assinatura é a do serviço real */
import { Injectable } from '@angular/core';
import { ENTREGA_DE_HOTFIX_DO_PREVIEW } from './entregas-api.service.preview';
import type { AcoesPedidas, HotfixPedido, HotfixPedidoCriado, ListaDeHotfixesPedidos, PedidoDeHotfix } from './hotfixes-pedidos.tipos';

/**
 * Hotfixes pedidos falsos do build `preview` (ADR-0022), tipados pelo contrato. Os três estados do pedido; as decisões só respondem 202
 * (a lista não muda, sem API por trás).
 */
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const PORTAL = { id: '019a0000-0000-7000-8000-000000000002', nome: 'Portal do Cliente' };
const haHoras = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const NADA = { podeAprovar: false, podeReprovar: false, podeReabrir: false, podeAbrirEntrega: false, autoaprovacao: false };

const PEDIDOS: HotfixPedido[] = [
  {
    aplicacao: VALUTO, issue: 151, motivo: 'Erro 500 no extrato de contas encerradas', linkIssue: '#', projeto: { id: '019a0000-0000-7000-8000-0000000000a1', nome: 'valuto-api' }, executor: 'agente',
    pedidoPor: { nome: 'Ana' }, pedidoEm: haHoras(0.25), estado: 'pronto-para-entrega', entregaId: null, decisaoEmAndamento: null,
    mr: { repositorio: 'valuto-api', iid: 71, titulo: 'Corrige extrato de contas encerradas', estado: 'merged', branch: 'hotfix/151', link: '#', statusPipeline: 'success' },
    permissoes: { ...NADA, podeAbrirEntrega: true },
  },
  {
    aplicacao: VALUTO, issue: 150, motivo: 'Juros calculados em duplicidade', linkIssue: '#', projeto: { id: '019a0000-0000-7000-8000-0000000000a1', nome: 'valuto-api' }, executor: 'humano',
    pedidoPor: { nome: 'Ana' }, pedidoEm: haHoras(30), estado: 'pronto-para-entrega', entregaId: ENTREGA_DE_HOTFIX_DO_PREVIEW, decisaoEmAndamento: null,
    mr: { repositorio: 'valuto-api', iid: 69, titulo: 'Corrige juros em duplicidade', estado: 'merged', branch: 'hotfix/150', link: '#', statusPipeline: 'success' },
    permissoes: NADA,
  },
  {
    aplicacao: VALUTO, issue: 152, motivo: 'Botão de download quebrado no Safari', linkIssue: '#', projeto: { id: '019a0000-0000-7000-8000-0000000000a2', nome: 'valuto-frontend' }, executor: 'humano',
    pedidoPor: { nome: 'Bruno' }, pedidoEm: haHoras(2), estado: 'mr-aberta', entregaId: null, decisaoEmAndamento: null,
    mr: { repositorio: 'valuto-frontend', iid: 73, titulo: 'Corrige download no Safari', estado: 'opened', branch: 'hotfix/152', link: '#', statusPipeline: 'success' },
    permissoes: { ...NADA, podeAprovar: true, podeReprovar: true },
  },
  {
    aplicacao: PORTAL, issue: 153, motivo: 'Link de recuperar senha expirado', linkIssue: '#', projeto: { id: 'p-portal-web', nome: 'portal-web' }, executor: 'agente',
    pedidoPor: { nome: 'Ana' }, pedidoEm: haHoras(26), estado: 'aguardando-a-correcao', entregaId: null, decisaoEmAndamento: null, mr: null,
    permissoes: NADA,
  },
];

@Injectable({ providedIn: 'root' })
export class HotfixesPedidosApiService {
  listar(): Promise<ListaDeHotfixesPedidos> {
    return Promise.resolve({ itens: PEDIDOS, avisos: [] });
  }

  pedir(_aplicacaoId: string, pedido: PedidoDeHotfix): Promise<HotfixPedidoCriado> {
    return Promise.resolve({ issue: 154, linkIssue: '#', projetoId: pedido.projetoId ?? '', motivo: pedido.motivo ?? '', executor: pedido.executor ?? 'agente' });
  }

  aprovar(_aplicacaoId: string, _issue: number | string, _motivo: string | null): Promise<AcoesPedidas> {
    return Promise.resolve({ acoes: [] });
  }

  reprovar(_aplicacaoId: string, _issue: number | string, _comentario: string): Promise<AcoesPedidas> {
    return Promise.resolve({ acoes: [] });
  }

  abrirEntrega(_aplicacaoId: string, _issue: number | string): Promise<string> {
    return Promise.resolve(ENTREGA_DE_HOTFIX_DO_PREVIEW);
  }

  reabrir(_aplicacaoId: string, _issue: number | string): Promise<AcoesPedidas> {
    return Promise.resolve({ acoes: [] });
  }
}
