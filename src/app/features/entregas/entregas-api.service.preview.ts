import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { AtalhoDecidido, Entrega, EntregaEtapa, EntregaFluxo, EtapaDecidida, LiberacaoDecidida, OrdemDoAtalho, PedidoDeCancelamentoDeEntrega, PedidoDeCancelamentoDeFluxo, PedidoDeRollback, PermissoesDoFluxo } from './entregas.tipos';

/**
 * Dados falsos do build `preview` (`docs/agents/padrao-frontend.md`, "Preview da Fatia"): o angular.json troca
 * `entregas-api.service.ts` por este arquivo; a superfície pública é a mesma (conferida em
 * `entregas-api.service.preview.spec.ts`). Quatro Entregas de exemplo, uma por estado, tipadas pelo contrato gerado
 * (campo fora do OpenAPI quebra o build), em memória, sem API.
 */
const APLICACAO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const ABERTA_EM = '2026-11-27T10:00:00Z';
const GITLAB = 'https://gitlab.exemplo.local/valuto/valuto-api/-/pipelines';

/** Ids de exemplo, na ordem: QA executando · HML aguardando aprovação · QA falhou · Atalho (QA e HML pulados) · HML bloqueada pelo gate (E2). */
export const ENTREGAS_DO_PREVIEW = [
  '019a0000-0000-7000-8000-0000000000e1',
  '019a0000-0000-7000-8000-0000000000e2',
  '019a0000-0000-7000-8000-0000000000e3',
  '019a0000-0000-7000-8000-0000000000e4',
  '019a0000-0000-7000-8000-0000000000e5',
  '019a0000-0000-7000-8000-0000000000e6',
  '019a0000-0000-7000-8000-0000000000e7',
  '019a0000-0000-7000-8000-0000000000e8',
  '019a0000-0000-7000-8000-0000000000e9',
  '019a0000-0000-7000-8000-0000000000ea',
  '019a0000-0000-7000-8000-0000000000eb',
  '019a0000-0000-7000-8000-0000000000ec',
  '019a0000-0000-7000-8000-0000000000ed',
  '019a0000-0000-7000-8000-0000000000ee',
  '019a0000-0000-7000-8000-0000000000ef',
  '019a0000-0000-7000-8000-0000000000f0',
  '019a0000-0000-7000-8000-0000000000f1',
  '019a0000-0000-7000-8000-0000000000f2',
  '019a0000-0000-7000-8000-0000000000f3',
  '019a0000-0000-7000-8000-0000000000f4',
  '019a0000-0000-7000-8000-0000000000f5',
  '019a0000-0000-7000-8000-0000000000f6',
  '019a0000-0000-7000-8000-0000000000f7',
  '019a0000-0000-7000-8000-0000000000f8',
  '019a0000-0000-7000-8000-0000000000f9',
  '019a0000-0000-7000-8000-0000000000fa',
  '019a0000-0000-7000-8000-0000000000fb',
  '019a0000-0000-7000-8000-0000000000fc',
] as const;
/** E3c: Entrega de hotfix (sem Fatias, Fluxo patch, sem Liberação), a que o pedido #150 do preview abriu. */
export const ENTREGA_DE_HOTFIX_DO_PREVIEW = '019a0000-0000-7000-8000-0000000003c0';
/**
 * E6 (Cancelamento e Rollback): Ids de exemplo de `/entregas/<id>`. Precisam de `Features:E6` ligada (o preview serve o
 * `public/features.json` como está; para ver estes cenários, ligue a flag no `features.json` local ou na rota do E2E).
 * - `emRollback`: Entrega e Fluxos `em-rollback` (um rollback executando, outro `falhou` com Reexecutar), Fatia com `contract`.
 * - `canceladaRevertida` / `canceladaAbsorvida`: todos os Fluxos cancelados ("Cancelado, código revertido|absorvido").
 * - `cancelavel`: dois Fluxos vivos com `podeCancelar` (escolha de escopo na gaveta).
 * - `revertivel`: dois Fluxos em produção com `podeReverter` e `podeVoltarEntrega`; o segundo tem Fatia `contract`.
 */
export const CENARIOS_E6 = {
  emRollback: ENTREGAS_DO_PREVIEW[23],
  canceladaRevertida: ENTREGAS_DO_PREVIEW[24],
  canceladaAbsorvida: ENTREGAS_DO_PREVIEW[25],
  cancelavel: ENTREGAS_DO_PREVIEW[26],
  revertivel: ENTREGAS_DO_PREVIEW[27],
} as const;
/**
 * E4c (orquestração do Fluxo): Ids de exemplo de `/entregas/<id>`. Precisam de `Features:E4c` ligada (o preview serve o
 * `public/features.json` como está; para ver estes cenários, ligue a flag no `features.json` local ou na rota do E2E).
 * - `filaNoHml`: Fluxo Em fila no hml (posição 2, ocupado por outro Fluxo), com Substituir (`podeSubstituir`).
 * - `filaNaProducao`: Em fila na produção; sem Substituir.
 * - `superado`: um Fluxo Superado (`superadoPor`, Fatia com flag ainda ligado no qa) ao lado do Fluxo que o superou.
 * - `entregaSuperada`: Entrega `superada`, todos os Fluxos Superados.
 * - `falhouComDeploys`: Etapa hml `falhou` com Deploys por Destino (um falhou) e `podeReexecutar`.
 * - `falhouSemPermissao`: o mesmo, sem permissão (botão desativado com o motivo no title).
 */
