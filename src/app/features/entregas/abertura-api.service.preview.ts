import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { Abertura, FatiaDaAbertura, PedidoDeAbertura } from './abertura.tipos';
import { ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';

/**
 * Dados falsos do build `preview` (`docs/agents/padrao-frontend.md`, "Preview da Fatia"): o angular.json troca
 * `abertura-api.service.ts` por este arquivo; a superfície pública é a mesma (conferida em
 * `abertura-api.service.preview.spec.ts`). Tipado pelo contrato gerado, em memória, sem API.
 *
 * Cenários do protótipo, escolhidos por `?cenario=` na URL (`/entregas/abrir?fatias=V6,V7&cenario=limpeza`; precisa de
 * `Features:E1a` ligada, e o preview serve o `public/features.json` como está):
 * - ausente (normal): tudo certo; a Conferência mostra o que vai junto e uma limpeza que não bloqueia.
 * - `dep-fora`: a V7 depende da V2, que não está na main; a API recusa abrir com `entrega.dependencia-ausente`.
 * - `dep-pub`: a V6 depende da V9, na main e ainda não publicada; só avisa.
 * - `vermelha`: a main de valuto-api está vermelha; a API recusa abrir com `entrega.main-vermelha`.
 * - `limpeza`: a limpeza V16-L (Fatia sem flag excluída) bloqueia o Projeto valuto-api.
 */
const API = '019a0000-0000-7000-8000-0000000000a1';
const FRONT = '019a0000-0000-7000-8000-0000000000a2';
const APLICACAO = '019a0000-0000-7000-8000-000000000001';

type Cenario = 'normal' | 'dep-fora' | 'dep-pub' | 'vermelha' | 'limpeza';

function cenarioAtual(): Cenario {
  const pedido = new URLSearchParams(globalThis.location?.search ?? '').get('cenario');
  return pedido === 'dep-fora' || pedido === 'dep-pub' || pedido === 'vermelha' || pedido === 'limpeza' ? pedido : 'normal';
}

const fatia = (codigo: string, titulo: string, projetos: string[], flag: boolean, risco: string, extra: Partial<FatiaDaAbertura> = {}): FatiaDaAbertura =>
  ({ codigo, titulo, projetos, flag, risco, dependeDe: [], emEntrega: false, entregaId: null, ...extra });

function montar(cenario: Cenario): Abertura {
  const fatias = [
    fatia('V6', 'Cadastro de cartões', [FRONT], true, 'baixo', { dependeDe: cenario === 'dep-pub' ? ['V9'] : [] }),
    fatia('V7', 'Exportação em CSV', [API, FRONT], true, 'medio', { dependeDe: cenario === 'dep-fora' ? ['V2'] : [] }),
    fatia('V8', 'Limpeza do módulo legado de boleto', [API], false, 'alto'),
    fatia('V15', 'Filtros salvos no extrato', [API], true, 'baixo'),
    ...(cenario === 'dep-pub' ? [fatia('V9', 'Cartão virtual', [API], true, 'baixo', { emEntrega: true, entregaId: ENTREGAS_DO_PREVIEW[0] })] : []),
  ];
  const livres = fatias.filter((f) => !f.emEntrega);
  return {
    aplicacaoId: APLICACAO,
    projetos: [
      { id: API, nome: 'valuto-api', repositorio: 'api', versaoEmProducao: '3.7.0', dependeDe: [] },
      { id: FRONT, nome: 'valuto-frontend', repositorio: 'frontend', versaoEmProducao: '2.0.3', dependeDe: [API] },
    ],
    fatias,
    permissoes: { podeAbrir: true },
    avisos: {
      vaoJunto: livres.flatMap((f) =>
        f.projetos.map((projetoId) => ({
          fatia: f.codigo,
          projetoId,
          arrasta: livres.filter((o) => o !== f && o.projetos.includes(projetoId)).map((o) => ({ codigo: o.codigo, titulo: o.titulo, flag: o.flag })),
        })),
      ),
      limpezasPendentes: [
        {
          projetoId: API,
          itens: [
            ...(cenario === 'limpeza' ? [{ codigo: 'V16-L', fatia: 'V16', bloqueia: true, idadeDias: 41, vencida: true, issue: { numero: 312, link: '/workspace/-/issues/312' } }] : []),
            { codigo: 'V14-L', fatia: 'V14', bloqueia: false },
          ],
        },
      ],
      dependenciaNaoPublicada: cenario === 'dep-pub' ? [{ fatia: 'V6', dependencia: 'V9' }] : [],
    },
  };
}

const recusa = (code: string, message: string) =>
  new HttpErrorResponse({ status: 422, statusText: 'Unprocessable Entity', error: { errors: [{ code, message, type: 'Failure' }] } });

@Injectable({ providedIn: 'root' })
export class AberturaApiService {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real; o preview serve a mesma Aplicação
  obter(_aplicacaoId: string): Promise<Abertura> {
    return Promise.resolve(montar(cenarioAtual()));
  }

  abrir(_aplicacaoId: string, pedido: PedidoDeAbertura): Promise<string> {
    const cenario = cenarioAtual();
    const codigos = (pedido.fluxos ?? []).flatMap((f) => f.fatias ?? []);
    if (cenario === 'dep-fora' && codigos.includes('V7')) {
      return Promise.reject(recusa('entrega.dependencia-ausente', 'A Fatia V7 depende da V2 (API), que não está Pronta para Entrega, em Entrega nem feita. Espere a V2 ficar Pronta ou tire a V7.'));
    }
    if (cenario === 'vermelha') {
      return Promise.reject(recusa('entrega.main-vermelha', 'A pipeline da main de valuto-api está vermelha. A Esteira recusa abrir Entrega até o último SHA ficar verde.'));
    }
    return Promise.resolve(ENTREGAS_DO_PREVIEW[0]);
  }
}
