const CONTROLE = /[\u0000-\u001f\u007f]/; // eslint-disable-line no-control-regex
const RODADAS_DE_DECODIFICACAO = 3;

/**
 * Só caminho interno da mesma origem vira destino de redirecionamento (ADR-0004; a API confere de novo).
 * Começa com `/`, não com `//` nem `/\`, sem esquema, host nem caractere de controle (o navegador
 * descarta tab e quebra de linha ao interpretar uma URL, então `/\t/host` viraria `//host`).
 * A conferência vale para o valor original e para cada forma decodificada (até 3 rodadas), então
 * `/%2f%2fevil`, `/%5cevil` e codificação dupla também voltam para a raiz; decodificação inválida idem.
 * Passou: devolve o original, sem alteração. Qualquer outra coisa — ou ausente — volta para a raiz.
 */
export function returnUrlSeguro(valor: string | null | undefined): string {
  if (!valor) return '/';
  let atual = valor;
  for (let rodada = 0; rodada <= RODADAS_DE_DECODIFICACAO; rodada++) {
    if (!formaSegura(atual)) return '/';
    if (rodada === RODADAS_DE_DECODIFICACAO) break;
    let decodificado: string;
    try {
      decodificado = decodeURIComponent(atual);
    } catch {
      return '/';
    }
    if (decodificado === atual) break;
    atual = decodificado;
  }
  return valor;
}

function formaSegura(valor: string): boolean {
  if (!valor.startsWith('/')) return false;
  if (valor.startsWith('//') || valor.startsWith('/\\')) return false;
  return !CONTROLE.test(valor);
}

/** Link para um item específico (o do e-mail, o copiado de uma gaveta): tem id no caminho ou `#item=`. */
const DE_UM_ITEM = /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])|#item=/i;

/** Quem entra cai no Início; só o link de um item leva direto a ele. */
export function destinoDepoisDoLogin(valor: string | null | undefined): string {
  const seguro = returnUrlSeguro(valor);
  return DE_UM_ITEM.test(seguro) ? seguro : '/';
}
