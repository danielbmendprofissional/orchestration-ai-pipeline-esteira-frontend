import { Injectable } from '@angular/core';
import type { Pagina, PedidoDePagina } from '../../core/http/paginacao';
import { ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';
import type { ContagensDeEntrega, EntregaNaLista, FluxoNaLista, GrupoDeEntrega } from './lista-entregas.tipos';

/**
 * Lista de Entregas falsa do build `preview` (ADR-0022), tipada pelo contrato gerado. Os ids são os das Entregas falsas da tela da
 * Entrega, então a linha abre.
 */
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const PORTAL = { id: '019a0000-0000-7000-8000-000000000002', nome: 'Portal do Cliente' };
const haMinutos = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

/** `passos`: uma letra por Etapa (Abertura, QA, HML, PRD): o concluído, r executando, w aguardando, f falhou, b bloqueada, n não iniciado. */
const ESTADO_DO_PASSO: Record<string, string> = { o: 'concluido', r: 'executando', w: 'aguardando-aprovacao', f: 'falhou', b: 'bloqueada', n: 'nao-iniciado' };
const fluxo = (projeto: string, versao: string | null, passos: string, estado = 'em-andamento'): FluxoNaLista => ({
  projeto: { id: 'p-' + projeto, nome: projeto }, estado, versao,
  etapas: ['abertura', 'qa', 'hml', 'prd'].map((etapa, i) => ({ etapa, estado: ESTADO_DO_PASSO[passos[i]] })),
});

type Grupo = Exclude<GrupoDeEntrega, 'todas'>;
const SITUACAO: Record<Grupo, string> = { abertas: 'aberta', concluidas: 'concluida', canceladas: 'cancelada' };
const item = (n: number, grupo: Grupo, extra: Pick<EntregaNaLista, 'nome' | 'estado' | 'fluxos'> & Partial<EntregaNaLista>, minutos: number): EntregaNaLista & { grupo: Grupo } => ({
  grupo, id: ENTREGAS_DO_PREVIEW[n], aplicacao: VALUTO, situacao: SITUACAO[grupo], vezDe: null, atualizadaEm: haMinutos(minutos),
  liberacao: 'nao-iniciada', fatias: ['V11'], ...extra,
});

const ENTREGAS = [
  item(0, 'abertas', { nome: 'Notificações de limite e resumo mensal', estado: 'em-andamento', fluxos: [fluxo('valuto-api', '3.8.0', 'ornn'), fluxo('valuto-frontend', '2.1.0', 'onnn')] }, 5),
  item(1, 'abertas', { nome: 'Pix agendado e extrato por período', estado: 'aguardando-aprovacao', vezDe: 'aprovador-tecnico', fluxos: [fluxo('valuto-api', '3.7.0', 'ownn', 'aguardando-aprovacao')] }, 40),
  item(2, 'abertas', { nome: 'Cadastro de cartões', estado: 'bloqueada-ou-falha', fluxos: [fluxo('valuto-frontend', null, 'obnn', 'bloqueada-ou-falha')] }, 20),
  item(17, 'abertas', { nome: null, fatias: ['E7c', 'E7d'], estado: 'publicada-aguardando-liberacao', vezDe: 'aprovador-de-negocio', liberacao: 'aguardando', fluxos: [fluxo('valuto-api', '3.6.0', 'oooo')] }, 180),
  item(23, 'abertas', { nome: 'Reversão do resumo mensal', estado: 'em-rollback', liberacao: 'falha', fluxos: [fluxo('valuto-api', '3.5.0', 'oooo', 'em-rollback')] }, 60),
  item(3, 'concluidas', { nome: 'Correção de juros', estado: 'concluida', liberacao: 'liberada', fluxos: [fluxo('valuto-api', '3.4.1', 'oooo')] }, 2 * 1440),
  item(4, 'canceladas', { nome: 'Exportação para ERP', aplicacao: PORTAL, estado: 'cancelada', fluxos: [fluxo('portal-api', '1.5.0', 'oonn')] }, 4 * 1440),
  item(14, 'canceladas', { nome: 'Extrato por categoria', aplicacao: PORTAL, estado: 'superada', fluxos: [fluxo('portal-web', '1.6.0', 'onnn', 'superado')] }, 6 * 1440),
];

const doGrupo = (grupo: GrupoDeEntrega) => ENTREGAS.filter((e) => grupo === 'todas' || e.grupo === grupo);

@Injectable({ providedIn: 'root' })
export class ListaDeEntregasApiService {
  listar(grupo: GrupoDeEntrega, { pagina, tamanho }: PedidoDePagina): Promise<Pagina<EntregaNaLista>> {
    const todas = doGrupo(grupo);
    const itens: EntregaNaLista[] = todas.slice((pagina - 1) * tamanho, pagina * tamanho);
    return Promise.resolve({ itens, total: todas.length, totalPaginas: Math.ceil(todas.length / tamanho), pagina, tamanho });
  }

  contagens(): Promise<ContagensDeEntrega> {
    return Promise.resolve({
      abertas: doGrupo('abertas').length, concluidas: doGrupo('concluidas').length,
      canceladas: doGrupo('canceladas').length, todas: doGrupo('todas').length,
    });
  }
}
