import { estadoDoFlagPorAmbiente, fatiasMarcaveis, type EstadoDoFlagNoAmbiente, type RotuloDeEstado } from './entregas.apresentacao';
import type { Entrega, EntregaFluxo, LiberacaoDaFatia } from './entregas.tipos';

export const MOTIVO_DO_LIBERAR_DESATIVADO = 'Requer o papel Aprovador de negócio (ou MOR); quem abriu o Fluxo não libera (exceto o MOR).';
export const MOTIVO_DE_DESLIGAR_DESATIVADO = 'Requer o papel Aprovador de negócio ou Publicador (ou MOR).';
export const MOTIVO_DE_REAPLICAR_DESATIVADO = 'Requer o papel Aprovador de negócio ou Publicador (ou MOR).';
export const MOTIVO_DE_REEXECUTAR_DESATIVADO = MOTIVO_DO_LIBERAR_DESATIVADO;
export const MOTIVO_DO_EXCLUIR_DESATIVADO = 'Excluir chega com o Cancelamento, fatia E6';
export const MOTIVO_DA_FATIA_EM_DOIS_FLUXOS = 'Uma Fatia api + frontend só é liberada quando os dois Fluxos estão em produção.';

export type SituacaoDaFatia = 'marcavel' | 'sem-flag' | 'espera-fluxos' | 'decidida';
export interface FatiaDaLiberacao {
  codigo: string;
  projetos: string[];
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
        situacao,
        liberacao: daFatia.flatMap((f) => f.fatias.filter((x) => x.codigo === fatia.codigo).map((x) => x.liberacao ?? null)).find((l) => !!l) ?? null,
        ambientes: estadoDoFlagPorAmbiente(comFlagDeProducao, fatia),
        flagComProblema: problema,
        podeLiberar: daFatia.some((f) => !!f.permissoes?.podeLiberar),
        podeDesligar: daFatia.some((f) => !!f.permissoes?.podeDesligar),
        podeReaplicar: daFatia.some((f) => !!f.permissoes?.podeReaplicar),
      });
    }
  }
  return linhas;
}

/** Liberar é da Entrega: habilita quando algum Fluxo vivo traz `podeLiberar` (a tela nunca decide papel). */
export const podeLiberar = (entrega: Pick<Entrega, 'fluxos'>): boolean => vivos(entrega).some((f) => !!f.permissoes?.podeLiberar);

/** Autoaprovação do MOR (E3): algum Fluxo vivo avisa que a decisão será autoaprovada; a gaveta então pede o motivo. */
export const seraAutoaprovacaoDaLiberacao = (entrega: Pick<Entrega, 'fluxos'>): boolean => vivos(entrega).some((f) => !!f.permissoes?.seraAutoaprovacao);

const LIBERACAO: Record<string, RotuloDeEstado> = {
  aguardando: { texto: 'Aguardando', icone: 'lucideClock', tom: 'ambar' },
  liberando: { texto: 'Liberando', icone: 'lucideLoaderCircle', tom: 'azul', gira: true },
  liberada: { texto: 'Liberada', icone: 'lucideCircleCheck', tom: 'verde' },
  'falha-ao-liberar': { texto: 'Falha ao liberar', icone: 'lucideCircleX', tom: 'vermelho' },
};
/** Estado da Liberação de uma Fatia: ícone + texto + tom (nunca só cor). */
export const rotuloDaLiberacao = (estado: string): RotuloDeEstado => LIBERACAO[estado] ?? { texto: estado, icone: 'lucideCircleHelp', tom: 'neutro' };