export const CENARIOS_E4C = {
  filaNoHml: ENTREGAS_DO_PREVIEW[11],
  filaNaProducao: ENTREGAS_DO_PREVIEW[12],
  superado: ENTREGAS_DO_PREVIEW[13],
  entregaSuperada: ENTREGAS_DO_PREVIEW[14],
  falhouComDeploys: ENTREGAS_DO_PREVIEW[15],
  falhouSemPermissao: ENTREGAS_DO_PREVIEW[16],
} as const;
/**
 * E7c (tela da Liberação): precisa de `Features:E7c` ligada (o preview serve o `public/features.json` como está).
 * - `aguardandoLiberacao`: "Publicada, aguardando Liberação", vez do Aprovador de negócio, com 2 Fatias marcáveis, 1 sem flag
 *   e 1 `api + frontend` com um dos Fluxos ainda fora de produção.
 * - `semPermissao`: o mesmo, sem `podeLiberar`/`podeDesligar`/`podeReaplicar` (botões desativados com o motivo no title).
 * - `liberando`: a Liberação aceita, Fatias em `liberando` (spinner) e uma ainda aguardando.
 * - `liberadaDivergente`: Fatia liberada com o flag de produção `divergente` (Reaplicar e Desligar).
 * - `falhaAoLiberar`: Fatia em `falha-ao-liberar` (Reexecutar e Desligar).
 * - `concluida`: Entrega `concluida`, Fatias liberadas e uma sem flag.
 */
export const CENARIOS_E7C = {
  aguardandoLiberacao: ENTREGAS_DO_PREVIEW[17],
  semPermissao: ENTREGAS_DO_PREVIEW[18],
  liberando: ENTREGAS_DO_PREVIEW[19],
  liberadaDivergente: ENTREGAS_DO_PREVIEW[20],
  falhaAoLiberar: ENTREGAS_DO_PREVIEW[21],
  concluida: ENTREGAS_DO_PREVIEW[22],
} as const;
// E3, na ordem: QA aguardando o Técnico · PRD aguardando o Publicador · HML reprovada · QA sem permissão (quem abriu) · QA com autoaprovação (MOR).
// E3 (Atalho): Fluxo com o Publicador, qa executando, pode usar o Atalho (o cenário "qa e hml puladas pelo Atalho" é a quarta Entrega acima).

const perm = (extra: Partial<PermissoesDoFluxo>): PermissoesDoFluxo => ({
  podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false, podeSubstituir: false, podeReexecutar: false, ...extra,
});

const etapa = (nome: string, estado: string, extra: Partial<EntregaEtapa> = {}): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: ABERTA_EM, decididaPor: null, decididaEm: null, motivoDaDecisao: null, autoaprovacao: false, confirmadaEm: null, tentativas: 0, deploys: [], podeReexecutar: false, ...extra,
});
const fluxo = (id: string, projeto: string, etapas: EntregaEtapa[], fatias: { codigo: string; comFlag: boolean; comContract?: boolean }[] = [{ codigo: 'E1b', comFlag: true }, { codigo: 'E1a', comFlag: false }], permissoes?: PermissoesDoFluxo, orquestracao: Partial<EntregaFluxo> = {}): EntregaFluxo => ({
  id, projeto: { id: 'p-' + id, nome: projeto }, tipoMudanca: 'feature', sha: '3f9c2ab71d', fatias: fatias.map((x) => ({ ...x, flagLigadoNoQaAteOProximoDeploy: false })), etapas,
  permissoes: permissoes ?? perm({}), estado: 'em-andamento', posicaoNaFila: null, ocupadoPor: null, superadoPor: null, ...orquestracao,
});
const entrega = (n: number, estado: string, fluxos: EntregaFluxo[], vezDe: string | null = null): Entrega => ({
  id: ENTREGAS_DO_PREVIEW[n], aplicacao: APLICACAO, abertaPor: { nome: 'Pessoa de Preview' }, abertaEm: ABERTA_EM, estado, vezDe, fluxos,
});

/** E7c: a Entrega publicada que espera a Liberação e as variações por estado (ver `CENARIOS_E7C`). */
function cenariosE7c(): Entrega[] {
  type Lib = NonNullable<EntregaFluxo['fatias'][number]['liberacao']>;
  const lib = (estado: string, decididaPor: string | null = null, semFlag = false): Lib => ({ estado, semFlag, decididaPor, autoaprovacao: false });
  const aguardando = lib('aguardando');
  const semFlag = lib('liberada', null, true);
  const concluidas = [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'concluido', { pipelineUrl: `${GITLAB}/2900` })];
  const fatias = (...f: [string, boolean, Lib][]) => f.map(([codigo, comFlag, liberacao]) => ({ codigo, comFlag, flagLigadoNoQaAteOProximoDeploy: false, liberacao }));
  const TUDO = { podeLiberar: true, podeReexecutarLiberacao: true, podeDesligar: true, podeReaplicar: true };
  /** Dois Fluxos: api em produção e frontend (opcionalmente) ainda fora dela. */
  const cenario = (n: number, estado: string, permissoes: Partial<PermissoesDoFluxo>, api: [string, boolean, Lib][], opcoes: { web?: [string, boolean, Lib][]; webEmProducao?: boolean; flags?: { fatia: string; ligado: boolean; estado: string; divergente: boolean }[]; vez?: string | null } = {}): Entrega => {
    const web = opcoes.web ?? [];
    const fluxos: EntregaFluxo[] = [{ ...fluxo(`f-${n}-api`, 'valuto-api', concluidas, [], perm(permissoes)), fatias: fatias(...api), flagsDeProducao: opcoes.flags ?? [] }];
    if (web.length) fluxos.push({ ...fluxo(`f-${n}-web`, 'valuto-frontend', opcoes.webEmProducao ? concluidas : [...concluidas.slice(0, 3), etapa('prd', 'executando')], [], perm(permissoes)), fatias: fatias(...web) });
    return entrega(n, estado, fluxos, opcoes.vez === undefined ? 'aprovador-de-negocio' : opcoes.vez);
  };
  const quatro: [string, boolean, Lib][] = [['E7c', true, aguardando], ['E7d', true, aguardando], ['E7a', false, semFlag], ['E7x', true, aguardando]];
  return [
    cenario(17, 'publicada-aguardando-liberacao', TUDO, quatro, { web: [['E7x', true, aguardando]] }),
    cenario(18, 'publicada-aguardando-liberacao', {}, quatro, { web: [['E7x', true, aguardando]] }),
    cenario(19, 'publicada-aguardando-liberacao', TUDO, [['E7c', true, lib('liberando', 'Rita Alves')], ['E7d', true, lib('liberando', 'Rita Alves')], ['E7a', false, semFlag], ['E7x', true, aguardando]], { web: [['E7x', true, aguardando]], webEmProducao: true }),
    cenario(20, 'publicada-aguardando-liberacao', TUDO, [['E7c', true, lib('liberada', 'Rita Alves')], ['E7d', true, aguardando], ['E7a', false, semFlag]], { flags: [{ fatia: 'E7c', ligado: false, estado: 'aplicado', divergente: true }] }),
    cenario(21, 'publicada-aguardando-liberacao', TUDO, [['E7c', true, lib('falha-ao-liberar', 'Rita Alves')], ['E7d', true, lib('liberada', 'Rita Alves')], ['E7a', false, semFlag]], { flags: [{ fatia: 'E7d', ligado: true, estado: 'aplicado', divergente: false }] }),
    cenario(22, 'concluida', TUDO, [['E7c', true, lib('liberada', 'Rita Alves')], ['E7d', true, lib('liberada', 'Rita Alves')], ['E7a', false, semFlag]], { vez: null, flags: [{ fatia: 'E7c', ligado: true, estado: 'aplicado', divergente: false }, { fatia: 'E7d', ligado: true, estado: 'aplicado', divergente: false }] }),
  ];
}

