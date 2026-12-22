import { Injectable } from '@angular/core';
import type { Pagina } from '../../core/http/paginacao';
import type { ContagemDaCaixa, ItemDaCaixa, PedidoDePagina, SecaoDaCaixa, TipoDeItem } from './aguardando.tipos';

/**
 * Dados falsos do build `preview` (`docs/agents/padrao-frontend.md`): o angular.json troca `aguardando-api.service.ts` por este
 * arquivo; a superfície pública é a mesma (conferida em `aguardando-api.service.preview.spec.ts`). Um item de cada tipo do
 * contrato, em duas Aplicações, do mais antigo ao mais novo.
 */
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const PORTAL = { id: '019a0000-0000-7000-8000-000000000002', nome: 'Portal do Cliente' };
const eid = (n: number) => `019a0000-0000-7000-8000-${String(n + 7000).padStart(12, '0')}`;

const AUTOAPROVACAO = 'Você abriu esta Entrega; aprovar vira autoaprovação, com motivo obrigatório.';

function item(tipo: TipoDeItem, secao: SecaoDaCaixa, sufixo: string, titulo: string, referencia: string, contexto: string, evidencias: string[],
  app: typeof VALUTO, papel: string, haMinutos: number, extra: Partial<ItemDaCaixa> = {}): ItemDaCaixa {
  const id = `${tipo}:${sufixo}`;
  return { id, secao, tipo, titulo, referencia, contexto, evidencias, aplicacao: app, papel, haMinutos, link: `/aguardando#item=${id}`, acoes: [], ...extra };
}

const ITENS: ItemDaCaixa[] = [
  item('aprovar-excecao', 'decisoes', eid(5), 'Aprovar Exceção: CVE crítica no Npgsql', 'Exceção #5', 'Risco aceito · QA e HML · 20 dias', ['CVE-2026-40112', 'Pedida por Bruno Lima'], VALUTO, 'Aprovador técnico', 2880, { acoes: ['aprovar', 'reprovar'] }),
  item('aprovar-etapa', 'decisoes', `${eid(1)}:qa`, 'Aprovar QA', 'Entrega #12', 'Valuto · 3 Fatias', ['Gates verdes', '1 Exceção ativa'], VALUTO, 'Publicador', 1500, { acoes: ['aprovar', 'reprovar'], aviso: AUTOAPROVACAO }),
  item('confirmar-producao', 'decisoes', eid(2), 'Confirmar produção', 'Entrega #9', 'Portal do Cliente · HML aprovado', ['Aprovada em HML por Carla Mendes'], PORTAL, 'Publicador', 600, { acoes: ['confirmar', 'reprovar'] }),
  item('liberar-fatias', 'decisoes', eid(3), 'Liberar Fatias', 'Entrega #9', 'Portal do Cliente · 2 Fatias em produção', ['E3b, E3c'], PORTAL, 'Publicador', 240, { acoes: ['liberar'] }),
  item('aprovar-fatia', 'decisoes', `${VALUTO.id}:E3b`, 'Aprovar Fatia E3b (MR)', 'MR !58', 'Valuto · Aguardando você e e-mail', ['Pipeline verde', 'Review PASS'], VALUTO, 'Aprovador técnico', 90, { acoes: ['aprovar', 'reprovar'] }),
  item('hotfix-pronto', 'decisoes', `${PORTAL.id}:77`, 'Hotfix pronto para abrir a Entrega', 'Hotfix #77', 'Portal do Cliente · erro no fechamento do mês', ['MR mergeada na main'], PORTAL, 'Publicador', 30, { acoes: ['abrir-entrega'] }),
  item('corrigir-gate', 'para-corrigir', `${eid(4)}:hml`, 'Corrigir: gate reprovado em HML', 'Entrega #11', 'Valuto · Segurança bloqueou', ['2 Achados críticos'], VALUTO, 'Membro', 360),
  item('corrigir-reprovada', 'para-corrigir', eid(6), 'Corrigir: Entrega reprovada', 'Entrega #8', 'Portal do Cliente · reprovada por Carla Mendes', ['“Falta o teste do fechamento”'], PORTAL, 'Membro', 4320),
  item('excecao-vencendo', 'para-acompanhar', eid(7), 'Exceção vence em 5 dias', 'Exceção #3', 'Valuto · Risco aceito', ['Renove antes de vencer'], VALUTO, 'Membro', 1440),
  item('excecao-pendente', 'para-acompanhar', eid(8), 'Sua Exceção espera decisão', 'Exceção #6', 'Portal do Cliente · Falso positivo', ['Pedida há 2 dias'], PORTAL, 'Membro', 2880),
  item('liberacao-atrasada', 'para-acompanhar', eid(9), 'Liberação atrasada', 'Entrega #7', 'Valuto · Aguardando liberação há 6 dias', ['3 Fatias'], VALUTO, 'Publicador', 8640),
  item('pedido-hotfix', 'para-acompanhar', `${VALUTO.id}:81`, 'Seu pedido de hotfix espera a aprovação da MR', 'Hotfix #81', 'Valuto · lentidão na tela de extrato', ['MR !61 aberta'], VALUTO, 'Membro', 120),
].sort((a, b) => b.haMinutos - a.haMinutos);

@Injectable({ providedIn: 'root' })
export class AguardandoApiService {
  listar({ pagina, tamanho }: PedidoDePagina, aplicacao?: string): Promise<Pagina<ItemDaCaixa>> {
    const todos = ITENS.filter((i) => !aplicacao || i.aplicacao.id === aplicacao).map((i) => structuredClone(i));
    return Promise.resolve({ itens: todos.slice((pagina - 1) * tamanho, pagina * tamanho), total: todos.length, totalPaginas: Math.ceil(todos.length / tamanho), pagina, tamanho });
  }

  contagem(): Promise<ContagemDaCaixa> {
    return Promise.resolve({ total: ITENS.length, decisoes: ITENS.filter((i) => i.secao === 'decisoes').length });
  }
}
