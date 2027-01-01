import { estadoDoFlagPorAmbiente, fatiasMarcaveis, type EstadoDoFlagNoAmbiente, type RotuloDeEstado, urlSegura } from './entregas.apresentacao';
import type { Entrega, EntregaFluxo, LiberacaoDaFatia } from './entregas.tipos';

export const MOTIVO_DO_LIBERAR_DESATIVADO = 'Requer o papel Aprovador de negócio (ou MOR); quem abriu o Fluxo não libera (exceto o MOR).';
export const MOTIVO_DE_DESLIGAR_DESATIVADO = 'Requer o papel Aprovador de negócio ou Publicador (ou MOR).';
export const MOTIVO_DE_REAPLICAR_DESATIVADO = 'Requer o papel Aprovador de negócio ou Publicador (ou MOR).';
export const MOTIVO_DE_REEXECUTAR_DESATIVADO = MOTIVO_DO_LIBERAR_DESATIVADO;
export const MOTIVO_DO_EXCLUIR_SEM_DECISAO = 'Decida a Liberação primeiro: liberar as selecionadas ou concluir sem liberar.';
export const MOTIVO_DO_EXCLUIR_SEM_FATIA = 'Não há Fatia aguardando liberação nesta Entrega.';
export const MOTIVO_DO_EXCLUIR_SEM_PAPEL = 'Requer o papel Aprovador de negócio (ou MOR).';
export const MOTIVO_DA_FATIA_EM_DOIS_FLUXOS = 'Uma Fatia api + frontend só é liberada quando os dois Fluxos estão em produção.';

export type SituacaoDaFatia = 'marcavel' | 'sem-flag' | 'espera-fluxos' | 'decidida';
/** Projeto que leva a Fatia com flag; `dependeDe` = ids dos Projetos que vão antes (o front depende da API, ADR-0028). */
export interface ParteDaFatia {
  id: string;
  nome: string;
  dependeDe: string[];
  ligado: boolean;
}

/** As partes que podem ficar para depois: dependem de outra parte da mesma Fatia. */
export const podemFicarParaDepois = (partes: readonly ParteDaFatia[]): ParteDaFatia[] =>
  partes.filter((p) => p.dependeDe.some((id) => partes.some((q) => q.id === id)));

export interface FatiaDaLiberacao {
  codigo: string;
  projetos: string[];
  partes: ParteDaFatia[];
  situacao: SituacaoDaFatia;
  /** `liberacao` da leitura (primeiro Fluxo vivo que a traz); `null` quando a API não a expõe. */
  liberacao: LiberacaoDaFatia | null;
  /** Estado do flag em qa, hml e prd. */
  ambientes: EstadoDoFlagNoAmbiente[];
  /** `flagsDeProducao` da Fatia está `divergente` ou `falhou`. */
  flagComProblema: boolean;
  /** Permissões do(s) Fluxo(s) que trazem a Fatia (a tela nunca decide papel). */
  podeLiberar: boolean;
  podeDesligar: boolean;
  podeReaplicar: boolean;
  podeReexecutar: boolean;
  /** Ficou desligada depois da decisão (ou ligada só em parte) e quem lê pode ligar. */
  podeLigar: boolean;
  /** A Liberação já foi decidida: Fatia `aguardando` daqui em diante está desligada em produção. */
  desligada: boolean;
  /** Projetos em que a pipeline está ligando o flag em produção. */
  ligando: string[];
  /** Pipeline que ligou (ou está ligando) o flag em produção, por Projeto. */
  pipelines: { projeto: string; url: string; fluxoId: string; estado: string; semRegistro: boolean }[];
  /** O que aconteceu com o flag que foi desligado em produção, por Projeto; a pipeline acima é a execução. */
  desligamentos: { projeto: string; emAndamento: boolean }[];
}

const vivos = (e: Pick<Entrega, 'fluxos'>): EntregaFluxo[] => e.fluxos.filter((f) => f.estado !== 'superado');

