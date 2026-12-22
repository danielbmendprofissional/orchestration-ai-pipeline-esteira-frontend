import { ETAPAS_PENDENTES, nomeDaEtapa, rotuloDaEtapa, type RotuloDeEstado } from './entregas.apresentacao';
import type { FluxoNaLista } from './lista-entregas.tipos';

export interface PassoDoFluxo extends RotuloDeEstado {
  etapa: string;
  nome: string;
}

/** "há X" da linha; abaixo de um minuto (ou com o relógio da máquina atrasado), "agora". */
export function haQuanto(iso: string, agora: Date): string {
  const minutos = Math.floor((agora.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

/** Resumo da Liberação da Entrega (`liberacao` da lista); a API sem `Features:E7` não o manda. */
const LIBERACAO: Record<string, RotuloDeEstado> = {
  'nao-iniciada': { texto: 'Não iniciada', icone: 'lucideCircleDashed', tom: 'neutro' },
  aguardando: { texto: 'Aguardando', icone: 'lucideClock', tom: 'ambar' },
  liberando: { texto: 'Liberando', icone: 'lucideLoaderCircle', tom: 'azul', gira: true },
  liberada: { texto: 'Liberada', icone: 'lucideCircleCheck', tom: 'verde' },
  falha: { texto: 'Falhou', icone: 'lucideCircleX', tom: 'vermelho' },
};

/** Abertura → QA → HML → PRD → Liberação de um Fluxo. No superado e no cancelado, o que ficou pendente aparece cancelado, como na tela da Entrega. */
export function passosDoFluxo(fluxo: FluxoNaLista, liberacao: string | null | undefined): PassoDoFluxo[] {
  const encerrado = fluxo.estado === 'superado' || fluxo.cancelado;
  const passos = fluxo.etapas.map(({ etapa, estado }) => ({
    etapa,
    nome: nomeDaEtapa(etapa),
    ...rotuloDaEtapa(encerrado && ETAPAS_PENDENTES.includes(estado) ? 'cancelada' : estado),
  }));
  if (!liberacao) return passos;
  const rotulo = encerrado ? rotuloDaEtapa('cancelada') : (LIBERACAO[liberacao] ?? rotuloDaEtapa(liberacao));
  return [...passos, { etapa: 'liberacao', nome: 'Liberação', ...rotulo }];
}
