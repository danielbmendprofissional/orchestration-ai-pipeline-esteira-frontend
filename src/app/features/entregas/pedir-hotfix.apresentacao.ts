export type ExecutorDoHotfix = 'agente' | 'humano';

/** PATCH soma 1 no Z. Sem versão em produção (ou ilegível) não há patch a prever: `null`. */
export function versaoDoPatch(emProducao: string | null): string | null {
  const partes = (emProducao ?? '').split('.').map((p) => Number(p));
  if (partes.length !== 3 || !partes.every((n) => Number.isInteger(n) && n >= 0)) return null;
  return `${partes[0]}.${partes[1]}.${partes[2] + 1}`;
}

/** Frase para colar no Claude Code (ADR-0027): não há comando próprio nesta fatia (`/hotfix` é a issue ai-base#1). */
export function fraseParaOAgente(issue: number, aplicacao: string, linkIssue: string | null): string {
  const onde = linkIssue ? ` (${linkIssue})` : '';
  return (
    `Implemente a issue #${issue}${onde} como hotfix, no workspace da Aplicação ${aplicacao}. ` +
    `Crie a branch hotfix/${issue} a partir da main, implemente com TDD, passe pelo /code-review e abra a MR citando a issue #${issue}. ` +
    'Não mergeie a MR.'
  );
}

export interface PassoDoHotfix {
  icone: string;
  texto: string;
}

/** Próximos passos do pedido registrado; "quem pediu não aprova" vale nos dois caminhos (ADR-0027). */
export function passosDoHotfix(executor: ExecutorDoHotfix): PassoDoHotfix[] {
  const comum: PassoDoHotfix[] = [
    { icone: 'lucideUserCheck', texto: 'O Aprovador técnico aprova a MR na Esteira (quem pediu não aprova, exceto o MOR, como autoaprovação).' },
    { icone: 'lucideLayers', texto: 'Com a MR na main, um Membro abre a Entrega do hotfix.' },
  ];
  return executor === 'agente'
    ? [{ icone: 'lucidePlay', texto: 'Peça ao agente, numa sessão do Claude Code na raiz do workspace, que implemente a issue como hotfix. Ele cria a branch hotfix/*, implementa e abre a MR. Ele não mergeia.' }, ...comum]
    : [{ icone: 'lucideCode', texto: 'Crie a branch hotfix/* a partir da main, escreva a correção e abra a MR citando a issue.' }, ...comum];
}

const MENSAGENS: Record<string, string> = {
  'hotfix.executor-invalido': 'Escolha quem executa a correção: o agente ou você.',
  'hotfix.projeto-invalido': 'O Projeto não pertence à Aplicação ou está inativo. Escolha outro.',
  'hotfix.conflito': 'Outro pedido de hotfix foi gravado ao mesmo tempo. Tente de novo.',
  'hotfix.motivo-invalido': 'Informe o motivo do hotfix.',
};

/** Mensagem do pedido pelo `code` da API (nunca pelo status). */
export const mensagemDoPedidoDeHotfix = (codigo: string | null): string => (codigo && MENSAGENS[codigo]) || 'Não foi possível pedir o hotfix. Tente de novo.';
