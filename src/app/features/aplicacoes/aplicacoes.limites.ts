/** Tamanhos máximos de entrada do cadastro (A1b; a spec fixa, mudar é editar a constante). A API é quem recusa. */
export const LIMITES = {
  nomeAplicacao: 120,
  sigla: 20,
  grupo: 255,
  usuarioPapel: 100,
  nomeDestino: 100,
  chaveDestino: 64,
  valorDestino: 512,
} as const;