/** Fatias da Entrega, uma linha por código, na ordem dos Fluxos (a ordem API → front é da API; aqui só se mostra). */
export function fatiasDaLiberacao(entrega: Entrega): FatiaDaLiberacao[] {
  const marcaveis = fatiasMarcaveis(entrega);
  const linhas: FatiaDaLiberacao[] = [];
  for (const fluxo of vivos(entrega)) {
    for (const fatia of fluxo.fatias) {
      const existente = linhas.find((l) => l.codigo === fatia.codigo);
      if (existente) {
        if (!existente.projetos.includes(fluxo.projeto.nome)) existente.projetos.push(fluxo.projeto.nome);
        continue;
      }
      const liberacao = fatia.liberacao;
      let situacao: SituacaoDaFatia;
      if (!fatia.comFlag || liberacao?.semFlag) situacao = 'sem-flag';
      else if (marcaveis.includes(fatia.codigo)) situacao = 'marcavel';
      else if (liberacao?.estado === 'aguardando') situacao = 'espera-fluxos';
      else situacao = 'decidida';
      const daFatia = vivos(entrega).filter((f) => f.fatias.some((x) => x.codigo === fatia.codigo));
      const comFlagDeProducao = daFatia.find((f) => f.flagsDeProducao?.some((x) => x.fatia === fatia.codigo)) ?? fluxo;
      const problema = daFatia.some((f) => f.flagsDeProducao?.some((x) => x.fatia === fatia.codigo && (x.divergente || x.estado === 'falhou')));
      linhas.push({
        codigo: fatia.codigo,
        projetos: [fluxo.projeto.nome],
        partes: daFatia
          .filter((f) => f.fatias.some((x) => x.codigo === fatia.codigo && x.comFlag))
          .map((f) => ({
            id: f.projeto.id, nome: f.projeto.nome, dependeDe: f.dependeDe ?? [],
            ligado: !!f.flagsDeProducao?.some((x) => x.fatia === fatia.codigo && x.ligado),
          })),
        situacao,
        liberacao: daFatia.flatMap((f) => f.fatias.filter((x) => x.codigo === fatia.codigo).map((x) => x.liberacao ?? null)).find((l) => !!l) ?? null,
        ambientes: estadoDoFlagPorAmbiente(comFlagDeProducao, fatia),
        flagComProblema: problema,
        podeLiberar: daFatia.some((f) => !!f.permissoes?.podeLiberar),
        podeDesligar: daFatia.some((f) => !!f.permissoes?.podeDesligar),
        podeReaplicar: daFatia.some((f) => !!f.permissoes?.podeReaplicar),
        podeReexecutar: daFatia.some((f) => !!f.permissoes?.podeReexecutarLiberacao),
        podeLigar: daFatia.some((f) => !!f.permissoes?.podeLiberarDepois),
        desligada: entrega.estado !== 'publicada-aguardando-liberacao'
          && daFatia.some((f) => f.fatias.some((x) => x.codigo === fatia.codigo && x.liberacao?.estado === 'aguardando')),
        ligando: daFatia.flatMap((f) => {
          const flag = f.flagsDeProducao?.find((x) => x.fatia === fatia.codigo);
          return flag?.ligado && flag.estado === 'aplicando' ? [f.projeto.nome] : [];
        }),
        pipelines: daFatia.flatMap((f) => {
          const flag = f.flagsDeProducao?.find((x) => x.fatia === fatia.codigo);
          const url = flag?.pipelineUrl;
          return flag && url && urlSegura(url) ? [{ projeto: f.projeto.nome, url, fluxoId: f.id, estado: flag.estado, semRegistro: !!flag.resultadoNaoRegistrado }] : [];
        }),
        desligamentos: daFatia.flatMap((f) => {
          const flag = f.flagsDeProducao?.find((x) => x.fatia === fatia.codigo);
          return flag && !flag.ligado && flag.estado !== 'falhou' ? [{ projeto: f.projeto.nome, emAndamento: flag.estado === 'aplicando' }] : [];
        }),
      });
    }
  }
  return linhas;
}

/** Flags que uma pipeline está aplicando em produção agora, para o aviso no topo da Entrega. */
export function flagsEmAplicacao(entrega: Pick<Entrega, 'fluxos'>): { fatia: string; projeto: string; ligando: boolean }[] {
  return vivos(entrega).flatMap((f) =>
    (f.flagsDeProducao ?? []).filter((x) => x.estado === 'aplicando').map((x) => ({ fatia: x.fatia, projeto: f.projeto.nome, ligando: x.ligado })));
}

