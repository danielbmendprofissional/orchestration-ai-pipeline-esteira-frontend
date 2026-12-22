import { routes } from '../app.routes';
import { itensDeMenu } from './menu';

// Spec entrega/04-excecoes: o item "Exceções" é visível a quem tem papel em alguma Aplicação ou é MOR, que é o `podeVer` da A1b (aplicacoes/03).
describe('[X7] menu real: Exceções por papel', () => {
  const rotulos = (ligadas: string[], podeVer: boolean) =>
    itensDeMenu(routes, [], (c) => ligadas.includes(c), () => podeVer).map((i) => i.rotulo);

  it('sem papel em nenhuma Aplicação (podeVer falso) não mostra Exceções', () => {
    expect(rotulos(['E2b', 'A1b'], false)).not.toContain('Exceções');
  });

  it('com papel ou MOR (podeVer verdadeiro) mostra Exceções', () => {
    expect(rotulos(['E2b', 'A1b'], true)).toContain('Exceções');
  });

  it('com A1b desligado não filtra o menu por papel', () => {
    expect(rotulos(['E2b'], false)).toContain('Exceções');
  });
});
