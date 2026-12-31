import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { Pagina } from '../../core/http/paginacao';
import { liberarEtapaDoPreview } from '../entregas/entregas-api.service.preview';
import { dataEmDias, diasAte } from './excecoes.apresentacao';
import type {
  Contagens, Excecao, ExcecaoDetalhe, FiltroDeExcecoes, PedidoDeExcecao, OrdemDeLote, PedidoDePagina, PermissoesDaAplicacao, ResultadoDoLote, TipoDoLoteDaApi,
} from './excecoes.tipos';

/**
 * Dados falsos do build `preview` (`docs/agents/padrao-frontend.md`, "Preview da Fatia"): o angular.json troca
 * `excecoes-api.service.ts` por este arquivo; a superfície pública é a mesma (conferida em
 * `excecoes-api.service.preview.spec.ts`). Exceções em todas as abas, tipadas pelo contrato gerado, em memória, sem API. A pessoa
 * do preview é MOR (vê e decide tudo). As datas são relativas a hoje, então "vencendo" e "vencida" nunca envelhecem.
 */
const VALUTO = { id: '019a0000-0000-7000-8000-000000000001', nome: 'Valuto' };
const PORTAL = { id: '019a0000-0000-7000-8000-000000000002', nome: 'Portal do Cliente' };
const EU = 'Pessoa de Preview';
const DIA_MS = 86_400_000;

const eid = (n: number) => `019a0000-0000-7000-8000-${String(n + 3000).padStart(12, '0')}`;

interface Semente {
  titulo: string;
  fonte: string;
  regra: string;
  severidade: 'critica' | 'alta';
  app: typeof VALUTO;
  tipo: 'falso-positivo' | 'risco-aceito';
  ambientes: string[];
  /** Dias até a validade (negativo = já venceu). */
  dias: number;
  estado: 'pendente' | 'ativa' | 'reprovada' | 'revogada' | 'cancelada';
  pediu: string;
  /** Dias atrás em que foi pedida. */
  pedidaHa: number;
  motivo: string;
  decidiu?: { nome: string; motivo?: string; auto?: boolean };
}