/** E4c: seis Entregas de exemplo da orquestração (ver `CENARIOS_E4C`). */
function cenariosE4c(): Entrega[] {
  const ate = (...estados: string[]) => ['abertura', 'qa', 'hml', 'prd'].map((n, i) => etapa(n, estados[i] ?? 'nao-iniciado'));
  const falhou = (podeReexecutar: boolean) => entrega(podeReexecutar ? 15 : 16, 'bloqueada-ou-falha', [
    fluxo(podeReexecutar ? 'f-f0-api' : 'f-f1-api', 'valuto-api', [
      etapa('abertura', 'concluido'), etapa('qa', 'concluido'),
      etapa('hml', 'falhou', { codigoFalha: 'pipeline.falhou', pipelineUrl: `${GITLAB}/2950`, tentativas: 1, podeReexecutar, deploys: [{ destino: 'hml-cluster-a', estado: 'concluido' }, { destino: 'hml-cluster-b', estado: 'falhou' }] }),
      etapa('prd', 'nao-iniciado'),
    ], [{ codigo: 'E4c', comFlag: true }], perm({ podeReexecutar })),
  ]);
  const fatiaNoQa = { codigo: 'E4c', comFlag: true, flagLigadoNoQaAteOProximoDeploy: true };
  return [
    entrega(11, 'em-andamento', [
      fluxo('f-ec-api', 'valuto-api', ate('concluido', 'concluido'), [{ codigo: 'E4c', comFlag: true }], perm({ podeSubstituir: true }), { estado: 'em-fila', posicaoNaFila: 2, ocupadoPor: 'valuto-api (Entrega 41)' }),
    ]),
    entrega(12, 'em-andamento', [
      fluxo('f-ed-api', 'valuto-api', ate('concluido', 'concluido', 'concluido'), [{ codigo: 'E4c', comFlag: true }], perm({}), { estado: 'em-fila', posicaoNaFila: 1, ocupadoPor: 'valuto-api (Entrega 40)' }),
    ]),
    entrega(13, 'em-andamento', [
      { ...fluxo('f-ee-api', 'valuto-api', ate('concluido', 'concluido'), [], perm({}), { estado: 'superado', superadoPor: 'valuto-frontend (Entrega 43)' }), fatias: [fatiaNoQa, { codigo: 'E4b', comFlag: false, flagLigadoNoQaAteOProximoDeploy: false }] },
      fluxo('f-ee-web', 'valuto-frontend', ate('concluido', 'concluido', 'executando'), [{ codigo: 'E4c', comFlag: true }], perm({})),
    ]),
    entrega(14, 'superada', [
      fluxo('f-ef-api', 'valuto-api', ate('concluido', 'concluido'), [{ codigo: 'E4c', comFlag: true }], perm({}), { estado: 'superado', superadoPor: 'valuto-api (Entrega 44)' }),
      fluxo('f-ef-web', 'valuto-frontend', ate('concluido', 'concluido'), [{ codigo: 'E4b', comFlag: false }], perm({}), { estado: 'superado', superadoPor: 'valuto-api (Entrega 44)' }),
    ]),
    falhou(true),
    falhou(false),
  ];
}

