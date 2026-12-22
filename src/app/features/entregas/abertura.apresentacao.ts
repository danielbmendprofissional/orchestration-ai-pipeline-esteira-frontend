/** Regras de exibição da Abertura (E1a), sem Angular: versão prevista e ordem dos Fluxos (ADR-0023). */

/** minor soma 1 no Y e zera o Z; major soma 1 no X e zera Y e Z. Sem versão em produção (ou ilegível) a primeira é 1.0.0, minor ou major (VersaoPublicada.Proxima). */
export function versaoPrevista(emProducao: string | null, major: boolean): string {
  const partes = (emProducao ?? '').split('.').map((p) => Number(p));
  if (!(partes.length >= 2 && partes.every((n) => Number.isInteger(n) && n >= 0))) return '1.0.0';
  const [x, y] = partes;
  return major ? `${x + 1}.0.0` : `${x}.${y + 1}.0`;
}

/** Hotfix (E3c): soma 1 no Z e mantém X e Y; sem versão em produção (ou ilegível) a primeira é 1.0.0 (VersaoPublicada.ProximaPatch). */
export function versaoPatch(emProducao: string | null): string {
  const partes = (emProducao ?? '').split('.').map((p) => Number(p));
  if (partes.length !== 3 || !partes.every((n) => Number.isInteger(n) && n >= 0)) return '1.0.0';
  return `${partes[0]}.${partes[1]}.${partes[2] + 1}`;
}

/**
 * Quem depende de outro Projeto da seleção vem depois (API antes do front); entre os independentes vale a ordem de entrada.
 * Dependência fora da seleção não conta. Ciclo não trava: o que sobra entra na ordem de entrada.
 */
export function ordemDosFluxos<T extends { id: string; dependeDe: readonly string[] }>(projetos: readonly T[]): T[] {
  const ids = new Set(projetos.map((p) => p.id));
  const feitos = new Set<string>();
  const ordem: T[] = [];
  let restantes = [...projetos];
  while (restantes.length) {
    const prontos = restantes.filter((p) => p.dependeDe.every((d) => !ids.has(d) || feitos.has(d) || d === p.id));
    const lote = prontos.length ? prontos : restantes;
    lote.forEach((p) => feitos.add(p.id));
    ordem.push(...lote);
    restantes = restantes.filter((p) => !lote.includes(p));
  }
  return ordem;
}

/** Fatia sem flag vem marcada e travada (ADR-0025): sem X, e a API a exige. Linha de limpeza (`<código>-L`) e Fatia já numa Entrega não travam. */
export function fatiaTravada(f: { codigo: string; flag: boolean; emEntrega: boolean }): boolean {
  return !f.flag && !f.emEntrega && !/-L$/i.test(f.codigo);
}

export interface IssueDaLimpeza { numero: number; link: string | null }
export interface LimpezaDoProjeto { projeto: string; codigo: string; fatia: string; bloqueia: boolean; issue?: IssueDaLimpeza; idadeDias?: number; vencida?: boolean }

/** Item da leitura da Abertura (E8): a `issue` entra só quando a API a traz (sem chave nula). */
export function limpezaDoProjeto(
  projeto: string,
  item: { codigo: string; fatia: string; bloqueia: boolean; issue?: IssueDaLimpeza | null; idadeDias?: number; vencida?: boolean },
): LimpezaDoProjeto {
  const base: LimpezaDoProjeto = { projeto, codigo: item.codigo, fatia: item.fatia, bloqueia: item.bloqueia };
  return {
    ...base,
    ...(item.issue ? { issue: item.issue } : {}),
    ...(item.idadeDias !== undefined ? { idadeDias: item.idadeDias } : {}),
    ...(item.vencida !== undefined ? { vencida: item.vencida } : {}),
  };
}