const SEMENTES: Semente[] = [
  { titulo: 'Path traversal no upload de comprovante', fonte: 'Opengrep', regra: 'csharp.lang.security.path-traversal', severidade: 'alta', app: VALUTO, tipo: 'falso-positivo',
    ambientes: ['qa', 'hml', 'producao'], dias: 90, estado: 'pendente', pediu: EU, pedidaHa: 0, motivo: 'O nome do arquivo é gerado pelo servidor (GUID); o valor enviado pela pessoa nunca chega ao caminho.' },
  { titulo: 'CVE crítica no Npgsql', fonte: 'Trivy', regra: 'CVE-2026-40112', severidade: 'critica', app: VALUTO, tipo: 'risco-aceito', ambientes: ['qa', 'hml'], dias: 20,
    estado: 'pendente', pediu: 'Bruno Lima', pedidaHa: 1, motivo: 'A correção só sai no Npgsql 10.0.3 (previsto para a próxima semana). A falha exige acesso à rede do banco.' },
  { titulo: 'Entrada <img src=x onerror=alert(1)> refletida na busca', fonte: 'ZAP', regra: '40012', severidade: 'alta', app: PORTAL, tipo: 'falso-positivo', ambientes: ['qa'], dias: 120,
    estado: 'pendente', pediu: 'Gabi Torres', pedidaHa: 2, motivo: 'O termo é escapado pelo Angular antes de ir ao DOM: <script>alert(1)</script> aparece como texto.' },
  { titulo: 'SQL montado com interpolação', fonte: 'Opengrep', regra: 'csharp.lang.security.sqli', severidade: 'alta', app: VALUTO, tipo: 'falso-positivo', ambientes: ['qa', 'hml', 'producao'], dias: 4,
    estado: 'ativa', pediu: EU, pedidaHa: 180, motivo: 'A consulta só recebe constantes do próprio código.', decidiu: { nome: EU, auto: true, motivo: 'Único aprovador técnico disponível na semana.' } },
  { titulo: 'Imagem base com libssl3 desatualizada', fonte: 'Trivy', regra: 'CVE-2026-28802', severidade: 'alta', app: PORTAL, tipo: 'risco-aceito', ambientes: ['qa', 'hml'], dias: 60,
    estado: 'ativa', pediu: 'Carla Mendes', pedidaHa: 40, motivo: 'A imagem base nova que corrige o problema ainda está em homologação do fornecedor.', decidiu: { nome: 'Bruno Lima' } },
  { titulo: 'Chave de API no repositório', fonte: 'Gitleaks', regra: 'generic-api-key', severidade: 'alta', app: PORTAL, tipo: 'falso-positivo', ambientes: ['qa', 'hml', 'producao'], dias: 150,
    estado: 'ativa', pediu: 'Ana Souza', pedidaHa: 5, motivo: 'É a chave de exemplo da documentação do fornecedor; não dá acesso a nada.', decidiu: { nome: 'Carla Mendes' } },
  { titulo: 'Deserialização insegura', fonte: 'Opengrep', regra: 'csharp.lang.security.insecure-deserialization', severidade: 'critica', app: VALUTO, tipo: 'risco-aceito', ambientes: ['qa'], dias: -8,
    estado: 'ativa', pediu: 'Diego Rocha', pedidaHa: 60, motivo: 'Só roda em QA, atrás da VPN, até a troca da biblioteca.', decidiu: { nome: EU } },
  { titulo: 'Senha em log de debug', fonte: 'Opengrep', regra: 'generic.logging.secret', severidade: 'critica', app: PORTAL, tipo: 'risco-aceito', ambientes: ['qa', 'hml'], dias: -15,
    estado: 'ativa', pediu: 'Fábio Nunes', pedidaHa: 75, motivo: 'O log de debug fica desligado fora do QA.', decidiu: { nome: EU } },
  { titulo: 'TLS 1.0 habilitado no ingress', fonte: 'ZAP', regra: '10026', severidade: 'alta', app: VALUTO, tipo: 'risco-aceito', ambientes: ['hml'], dias: 30,
    estado: 'ativa', pediu: 'Carla Mendes', pedidaHa: 20, motivo: 'O homologador do banco parceiro ainda usa TLS 1.0; sai da lista quando eles migrarem.', decidiu: { nome: 'Bruno Lima' } },
  { titulo: 'XSS refletido na busca', fonte: 'ZAP', regra: '40012', severidade: 'alta', app: PORTAL, tipo: 'risco-aceito', ambientes: ['qa', 'hml', 'producao'], dias: 80,
    estado: 'reprovada', pediu: 'Gabi Torres', pedidaHa: 10, motivo: 'Corrigimos na próxima sprint.', decidiu: { nome: 'Carla Mendes', motivo: 'Tem correção simples (escapar o termo); corrija em vez de aceitar.' } },
  { titulo: 'Container rodando como root', fonte: 'Checkov', regra: 'CKV_K8S_20', severidade: 'alta', app: VALUTO, tipo: 'risco-aceito', ambientes: ['qa', 'hml'], dias: 40,
    estado: 'revogada', pediu: 'Ana Souza', pedidaHa: 150, motivo: 'A imagem só foi trocada para rootless na versão 3.9.', decidiu: { nome: 'Bruno Lima', motivo: 'Corrigido na v3.9.0; a exceção deixou de ser necessária.' } },
  { titulo: 'Cookie sem o atributo SameSite', fonte: 'ZAP', regra: '10054', severidade: 'alta', app: PORTAL, tipo: 'falso-positivo', ambientes: ['qa'], dias: 60,
    estado: 'cancelada', pediu: EU, pedidaHa: 3, motivo: 'Pedido aberto por engano antes de checar o relatório.' },
];

const ETAPAS = ['qa', 'hml', 'qa'];

function gerar(): ExcecaoDetalhe[] {
  const hoje = new Date();
  return SEMENTES.map((s, i) => {
    const decidida = s.estado !== 'pendente' && s.decidiu;
    return {
      id: eid(i + 1),
      aplicacaoId: s.app.id,
      aplicacaoNome: s.app.nome,
      chaveDoTipo: `${s.fonte.toLowerCase()}:${s.regra}`,
      achadoTitulo: s.titulo,
      achadoFonte: s.fonte,
      achadoRegraId: s.regra,
      achadoSeveridade: s.severidade,
      tipo: s.tipo,
      ambientes: s.ambientes,
      validaAte: dataEmDias(s.dias, hoje),
      motivo: s.motivo,
      estado: s.estado,
      vencida: false,
      vencendo: false,
      origem: 'pedido',
      pedidaPorNome: s.pediu,
      pedidaEm: new Date(hoje.getTime() - s.pedidaHa * DIA_MS).toISOString(),
      autoaprovacao: !!s.decidiu?.auto,
      ...(decidida ? { decididaPorNome: s.decidiu!.nome, decididaEm: new Date(hoje.getTime() - Math.max(0, s.pedidaHa - 1) * DIA_MS).toISOString() } : {}),
      ...(decidida && s.decidiu!.motivo ? { motivoDaDecisao: s.decidiu!.motivo } : {}),
      entregaId: eid(500 + i),
      fluxoId: eid(600 + i),
      locais: [
        { projeto: 'valuto-api', arquivo: 'src/Valuto.Api/Repositorios/Contas.cs', linha: 42, trecho: 'var sql = "SELECT * FROM contas WHERE dono = \'" + dono + "\'";\nreturn await conexao.QueryAsync<Conta>(sql);', descricao: null },
      ],
      ondeAparece: ETAPAS.slice(0, 1 + (i % 3)).map((etapa, n) => ({
        entregaId: eid(500 + i + n), fluxoId: eid(600 + i + n), etapa, recebidaEm: new Date(hoje.getTime() - (n + 1) * 2 * DIA_MS).toISOString(),
      })),
    };
  });
}