/** E6: cinco Entregas de exemplo do cancelamento e do rollback (ver `CENARIOS_E6`). */
function cenariosE6(): Entrega[] {
  const ate = (...estados: string[]) => ['abertura', 'qa', 'hml', 'prd'].map((n, i) => etapa(n, estados[i] ?? 'nao-iniciado'));
  const cancelamento = (destino: string) => ({ destino, motivo: destino === 'reverter' ? 'O negócio desistiu da mudança de extrato.' : 'A prioridade mudou; a Fatia entra na próxima Entrega.', por: 'Carla Mendes', em: '2026-12-18T15:00:00Z' });
  const rollback = (estado: string) => ({ estado, shaAlvo: '9d1e4c7a22b1', motivo: 'O extrato de contas encerradas voltou vazio em produção.', por: 'Bia Souza', contractIgnorado: false });
  const semPoder = { motivoDeNaoPoder: { cancelar: 'cancelamento.fluxo-invalido', reverter: 'rollback.ja-em-rollback', voltarEntrega: 'rollback.ja-em-rollback' } };
  return [
    entrega(23, 'em-rollback', [
      fluxo('f-f2-web', 'valuto-frontend', ate('concluido', 'concluido', 'concluido', 'concluido'), [{ codigo: 'E6', comFlag: true }], perm(semPoder), { estado: 'em-rollback', rollback: rollback('executando') }),
      fluxo('f-f2-api', 'valuto-api', ate('concluido', 'concluido', 'concluido', 'concluido'), [{ codigo: 'E7', comFlag: false, comContract: true }], perm(semPoder), { estado: 'em-rollback', rollback: { ...rollback('falhou'), contractIgnorado: true } }),
    ]),
    entrega(24, 'em-andamento', [
      fluxo('f-f3-api', 'valuto-api', ate('concluido', 'aguardando-aprovacao'), [{ codigo: 'E6', comFlag: true }], perm({}), { cancelamento: cancelamento('reverter') }),
      fluxo('f-f3-web', 'valuto-frontend', ate('concluido', 'concluido', 'aguardando-aprovacao'), [{ codigo: 'E6', comFlag: true }], perm({}), { cancelamento: cancelamento('reverter') }),
    ]),
    entrega(25, 'em-andamento', [
      fluxo('f-f4-api', 'valuto-api', ate('concluido', 'concluido', 'executando'), [{ codigo: 'E6', comFlag: true }], perm({}), { cancelamento: cancelamento('absorver') }),
    ]),
    entrega(26, 'aguardando-aprovacao', [
      fluxo('f-f5-api', 'valuto-api', ate('concluido', 'concluido', 'aguardando-aprovacao'), [{ codigo: 'E6', comFlag: true }], perm({ podeCancelar: true, podeCancelarEntrega: true, podeDesvincular: true })),
      fluxo('f-f5-web', 'valuto-frontend', ate('concluido', 'concluido', 'aguardando-aprovacao'), [{ codigo: 'E6', comFlag: true }], perm({ podeCancelar: true, podeCancelarEntrega: true, podeDesvincular: false, motivoDeNaoPoder: { desvincular: 'cancelamento.dependente' } })),
    ]),
    entrega(27, 'em-andamento', [
      fluxo('f-f6-web', 'valuto-frontend', ate('concluido', 'concluido', 'concluido', 'concluido'), [{ codigo: 'E6', comFlag: true }], perm({ podeReverter: true, podeVoltarEntrega: true }), { alvoDoRollback: { sha: '9d1e4c7a22b1', versao: '2.0.1' } }),
      fluxo('f-f6-api', 'valuto-api', ate('concluido', 'concluido', 'concluido', 'concluido'), [{ codigo: 'E7', comFlag: false, comContract: true }], perm({ podeReverter: true, podeVoltarEntrega: true }), { alvoDoRollback: { sha: '5b2a8e0c3f44', versao: '1.3.2' } }),
    ]),
  ];
}

