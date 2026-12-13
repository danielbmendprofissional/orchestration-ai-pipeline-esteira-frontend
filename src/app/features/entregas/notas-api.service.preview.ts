import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { components } from '../../core/api/esteira-api';
import { ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';
import type { NotaDeEntrega, NotasDoFluxo, PermissoesDasNotas } from './notas.tipos';

/**
 * Dados falsos do build `preview` (`docs/agents/padrao-frontend.md`, "Preview da Fatia"): o angular.json troca
 * `notas-api.service.ts` por este arquivo; a superfície pública é a mesma (conferida em `notas-api.service.preview.spec.ts`).
 * Cada cenário é um Fluxo com Etapa hml de uma Entrega de exemplo (`/entregas/<id>`, abrir a Etapa HML); precisa de
 * `Features:E5` ligada. Insumos de terceiro vêm com HTML de propósito: a tela tem de mostrá-los como texto.
 */
export const CENARIOS_NOTAS = {
  /** Notas editadas e regeneráveis, com Mudanças técnicas (endpoints, rotas, screenshots https e não https). */
  editadaComMudancas: { entregaId: ENTREGAS_DO_PREVIEW[1], fluxoId: 'f-e2-api' },
  /** Notas ainda não geradas: botão Gerar notas. */
  pendente: { entregaId: ENTREGAS_DO_PREVIEW[4], fluxoId: 'f-e5-api' },
  /** Notas prontas sem permissão e sem Mudanças técnicas: somente leitura. */
  semPermissao: { entregaId: ENTREGAS_DO_PREVIEW[7], fluxoId: 'f-e8-api' },
  /** Notas prontas, todas geradas, com permissão e sem Mudanças técnicas. */
  pronta: { entregaId: ENTREGAS_DO_PREVIEW[15], fluxoId: 'f-f0-api' },
} as const;

const PODE: PermissoesDasNotas = { podeEditar: true, podeGerar: true };
const SEM: PermissoesDasNotas = { podeEditar: false, podeGerar: false };
const quando = '2026-12-13T14:30:00Z';

const GERADAS: NotaDeEntrega[] = [
  { codigoFatia: 'E4c', titulo: 'Orquestração do Fluxo', texto: 'O Fluxo agora entra numa fila por ambiente e pode ser substituído por quem tem o papel de Publicador.', origem: 'gerada', editadaPor: null, editadaEm: null, versao: 1 },
  { codigoFatia: 'E5', titulo: 'Notas de entrega', texto: 'Quem aprova a Liberação lê, em linguagem de produto, o que mudou em cada Fatia da Entrega.', origem: 'gerada', editadaPor: null, editadaEm: null, versao: 1 },
];

type Mudancas = components['schemas']['MudancasTecnicasDto'];
const MUDANCAS: Mudancas = {
  endpoints: [
    { metodo: 'GET', caminho: '/api/v1/entregas/{entregaId}/fluxos/{fluxoId}/notas', mudanca: 'adicionado', resumo: 'Lê as Notas do Fluxo' },
    { metodo: 'PUT', caminho: '/api/v1/entregas/{entregaId}/fluxos/{fluxoId}/notas/{codigoFatia}', mudanca: 'adicionado', resumo: null },
    { metodo: 'GET', caminho: '/api/v1/entregas/<b>{id}</b>', mudanca: 'alterado', resumo: '<img src=x onerror=alert(1)> campo novo' },
  ],
  rotas: [{ caminho: '/entregas/:id', mudanca: 'alterada' }, { caminho: '/painel', mudanca: 'removida' }],
  screenshots: [
    { rota: '/entregas/:id', url: 'https://ci.exemplo.local/capturas/entrega-hml.png' },
    { rota: '/painel', url: 'javascript:alert(1)' },
  ],
  recebidoEm: quando,
};

interface Estado { estado: string; notas: NotaDeEntrega[]; mudancasTecnicas: Mudancas | null; permissoes: PermissoesDasNotas }
const chave = (e: string, f: string) => `${e}|${f}`;

function sementes(): Map<string, Estado> {
  const c = CENARIOS_NOTAS;
  return new Map<string, Estado>([
    [chave(c.editadaComMudancas.entregaId, c.editadaComMudancas.fluxoId), {
      estado: 'pronta', permissoes: PODE, mudancasTecnicas: structuredClone(MUDANCAS),
      notas: [{ ...GERADAS[0], texto: 'Quem é Publicador agora vê a fila de cada ambiente e pode tomar a vez de outro Fluxo.', origem: 'editada', editadaPor: 'Bia Souza', editadaEm: quando, versao: 2 }, { ...GERADAS[1] }],
    }],
    [chave(c.pendente.entregaId, c.pendente.fluxoId), { estado: 'pendente', permissoes: PODE, mudancasTecnicas: null, notas: [] }],
    [chave(c.semPermissao.entregaId, c.semPermissao.fluxoId), { estado: 'pronta', permissoes: SEM, mudancasTecnicas: null, notas: structuredClone(GERADAS) }],
    [chave(c.pronta.entregaId, c.pronta.fluxoId), { estado: 'pronta', permissoes: PODE, mudancasTecnicas: null, notas: structuredClone(GERADAS) }],
  ]);
}
let memoria = sementes();

/** Só existe no preview (e nos testes): volta os cenários ao começo. */
export const reiniciarNotasDoPreview = (): void => { memoria = sementes(); };

const erro = (status: number, code: string, message: string) => new HttpErrorResponse({ status, error: { errors: [{ code, message, type: 'x' }] } });
const SEM_PERMISSAO = () => erro(403, 'acesso.papel-insuficiente', 'Requer o papel Membro, Aprovador técnico (ou MOR) na Aplicação.');

@Injectable({ providedIn: 'root' })
export class NotasApiService {
  obter(entregaId: string, fluxoId: string): Promise<NotasDoFluxo> {
    const e = memoria.get(chave(entregaId, fluxoId));
    if (!e) return Promise.resolve({ estado: 'indisponivel', notas: [], mudancasTecnicas: null, permissoes: SEM });
    return Promise.resolve(structuredClone(e));
  }

  gerar(entregaId: string, fluxoId: string): Promise<void> {
    const e = memoria.get(chave(entregaId, fluxoId));
    if (!e) return Promise.reject(erro(409, 'notas.fluxo-sem-hml', 'O Fluxo ainda não chegou ao HML.'));
    if (!e.permissoes.podeGerar) return Promise.reject(SEM_PERMISSAO());
    if (e.estado === 'pendente') {
      e.estado = 'pronta';
      e.notas = structuredClone(GERADAS);
    }
    return Promise.resolve();
  }

  editar(entregaId: string, fluxoId: string, codigoFatia: string, texto: string, versao: number): Promise<void> {
    const e = memoria.get(chave(entregaId, fluxoId));
    if (!e) return Promise.reject(erro(404, 'notas.nao-encontrada', 'Nota não encontrada.'));
    if (!e.permissoes.podeEditar) return Promise.reject(SEM_PERMISSAO());
    const n = e.notas.find((x) => x.codigoFatia === codigoFatia);
    if (!n) return Promise.reject(erro(404, 'notas.nao-encontrada', 'Nota não encontrada.'));
    if (!texto.trim() || texto.length > 4000) return Promise.reject(erro(422, 'notas.texto-invalido', 'O texto deve ter de 1 a 4000 caracteres.'));
    if (n.versao !== versao) return Promise.reject(erro(409, 'notas.conflito-de-edicao', 'A Nota foi alterada por outra pessoa.'));
    Object.assign(n, { texto, origem: 'editada', editadaPor: 'Pessoa de Preview', editadaEm: new Date().toISOString(), versao: n.versao + 1 });
    return Promise.resolve();
  }

  regenerar(entregaId: string, fluxoId: string, codigoFatia: string): Promise<void> {
    const e = memoria.get(chave(entregaId, fluxoId));
    const n = e?.notas.find((x) => x.codigoFatia === codigoFatia);
    if (!e || !n) return Promise.reject(erro(404, 'notas.nao-encontrada', 'Nota não encontrada.'));
    if (!e.permissoes.podeEditar) return Promise.reject(SEM_PERMISSAO());
    const original = GERADAS.find((g) => g.codigoFatia === codigoFatia) ?? n;
    Object.assign(n, { texto: original.texto, origem: 'gerada', editadaPor: null, editadaEm: null, versao: n.versao + 1 });
    return Promise.resolve();
  }
}