let memoria = gerar();

/** `vencida` e `vencendo` são derivados na leitura (sem job), como na API real: 14 dias para vencer. */
function derivar(e: ExcecaoDetalhe): ExcecaoDetalhe {
  const dias = diasAte(e.validaAte, new Date());
  const ativa = e.estado === 'ativa';
  return { ...structuredClone(e), vencida: ativa && dias < 0, vencendo: ativa && dias >= 0 && dias <= 14 };
}

const grupoDe = (e: ExcecaoDetalhe): string[] => {
  if (e.estado === 'pendente') return ['pendentes', 'todas'];
  if (e.estado !== 'ativa') return ['encerradas', 'todas'];
  return [e.vencida ? 'vencidas' : e.vencendo ? 'vencendo' : '', e.vencida ? '' : 'ativas', 'todas'].filter(Boolean);
};

function filtrar(filtro: FiltroDeExcecoes, comGrupo: boolean): ExcecaoDetalhe[] {
  const busca = filtro.busca?.trim().toLowerCase();
  return memoria
    // Excluída sai de todas as listas e contagens; o registro continua no detalhe.
    .filter((e) => e.estado !== 'excluida')
    .map(derivar)
    .filter((e) => !filtro.aplicacaoId || e.aplicacaoId === filtro.aplicacaoId)
    .filter((e) => !busca || `${e.achadoTitulo} ${e.achadoRegraId} ${e.achadoFonte} ${e.chaveDoTipo} ${e.id}`.toLowerCase().includes(busca))
    .filter((e) => !comGrupo || grupoDe(e).includes(filtro.grupo))
    .sort((a, b) => a.validaAte.localeCompare(b.validaAte));
}

const semOnde = (e: ExcecaoDetalhe): Excecao => {
  const copia: Partial<ExcecaoDetalhe> = { ...e };
  delete copia.ondeAparece;
  delete copia.locais;
  return copia as Excecao;
};

const erro = (status: number, code: string, message: string, type: string) =>
  Promise.reject(new HttpErrorResponse({ status, error: { errors: [{ code, message, type }] } }));
const naoEncontrada = () => erro(404, 'excecao.nao-encontrada', 'Exceção não encontrada.', 'NotFound');
const estadoInvalido = () => erro(409, 'excecao.estado-invalido', 'A Exceção mudou de estado; recarregue e tente de novo.', 'Conflict');

@Injectable({ providedIn: 'root' })
export class ExcecoesApiService {
  listar(filtro: FiltroDeExcecoes, { pagina, tamanho }: PedidoDePagina): Promise<Pagina<Excecao>> {
    const todas = filtrar(filtro, true);
    return Promise.resolve({
      itens: todas.slice((pagina - 1) * tamanho, pagina * tamanho).map(semOnde),
      total: todas.length, totalPaginas: Math.ceil(todas.length / tamanho), pagina, tamanho,
    });
  }

  contagens(filtro: FiltroDeExcecoes): Promise<Contagens> {
    const doEscopo = filtrar(filtro, false);
    const quantas = (grupo: string) => doEscopo.filter((e) => grupoDe(e).includes(grupo)).length;
    return Promise.resolve({
      pendentes: quantas('pendentes'), ativas: quantas('ativas'), vencendo: quantas('vencendo'), vencidas: quantas('vencidas'),
      encerradas: quantas('encerradas'), todas: doEscopo.length,
    });
  }

  detalhe(id: string): Promise<ExcecaoDetalhe> {
    const achada = memoria.find((e) => e.id === id);
    return achada ? Promise.resolve(derivar(achada)) : naoEncontrada();
  }