/** O que a Entrega concluída ainda executa nos flags; `null` = nada. */
export function flagDaEntrega(entrega: Pick<Entrega, 'fluxos'>): 'falha' | 'ligando' | 'desligando' | null {
  const flags = vivos(entrega).flatMap((f) => f.flagsDeProducao ?? []);
  const liberacoes = vivos(entrega).flatMap((f) => f.fatias.map((x) => x.liberacao?.estado));
  if (flags.some((x) => x.estado === 'falhou') || liberacoes.includes('falha-ao-liberar')) return 'falha';
  if (flags.some((x) => x.estado === 'aplicando' && x.ligado) || liberacoes.includes('liberando')) return 'ligando';
  return flags.some((x) => x.estado === 'aplicando') ? 'desligando' : null;
}

/** Endereços de produção publicados, para o "Abrir a aplicação": o do front; sem front, os que houver. */
export function enderecosDaProducao(entrega: Pick<Entrega, 'fluxos'>): { projeto: string; url: string }[] {
  const todos = vivos(entrega).flatMap((f) => {
    const url = f.etapas.find((e) => e.etapa === 'prd')?.linkDaAplicacao;
    return url && urlSegura(url) ? [{ projeto: f.projeto.nome, url }] : [];
  });
  const front = todos.filter((e) => /front|web/i.test(e.projeto));
  return front.length ? front : todos;
}

/** Liberar é da Entrega: habilita quando algum Fluxo vivo traz `podeLiberar` (a tela nunca decide papel). */
export const podeLiberar = (entrega: Pick<Entrega, 'fluxos'>): boolean => vivos(entrega).some((f) => !!f.permissoes?.podeLiberar);

/** Autoaprovação do MOR (E3): algum Fluxo vivo avisa que a decisão será autoaprovada; a gaveta então pede o motivo. */
export const seraAutoaprovacaoDaLiberacao = (entrega: Pick<Entrega, 'fluxos'>): boolean => vivos(entrega).some((f) => !!f.permissoes?.seraAutoaprovacao);

const LIBERACAO: Record<string, RotuloDeEstado> = {
  aguardando: { texto: 'Aguardando', icone: 'lucideClock', tom: 'ambar' },
  liberando: { texto: 'Liberando', icone: 'lucideLoader', tom: 'azul', gira: true },
  liberada: { texto: 'Liberada', icone: 'lucideCircleCheck', tom: 'verde' },
  'liberada-em-parte': { texto: 'Liberada em parte', icone: 'lucideCircleCheck', tom: 'ambar' },
  'falha-ao-liberar': { texto: 'Falha ao liberar', icone: 'lucideCircleX', tom: 'vermelho' },
  excluida: { texto: 'Excluída', icone: 'lucideTrash2', tom: 'neutro' },
};
/** Estado da Liberação de uma Fatia: ícone + texto + tom (nunca só cor). */
export const rotuloDaLiberacao = (estado: string): RotuloDeEstado => LIBERACAO[estado] ?? { texto: estado, icone: 'lucideCircleHelp', tom: 'neutro' };

/** Fatias que dá para excluir: com flag, aguardando liberação (liberada em parte não entra, ADR-0029). */
export const fatiasExcluiveis = (entrega: Entrega): string[] =>
  entrega.estado === 'publicada-aguardando-liberacao'
    ? []
    : fatiasDaLiberacao(entrega).filter((f) => f.situacao !== 'sem-flag' && f.liberacao?.estado === 'aguardando').map((f) => f.codigo);

export const motivoDeNaoExcluir = (entrega: Entrega): string | null => {
  if (entrega.estado === 'publicada-aguardando-liberacao') return MOTIVO_DO_EXCLUIR_SEM_DECISAO;
  if (!fatiasExcluiveis(entrega).length) return MOTIVO_DO_EXCLUIR_SEM_FATIA;
  return vivos(entrega).some((f) => f.permissoes?.podeExcluir) ? null : MOTIVO_DO_EXCLUIR_SEM_PAPEL;
};