const estaticas = (): Entrega[] => [
  entrega(0, 'em-andamento', [
    fluxo('f-e1-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'executando', { pipelineUrl: `${GITLAB}/2841` }), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')]),
    fluxo('f-e1-web', 'valuto-frontend', [etapa('abertura', 'concluido'), etapa('qa', 'nao-iniciado'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')]),
  ]),
  entrega(1, 'aguardando-aprovacao', [
    fluxo('f-e2-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'concluido', { pipelineUrl: `${GITLAB}/2790` }), etapa('hml', 'aguardando-aprovacao', { pipelineUrl: `${GITLAB}/2802` }), etapa('prd', 'nao-iniciado')]),
  ]),
  entrega(2, 'bloqueada-ou-falha', [
    fluxo('f-e3-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'falhou', { codigoFalha: 'pipeline.falhou', pipelineUrl: `${GITLAB}/2815` }), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')]),
  ]),
  entrega(3, 'em-andamento', [
    fluxo('f-e4-api', 'valuto-api', [
      etapa('abertura', 'concluido'),
      etapa('qa', 'pulada', { pulada: { por: 'Carla Mendes', motivo: 'falha no extrato de contas encerradas em produção' } }),
      etapa('hml', 'pulada', { pulada: { por: 'Carla Mendes', motivo: 'falha no extrato de contas encerradas em produção' } }),
      etapa('prd', 'concluido', { pipelineUrl: `${GITLAB}/2833` }),
    ], []),
  ]),
  entrega(4, 'bloqueada-ou-falha', [
    fluxo('f-e5-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'concluido', { pipelineUrl: `${GITLAB}/2850` }), etapa('hml', 'bloqueada', { pipelineUrl: `${GITLAB}/2861` }), etapa('prd', 'nao-iniciado')], [{ codigo: 'E2', comFlag: true }]),
  ]),
  // E3: QA aguardando o Aprovador técnico (a pessoa pode aprovar e reprovar).
  entrega(5, 'aguardando-aprovacao', [
    fluxo('f-e6-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'aguardando-aprovacao', { pipelineUrl: `${GITLAB}/2870` }), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], [{ codigo: 'E3', comFlag: true }], perm({ podeAprovar: true, podeReprovar: true })),
  ], 'Aprovador técnico'),
  // E3: PRD aguardando o Publicador.
  entrega(6, 'aguardando-aprovacao', [
    fluxo('f-e7-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'concluido'), etapa('prd', 'aguardando-aprovacao')], [{ codigo: 'E3', comFlag: true }], perm({ podeConfirmarProducao: true })),
  ], 'Publicador'),
  // E3: HML reprovada por uma pessoa, com o motivo.
  entrega(7, 'bloqueada-ou-falha', [
    fluxo('f-e8-api', 'valuto-api', [
      etapa('abertura', 'concluido'), etapa('qa', 'concluido'),
      etapa('hml', 'reprovada', { decididaPor: 'Bia Souza', decididaEm: '2026-11-28T14:30:00Z', motivoDaDecisao: 'O extrato de contas encerradas volta vazio no ambiente de homologação.' }),
      etapa('prd', 'nao-iniciado'),
    ], [{ codigo: 'E3', comFlag: true }], perm({})),
  ]),
  // E3: quem abriu a Entrega não decide: botões desativados com o motivo no title.
  entrega(8, 'aguardando-aprovacao', [
    fluxo('f-e9-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'aguardando-aprovacao'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], [{ codigo: 'E3', comFlag: true }], perm({})),
  ], 'Aprovador técnico'),
  // E3: o MOR abriu a Entrega e decide: autoaprovação, com motivo obrigatório.
  entrega(9, 'aguardando-aprovacao', [
    fluxo('f-ea-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'aguardando-aprovacao'), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], [{ codigo: 'E3', comFlag: true }], perm({ podeAprovar: true, podeReprovar: true, seraAutoaprovacao: true })),
  ], 'Aprovador técnico'),
  // E3: Fluxo com o Publicador (qa executando): o botão Usar o Atalho abre a gaveta.
  entrega(10, 'em-andamento', [
    fluxo('f-eb-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'executando', { pipelineUrl: `${GITLAB}/2880` }), etapa('hml', 'nao-iniciado'), etapa('prd', 'nao-iniciado')], [], perm({ podeUsarAtalho: true })),
  ]),
  ...cenariosE4c(),
  ...cenariosE6(),
  ...cenariosE7c(),
  // E3c: Entrega de hotfix, QA concluído e HML aguardando aprovação.
  {
    ...entrega(0, 'aguardando-aprovacao', [{ ...fluxo('f-hf-api', 'valuto-api', [etapa('abertura', 'concluido'), etapa('qa', 'concluido'), etapa('hml', 'aguardando-aprovacao'), etapa('prd', 'nao-iniciado')], []), tipoMudanca: 'patch' }], 'Aprovador técnico'),
    id: ENTREGA_DE_HOTFIX_DO_PREVIEW,
    tipo: 'hotfix',
  },
];

let memoria = estaticas();

/** Só existe no preview: o botão de desenvolvimento avança a primeira Etapa em andamento (executando → aguardando aprovação → concluído). */
export function avancarEntregaFalsa(id: string): void {
  const atual = memoria.find((e) => e.id === id);
  const etapaAtual = atual?.fluxos.flatMap((f) => f.etapas).find((e) => e.estado === 'executando' || e.estado === 'aguardando-aprovacao');
  if (!atual || !etapaAtual) return;
  etapaAtual.estado = etapaAtual.estado === 'executando' ? 'aguardando-aprovacao' : 'concluido';
  etapaAtual.atualizadaEm = new Date().toISOString();
  const todas = atual.fluxos.flatMap((f) => f.etapas);
  atual.estado = todas.some((e) => e.estado === 'falhou') ? 'bloqueada-ou-falha' : todas.some((e) => e.estado === 'aguardando-aprovacao') ? 'aguardando-aprovacao' : 'em-andamento';
}

/** Só existe no preview: o lote libera a Etapa `bloqueada` (volta a `aguardando-aprovacao`). Devolve se liberou. */
export function liberarEtapaDoPreview(entregaId: string, fluxoId: string, nomeDaEtapa: string): boolean {
  const alvo = memoria.find((e) => e.id === entregaId);
  const e = alvo?.fluxos.find((f) => f.id === fluxoId)?.etapas.find((x) => x.etapa === nomeDaEtapa);
  if (!alvo || !e || e.estado !== 'bloqueada') return false;
  e.estado = 'aguardando-aprovacao';
  e.atualizadaEm = new Date().toISOString();
  const todas = alvo.fluxos.flatMap((f) => f.etapas);
  alvo.estado = todas.some((x) => x.estado === 'falhou' || x.estado === 'bloqueada') ? 'bloqueada-ou-falha' : 'aguardando-aprovacao';
  return true;
}

@Injectable({ providedIn: 'root' })
export class EntregasApiService {
  obter(id: string, silenciosa?: boolean): Promise<Entrega> {
    void silenciosa; // mesma assinatura do serviço real; o preview não tem indicador de carregando
    const achada = memoria.find((e) => e.id === id);
    if (!achada) {
      return Promise.reject(new HttpErrorResponse({ status: 404, error: { errors: [{ code: 'entrega.nao-encontrada', message: 'Entrega não encontrada.', type: 'NotFound' }] } }));
    }
    return Promise.resolve(structuredClone(achada));
  }

  aprovar(entregaId: string, fluxoId: string, etapa: string, motivo: string | null): Promise<EtapaDecidida> {
    return decidirNoPreview(entregaId, fluxoId, etapa, 'concluido', motivo);
  }

  reprovar(entregaId: string, fluxoId: string, etapa: string, motivo: string): Promise<EtapaDecidida> {
    return decidirNoPreview(entregaId, fluxoId, etapa, 'reprovada', motivo);
  }

  /** Pula as etapas escolhidas e entrega a prd ao Publicador quando qa e hml ficam decididos; Etapa já decidida dá 409. */
  usarAtalho(entregaId: string, ordem: OrdemDoAtalho): Promise<AtalhoDecidido> {
    const mudadas: EntregaEtapa[] = [];
    for (const pedido of ordem.fluxos ?? []) {
      const alvo = achar(entregaId, pedido.fluxoId, 'qa');
      if ('erro' in alvo) return Promise.reject(alvo.erro);
      const { entrega: e, fluxo: f } = alvo;
      const nomes = pedido.etapas?.includes('qa') ? ['qa', 'hml'] : ['hml'];
      const alvos = nomes.map((n) => f.etapas.find((x) => x.etapa === n)!);
      if (alvos.some((x) => !['nao-iniciado', 'executando', 'aguardando-aprovacao', 'bloqueada', 'falhou', 'pulada'].includes(x.estado))) {
        return Promise.reject(new HttpErrorResponse({ status: 409, error: { errors: [{ code: 'atalho.etapa-ja-decidida', message: 'Uma Etapa deste Fluxo já foi decidida; o Atalho não vale mais.', type: 'Conflict' }] } }));
      }
      const agora = new Date().toISOString();
      for (const x of alvos.filter((x) => x.estado !== 'pulada')) {
        x.estado = 'pulada';
        x.pulada = { por: ordem.ordenadoPor ?? null, motivo: ordem.motivo ?? null };
        x.atualizadaEm = agora;
        mudadas.push(x);
      }
      const prd = f.etapas.find((x) => x.etapa === 'prd')!;
      if (['qa', 'hml'].every((n) => ['pulada', 'concluido'].includes(f.etapas.find((x) => x.etapa === n)!.estado))) {
        prd.estado = 'aguardando-aprovacao';
        prd.atualizadaEm = agora;
        f.permissoes = { ...(f.permissoes ?? perm({})), podeUsarAtalho: false, podeConfirmarProducao: true };
        mudadas.push(prd);
      }
      const todas = e.fluxos.flatMap((x) => x.etapas);
      e.estado = todas.some((x) => ['falhou', 'bloqueada', 'reprovada'].includes(x.estado)) ? 'bloqueada-ou-falha' : todas.some((x) => x.estado === 'aguardando-aprovacao') ? 'aguardando-aprovacao' : 'em-andamento';
    }
    return Promise.resolve({ etapas: mudadas.map(decidida), excecoesCriadas: 0 });
  }

  /** E4c: o Fluxo em fila toma o hml e o ocupante vira Superado; fora da fila dá 409. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real; o preview não guarda o motivo
  substituir(entregaId: string, fluxoId: string, _motivo: string): Promise<void> {
    const alvo = achar(entregaId, fluxoId, 'hml');
    if ('erro' in alvo) return Promise.reject(alvo.erro);
    const { entrega: e, fluxo: f } = alvo;
    if (f.estado !== 'em-fila') return Promise.reject(conflito('fluxo.nao-esta-na-fila', 'O Fluxo não está mais na fila; recarregue e tente de novo.'));
    const ocupante = e.fluxos.find((x) => x.id === f.ocupadoPor);
    if (ocupante) {
      ocupante.estado = 'superado';
      ocupante.superadoPor = f.id;
      ocupante.permissoes = { ...(ocupante.permissoes ?? perm({})), podeSubstituir: false, podeReexecutar: false };
    }
    f.estado = 'em-andamento';
    f.posicaoNaFila = null;
    f.ocupadoPor = null;
    f.permissoes = { ...(f.permissoes ?? perm({})), podeSubstituir: false };
    return Promise.resolve();
  }

  /** E4c: a Etapa `falhou` volta a `executando` (uma tentativa a mais); em outro estado dá 409. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real; a API decide reaproveitar ou reconstruir
  reexecutar(entregaId: string, fluxoId: string, nomeDaEtapa: string, _reconstruir: boolean): Promise<void> {
    const alvo = achar(entregaId, fluxoId, nomeDaEtapa);
    if ('erro' in alvo) return Promise.reject(alvo.erro);
    const { entrega: e, fluxo: f, etapa } = alvo;
    if (etapa.estado !== 'falhou') return Promise.reject(conflito('etapa.reexecucao-invalida', 'A Etapa não está em falha; recarregue e tente de novo.'));
    etapa.estado = 'executando';
    etapa.codigoFalha = null;
    etapa.tentativas = Number(etapa.tentativas) + 1;
    etapa.podeReexecutar = false;
    etapa.atualizadaEm = new Date().toISOString();
    f.estado = 'em-andamento';
    f.permissoes = { ...(f.permissoes ?? perm({})), podeReexecutar: false };
    const todas = e.fluxos.flatMap((x) => x.etapas);
    e.estado = todas.some((x) => ['falhou', 'bloqueada', 'reprovada'].includes(x.estado)) ? 'bloqueada-ou-falha' : todas.some((x) => x.estado === 'aguardando-aprovacao') ? 'aguardando-aprovacao' : 'em-andamento';
    return Promise.resolve();
  }

  /** E6: cancela o Fluxo (e, com escopo `entrega-inteira`, todos os vivos); outro Fluxo vivo sem escopo dá 422. */
  cancelarFluxo(entregaId: string, fluxoId: string, pedido: PedidoDeCancelamentoDeFluxo): Promise<void> {
    const alvo = achar(entregaId, fluxoId, 'qa');
    if ('erro' in alvo) return Promise.reject(alvo.erro);
    const { entrega: e, fluxo: f } = alvo;
    if (f.cancelamento || f.estado === 'superado' || f.rollback) return Promise.reject(conflito('cancelamento.fluxo-invalido', 'O Fluxo já está Superado, cancelado ou revertido.'));
    const outros = e.fluxos.filter((x) => x.id !== f.id && vivo(x));
    if (outros.length > 0 && !pedido.escopo) {
      return Promise.reject(new HttpErrorResponse({ status: 422, error: { errors: [{ code: 'cancelamento.escopo-obrigatorio', message: 'A Entrega tem outro Fluxo vivo: escolha cancelar a Entrega inteira ou desvincular o outro Fluxo.', type: 'Failure' }] } }));
    }
    for (const x of pedido.escopo === 'desvincular' || outros.length === 0 ? [f] : [f, ...outros]) cancelarNoPreview(x, pedido.destino, pedido.motivo);
    return Promise.resolve();
  }

  /** E6: cancela todos os Fluxos vivos da Entrega; sem nenhum vivo dá 409. */
  cancelarEntrega(entregaId: string, pedido: PedidoDeCancelamentoDeEntrega): Promise<void> {
    const e = memoria.find((x) => x.id === entregaId);
    if (!e) return Promise.reject(naoEncontrada());
    const vivos = e.fluxos.filter(vivo);
    if (vivos.length === 0) return Promise.reject(conflito('cancelamento.fluxo-invalido', 'Não há Fluxo vivo para cancelar.'));
    for (const x of vivos) cancelarNoPreview(x, pedido.destino, pedido.motivo);
    return Promise.resolve();
  }

  /** E6: o Fluxo vira `em-rollback` (a Entrega também); `contract` bloqueia, salvo `ignorarContract`. */
  pedirRollback(entregaId: string, fluxoId: string, pedido: PedidoDeRollback): Promise<void> {
    const alvo = achar(entregaId, fluxoId, 'prd');
    if ('erro' in alvo) return Promise.reject(alvo.erro);
    const erro = reverterNoPreview(alvo.entrega, alvo.fluxo, pedido);
    return erro ? Promise.reject(erro) : Promise.resolve();
  }

  /** E6: um rollback por Fluxo publicado, o front antes da API (a ordem do preview é a da lista); nada é gravado se algum não pode. */
  voltarEntrega(entregaId: string, pedido: PedidoDeRollback): Promise<void> {
    const e = memoria.find((x) => x.id === entregaId);
    if (!e) return Promise.reject(naoEncontrada());
    const publicados = e.fluxos.filter(publicado);
    if (publicados.length < 2) return Promise.reject(conflito('rollback.entrega-sem-fluxo-publicado', 'A Entrega não tem mais de um Projeto em produção.'));
    const copia = structuredClone(e);
    for (const f of copia.fluxos.filter(publicado)) {
      const erro = reverterNoPreview(copia, f, pedido);
      if (erro) return Promise.reject(erro);
    }
    Object.assign(e, copia);
    return Promise.resolve();
  }

  /** E6: o rollback que `falhou` volta a `executando`; em outro estado dá 409. */
  reexecutarRollback(entregaId: string, fluxoId: string): Promise<void> {
    const alvo = achar(entregaId, fluxoId, 'prd');
    if ('erro' in alvo) return Promise.reject(alvo.erro);
    if (alvo.fluxo.rollback?.estado !== 'falhou') return Promise.reject(conflito('rollback.reexecucao-invalida', 'O rollback não está em falha; recarregue e tente de novo.'));
    alvo.fluxo.rollback = { ...alvo.fluxo.rollback, estado: 'executando' };
    return Promise.resolve();
  }

  /** E7c: marca as Fatias como `liberando`; lista vazia conclui a Entrega sem liberar nada; Entrega fora do estado dá 409. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- mesma assinatura do serviço real; o preview não guarda o motivo
  liberar(entregaId: string, fatias: string[], _motivo?: string | null, _retidos: { fatia: string; projetoId: string }[] = []): Promise<LiberacaoDecidida> {
    const e = memoria.find((x) => x.id === entregaId);
    if (!e) return Promise.reject(new HttpErrorResponse({ status: 404, error: { errors: [{ code: 'entrega.nao-encontrada', message: 'Entrega não encontrada.', type: 'NotFound' }] } }));
    if (e.estado !== 'publicada-aguardando-liberacao') return Promise.reject(conflito('liberacao.entrega-nao-publicada', 'A Entrega não está aguardando a Liberação; recarregue e tente de novo.'));
    for (const f of e.fluxos.flatMap((x) => x.fatias)) if (fatias.includes(f.codigo) && f.liberacao) f.liberacao = { ...f.liberacao, estado: 'liberando' };
    if (fatias.length === 0) e.estado = 'concluida';
    return Promise.resolve({ entregaId, estado: fatias.length === 0 ? 'concluida' : 'liberando', fatias });
  }

  /** E7c: a Fatia em `falha-ao-liberar` volta a `liberando`; em outro estado dá 409. */
  reexecutarLiberacao(entregaId: string, codigoFatia: string): Promise<LiberacaoDecidida> {
    const fatia = memoria.find((x) => x.id === entregaId)?.fluxos.flatMap((x) => x.fatias).find((f) => f.codigo === codigoFatia);
    if (!fatia?.liberacao || fatia.liberacao.estado !== 'falha-ao-liberar') return Promise.reject(conflito('liberacao.reexecucao-invalida', 'A Fatia não está em falha ao liberar; recarregue e tente de novo.'));
    fatia.liberacao = { ...fatia.liberacao, estado: 'liberando' };
    return Promise.resolve({ entregaId, estado: 'liberando', fatias: [codigoFatia] });
  }

  /** Grava a confirmação e não muda o estado da `prd` (quem a leva a `executando` é o bot, E4). */
  confirmar(entregaId: string, fluxoId: string, motivo: string | null): Promise<EtapaDecidida> {
    const alvo = achar(entregaId, fluxoId, 'prd');
    if ('erro' in alvo) return Promise.reject(alvo.erro);
    const { entrega: e, fluxo: f, etapa: prd } = alvo;
    prd.confirmadaEm = new Date().toISOString();
    prd.decididaPor = 'Pessoa de Preview';
    prd.motivoDaDecisao = motivo;
    prd.atualizadaEm = prd.confirmadaEm;
    f.permissoes = { ...(f.permissoes ?? perm({})), podeConfirmarProducao: false };
    e.estado = 'em-andamento';
    return Promise.resolve(decidida(prd));
  }
}

const naoEncontrada = () => new HttpErrorResponse({ status: 404, error: { errors: [{ code: 'entrega.nao-encontrada', message: 'Entrega não encontrada.', type: 'NotFound' }] } });
const vivo = (f: EntregaFluxo) => !f.cancelamento && f.estado !== 'superado' && !f.rollback;
const publicado = (f: EntregaFluxo) => !f.rollback && !f.cancelamento && ['concluido', 'falhou'].includes(f.etapas.find((x) => x.etapa === 'prd')?.estado ?? '');
const SEM_PODER = { podeCancelar: false, podeCancelarEntrega: false, podeDesvincular: false, podeReverter: false, podeVoltarEntrega: false };

function cancelarNoPreview(f: EntregaFluxo, destino: string, motivo: string): void {
  f.cancelamento = { destino, motivo, por: 'Pessoa de Preview', em: new Date().toISOString() };
  f.permissoes = { ...(f.permissoes ?? perm({})), ...SEM_PODER, podeSubstituir: false, podeReexecutar: false };
}

/** Devolve o erro de domínio, ou `null` depois de pôr o Fluxo e a Entrega em `em-rollback`. */
function reverterNoPreview(e: Entrega, f: EntregaFluxo, pedido: PedidoDeRollback): HttpErrorResponse | null {
  if (!publicado(f)) return conflito('rollback.fluxo-invalido', 'Só a produção concluída ou que falhou, e ainda não revertida, pode voltar.');
  const contract = f.fatias.find((x) => x.comContract);
  if (contract && !pedido.ignorarContract) return conflito('rollback.contract-aplicado', `A Fatia ${contract.codigo} aplicou a migração contract: o rollback está bloqueado.`);
  f.rollback = { estado: 'executando', shaAlvo: '9d1e4c7a22b1', motivo: pedido.motivo, por: 'Pessoa de Preview', contractIgnorado: !!contract && pedido.ignorarContract };
  f.estado = 'em-rollback';
  f.permissoes = { ...(f.permissoes ?? perm({})), ...SEM_PODER, motivoDeNaoPoder: { reverter: 'rollback.ja-em-rollback', voltarEntrega: 'rollback.ja-em-rollback', cancelar: 'cancelamento.fluxo-invalido' } };
  e.estado = 'em-rollback';
  return null;
}

const conflito = (code: string, message: string) => new HttpErrorResponse({ status: 409, error: { errors: [{ code, message, type: 'Conflict' }] } });

function achar(entregaId: string, fluxoId: string, nomeDaEtapa: string) {
  const entrega = memoria.find((e) => e.id === entregaId);
  const fluxo = entrega?.fluxos.find((f) => f.id === fluxoId);
  const etapa = fluxo?.etapas.find((x) => x.etapa === nomeDaEtapa);
  if (!entrega || !fluxo || !etapa) {
    return { erro: new HttpErrorResponse({ status: 404, error: { errors: [{ code: 'entrega.nao-encontrada', message: 'Entrega não encontrada.', type: 'NotFound' }] } }) };
  }
  return { entrega, fluxo, etapa };
}

const decidida = (e: EntregaEtapa): EtapaDecidida => ({
  etapa: e.etapa, estado: e.estado, decididaPor: e.decididaPor ?? null, decididaEm: e.decididaEm ?? null, motivoDaDecisao: e.motivoDaDecisao ?? null,
  autoaprovacao: e.autoaprovacao ?? false, confirmadaEm: e.confirmadaEm ?? null, atualizadaEm: e.atualizadaEm,
});

function decidirNoPreview(entregaId: string, fluxoId: string, nomeDaEtapa: string, estado: 'concluido' | 'reprovada', motivo: string | null): Promise<EtapaDecidida> {
  const alvo = achar(entregaId, fluxoId, nomeDaEtapa);
  if ('erro' in alvo) return Promise.reject(alvo.erro);
  const { entrega: e, fluxo: f, etapa } = alvo;
  if (etapa.estado !== 'aguardando-aprovacao') {
    return Promise.reject(new HttpErrorResponse({ status: 409, error: { errors: [{ code: 'aprovacao.estado-invalido', message: 'A Etapa mudou de estado; recarregue e tente de novo.', type: 'Conflict' }] } }));
  }
  etapa.estado = estado;
  etapa.decididaPor = 'Pessoa de Preview';
  etapa.decididaEm = new Date().toISOString();
  etapa.motivoDaDecisao = motivo;
  etapa.autoaprovacao = !!f.permissoes?.seraAutoaprovacao;
  etapa.atualizadaEm = etapa.decididaEm;
  f.permissoes = { ...(f.permissoes ?? perm({})), podeAprovar: false, podeReprovar: false };
  const prd = f.etapas.find((x) => x.etapa === 'prd');
  if (estado === 'concluido' && nomeDaEtapa === 'hml' && prd?.estado === 'nao-iniciado') prd.estado = 'aguardando-aprovacao';
  const todas = e.fluxos.flatMap((x) => x.etapas);
  e.estado = todas.some((x) => ['falhou', 'bloqueada', 'reprovada'].includes(x.estado)) ? 'bloqueada-ou-falha' : todas.some((x) => x.estado === 'aguardando-aprovacao') ? 'aguardando-aprovacao' : 'em-andamento';
  return Promise.resolve(decidida(etapa));
}

/** Para os testes: volta os exemplos ao começo. */
export function reiniciarEntregasDoPreview(): void {
  memoria = estaticas();
}