  permissoes(aplicacaoId: string): Promise<PermissoesDaAplicacao> {
    void aplicacaoId;
    return Promise.resolve({
      podeEditar: true, podeEditarCadastro: true, podeEditarPolitica: true, podeGerenciarPapeis: true, podeEditarTetoCusto: true,
      podePedirExcecao: true, podeDecidirExcecao: true, podeAceitarExcecaoEmLote: true,
    });
  }

  pedir(pedido: PedidoDeExcecao): Promise<ExcecaoDetalhe> {
    const chave = pedido.achado?.chaveDoTipo ?? '';
    if (memoria.some((e) => e.estado === 'pendente' && e.aplicacaoId === pedido.aplicacaoId && e.chaveDoTipo === chave)) {
      return erro(409, 'excecao.pedido-pendente-existe', 'Já existe um pedido pendente para este tipo de Achado na Aplicação.', 'Conflict');
    }
    const app = [VALUTO, PORTAL].find((a) => a.id === pedido.aplicacaoId) ?? VALUTO;
    const nova: ExcecaoDetalhe = {
      id: eid(100 + memoria.length), aplicacaoId: app.id, aplicacaoNome: app.nome, chaveDoTipo: chave, achadoTitulo: `Achado ${chave}`, achadoFonte: 'Opengrep',
      achadoRegraId: chave.split(':')[1] ?? chave, achadoSeveridade: 'alta', tipo: pedido.tipo ?? 'falso-positivo', ambientes: [...(pedido.ambientes ?? [])],
      validaAte: pedido.validaAte ?? '', motivo: pedido.motivo ?? '', estado: 'pendente', vencida: false, vencendo: false, origem: 'pedido', pedidaPorNome: EU,
      pedidaEm: new Date().toISOString(), autoaprovacao: false, renovaId: pedido.renovaId ?? null, entregaId: pedido.entregaId ?? null, fluxoId: pedido.fluxoId ?? null,
      ondeAparece: [],
      locais: [],
    };
    memoria = [nova, ...memoria];
    return Promise.resolve(derivar(nova));
  }

  tiposDoLote(entregaId: string, fluxoId: string, etapa: string): Promise<TipoDoLoteDaApi[]> {
    void entregaId;
    void fluxoId;
    void etapa;
    return Promise.resolve([
      { chaveDoTipo: 'zap:40018', severidade: 'critica', titulo: 'SQL Injection', regraId: '40018' },
      { chaveDoTipo: 'opengrep:wildcard-postmessage', severidade: 'media', titulo: 'postMessage sem origem', regraId: 'wildcard-postmessage' },
    ]);
  }

  /** Preview: o lote cobre os tipos de exemplo e libera a Etapa bloqueada (volta a aguardar aprovação), como a API faz. */
  aceitarEmLote(entregaId: string, fluxoId: string, etapa: string, ordem: OrdemDeLote): Promise<ResultadoDoLote> {
    void ordem;
    return Promise.resolve({ criadas: 2, jaCobertas: 0, etapaLiberada: liberarEtapaDoPreview(entregaId, fluxoId, etapa) });
  }

  aprovar(id: string, motivo?: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, ['pendente'], 'ativa', motivo);
  }

  reprovar(id: string, motivo: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, ['pendente'], 'reprovada', motivo);
  }

  revogar(id: string, motivo: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, ['ativa'], 'revogada', motivo);
  }

  cancelar(id: string, motivo?: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, ['pendente'], 'cancelada', motivo);
  }

  excluir(id: string, motivo: string): Promise<ExcecaoDetalhe> {
    return this.decidir(id, ['pendente', 'ativa', 'reprovada', 'revogada', 'cancelada'], 'excluida', motivo);
  }

  private decidir(id: string, de: string[], para: string, motivo?: string): Promise<ExcecaoDetalhe> {
    const e = memoria.find((x) => x.id === id);
    if (!e) return naoEncontrada();
    if (!de.includes(e.estado)) return estadoInvalido();
    e.estado = para;
    e.decididaPorNome = EU;
    e.decididaEm = new Date().toISOString();
    e.autoaprovacao = para === 'ativa' && e.pedidaPorNome === EU;
    if (motivo) e.motivoDaDecisao = motivo;
    return Promise.resolve(derivar(e));
  }
}

/** Para os testes: volta os exemplos ao começo. */
export function reiniciarExcecoesDoPreview(): void {
  memoria = gerar();
}
