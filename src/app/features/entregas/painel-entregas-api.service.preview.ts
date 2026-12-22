import { Injectable } from '@angular/core';
import { ENTREGAS_DO_PREVIEW } from './entregas-api.service.preview';
import type { AmbienteDoPainel, PainelDeEntregas, ProjetoDoPainel } from './painel-entregas.tipos';

/**
 * Painel falso do build `preview` (ADR-0022), tipado pelo contrato. Cenários do protótipo: Ambientes livre, ocupado, bloqueado e
 * em fila; Entregas bloqueadas; caixa "Aguardando você" ligada. Os ids são os das Aplicações e Entregas falsas da lista.
 */
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const PORTAL = { id: '019a0000-0000-7000-8000-000000000002', nome: 'Portal do Cliente' };

const livre: AmbienteDoPainel = { estado: 'livre' };
const ocupado = (n: number, entregaNome: string, versao: string): AmbienteDoPainel => ({ estado: 'ocupado', entregaId: ENTREGAS_DO_PREVIEW[n], entregaNome, versao });
const bloqueado = (n: number, entregaNome: string): AmbienteDoPainel => ({ estado: 'bloqueado', entregaId: ENTREGAS_DO_PREVIEW[n], entregaNome });
const emFila = (n: number, entregaNome: string): AmbienteDoPainel => ({ estado: 'em-fila', entregaId: ENTREGAS_DO_PREVIEW[n], entregaNome });

const AMBIENTES: ProjetoDoPainel[] = [
  { projeto: { id: 'p-valuto-api', nome: 'valuto-api' }, aplicacao: VALUTO, qa: ocupado(0, 'Notificações de limite e resumo mensal', '3.8.0'), hml: emFila(1, 'Pix agendado e extrato por período'), prd: livre },
  { projeto: { id: 'p-valuto-frontend', nome: 'valuto-frontend' }, aplicacao: VALUTO, qa: bloqueado(2, 'Cadastro de cartões'), hml: livre, prd: ocupado(3, 'Correção de juros', '2.0.1') },
  { projeto: { id: 'p-portal-api', nome: 'portal-api' }, aplicacao: PORTAL, qa: livre, hml: livre, prd: ocupado(4, 'Exportação para ERP', '1.5.0') },
];

/** Segundas-feiras (UTC) das 8 semanas, da mais antiga para a atual. */
function semanas(): string[] {
  const hoje = new Date();
  const segunda = Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() - ((hoje.getUTCDay() + 6) % 7));
  return Array.from({ length: 8 }, (_, i) => new Date(segunda - (7 - i) * 7 * 86_400_000).toISOString().slice(0, 10));
}
const PUBLICACOES = [2, 3, 1, 4, 0, 5, 3, 2];
const GATE: [number, number][] = [[3, 1], [4, 0], [2, 1], [5, 2], [1, 0], [6, 1], [4, 2], [3, 1]];

@Injectable({ providedIn: 'root' })
export class PainelDeEntregasApiService {
  obter(aplicacaoIds: string[] = []): Promise<PainelDeEntregas> {
    const ambientes = AMBIENTES.filter((a) => !aplicacaoIds.length || aplicacaoIds.includes(a.aplicacao.id));
    const bloqueadas = [{ id: ENTREGAS_DO_PREVIEW[2], nome: 'Cadastro de cartões', motivo: 'Gate bloqueou a HML' }]
      .filter(() => ambientes.some((a) => a.qa.estado === 'bloqueado'));
    const dias = semanas();
    return Promise.resolve({
      indicadores: {
        abertas: { total: ambientes.length ? 13 : 0, aplicacoes: new Set(ambientes.map((a) => a.aplicacao.id)).size },
        aguardandoVoce: { total: 3, porTipo: [{ tipo: 'aprovar-etapa', total: 2 }, { tipo: 'aprovar-fatia', total: 1 }] },
        bloqueadasOuComFalha: { total: bloqueadas.length, entregas: bloqueadas },
        tempoMedioAteProducao: { horas: 52.5, amostra: 9 },
      },
      publicacoesPorSemana: dias.map((semana, i) => ({ semana, total: PUBLICACOES[i] })),
      gatePorSemana: dias.map((semana, i) => ({ semana, liberado: GATE[i][0], bloqueado: GATE[i][1] })),
      tempoPorEtapa: [
        { etapa: 'abertura', horas: 1.5, amostra: 9 },
        { etapa: 'qa', horas: 6, amostra: 9 },
        { etapa: 'hml', horas: 20, amostra: 8 },
        { etapa: 'prd', horas: 4.5, amostra: 7 },
        { etapa: 'liberacao', horas: null, amostra: 0 },
      ],
      ambientes,
    });
  }
}
