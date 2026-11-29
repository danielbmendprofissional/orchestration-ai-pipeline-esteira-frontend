import {
  GRUPOS, TIPOS, acoesDaExcecao, atalhosDePrazo, avaliarPedido, dataEmDias, diasAte, estadoDaExcecao, linkDaAuditoria, linkDaEtapa,
  rotuloDoAmbiente, textoDaValidade,
} from './excecoes.apresentacao';
import type { Excecao, PermissoesDaAplicacao } from './excecoes.tipos';

// 28/11/2026, meio-dia local.
const HOJE = new Date(2026, 10, 28, 12, 0, 0);

const exc = (extra: Partial<Excecao> = {}): Excecao => ({
  id: 'x1', aplicacaoId: 'a1', aplicacaoNome: 'Valuto', chaveDoTipo: 'opengrep:sqli', achadoTitulo: 'SQL montado', achadoFonte: 'Opengrep',
  achadoRegraId: 'csharp.sqli', achadoSeveridade: 'alta', tipo: 'falso-positivo', ambientes: ['qa', 'hml'], validaAte: '2027-01-20', motivo: 'm',
  estado: 'ativa', vencida: false, vencendo: false, origem: 'pedido', pedidaPorNome: 'Carla', pedidaEm: '2026-11-01T10:00:00Z', autoaprovacao: false, ...extra,
});
const perm = (extra: Partial<PermissoesDaAplicacao> = {}): PermissoesDaAplicacao => ({
  podeEditar: false, podeEditarCadastro: false, podeEditarPolitica: false, podeGerenciarPapeis: false, podeEditarTetoCusto: false,
  podePedirExcecao: true, podeDecidirExcecao: false, podeAceitarExcecaoEmLote: false, ...extra,
});
const eu = (extra = {}) => ({ nome: 'Bruno', perfis: [] as string[], ...extra });
const NADA = { aprovar: false, reprovar: false, cancelar: false, revogar: false, renovar: false, autoaprovacao: false };

describe('[E2b] apresentação das Exceções', () => {
  it('as abas seguem a ordem do protótipo e usam os grupos da API', () => {
    expect(GRUPOS.map((g) => [g.id, g.rotulo])).toEqual([
      ['pendentes', 'Aguardando aprovação'], ['ativas', 'Ativas'], ['vencendo', 'Vencendo'], ['vencidas', 'Vencidas'], ['encerradas', 'Encerradas'], ['todas', 'Todas'],
    ]);
  });

  it('o prazo máximo é 180 dias para falso positivo e 90 para risco aceito', () => {
    expect(TIPOS.map((t) => [t.id, t.maxDias])).toEqual([['falso-positivo', 180], ['risco-aceito', 90]]);
  });

  it('diasAte conta dias de calendário a partir de hoje, ignorando a hora', () => {
    expect(diasAte('2026-11-28', HOJE)).toBe(0);
    expect(diasAte('2026-11-29', new Date(2026, 10, 28, 23, 59))).toBe(1);
    expect(diasAte('2026-11-20', HOJE)).toBe(-8);
    expect(diasAte('2027-02-26', HOJE)).toBe(90);
  });

  it('dataEmDias devolve yyyy-MM-dd local', () => {
    expect(dataEmDias(30, HOJE)).toBe('2026-12-28');
    expect(dataEmDias(180, HOJE)).toBe('2027-05-27');
  });

  it('o estado sempre tem ícone e texto: pendente, ativa, vencendo, vencida e os encerrados', () => {
    expect(estadoDaExcecao(exc({ estado: 'pendente' }), HOJE)).toMatchObject({ texto: 'Aguardando aprovação', icone: 'lucideClock' });
    expect(estadoDaExcecao(exc(), HOJE)).toMatchObject({ texto: 'Ativa', icone: 'lucideCircleCheck', tom: 'verde' });
    expect(estadoDaExcecao(exc({ vencendo: true, validaAte: '2026-12-02' }), HOJE)).toMatchObject({ texto: 'Vence em 4 dias', icone: 'lucideTriangleAlert' });
    expect(estadoDaExcecao(exc({ vencendo: true, validaAte: '2026-11-29' }), HOJE).texto).toBe('Vence em 1 dia');
    expect(estadoDaExcecao(exc({ vencida: true }), HOJE)).toMatchObject({ texto: 'Vencida · bloqueia de novo', icone: 'lucideCircleX', tom: 'vermelho' });
    for (const [estado, texto] of [['reprovada', 'Reprovada'], ['revogada', 'Revogada'], ['cancelada', 'Cancelada']]) {
      expect(estadoDaExcecao(exc({ estado }), HOJE)).toMatchObject({ texto, icone: 'lucideCircleX', tom: 'neutro' });
    }
    expect(estadoDaExcecao(exc({ estado: 'estranho' }), HOJE)).toMatchObject({ texto: 'estranho', icone: 'lucideCircleHelp' });
  });

  it('a validade diz até quando, há quanto tempo venceu e some nas encerradas', () => {
    expect(textoDaValidade(exc(), HOJE).texto).toBe('até 20/01/2027');
    expect(textoDaValidade(exc({ estado: 'pendente' }), HOJE).texto).toBe('pedida até 20/01/2027');
    expect(textoDaValidade(exc({ vencida: true, validaAte: '2026-11-26' }), HOJE)).toEqual({ texto: 'venceu há 2 dias', tom: 'vermelho' });
    expect(textoDaValidade(exc({ vencida: true, validaAte: '2026-11-27' }), HOJE).texto).toBe('venceu há 1 dia');
    expect(textoDaValidade(exc({ estado: 'revogada' }), HOJE).texto).toBe('—');
  });

  it('os Ambientes têm nome curto (producao vira PRD)', () => {
    expect(['qa', 'hml', 'producao', 'x'].map(rotuloDoAmbiente)).toEqual(['QA', 'HML', 'PRD', 'x']);
  });

  describe('ações por papel e estado (o que o papel não pode não existe)', () => {
    it('pendente de outra pessoa: o aprovador aprova e reprova; quem só pede não vê nada', () => {
      const pendente = exc({ estado: 'pendente' });
      expect(acoesDaExcecao(pendente, perm({ podeDecidirExcecao: true }), eu())).toEqual({ ...NADA, aprovar: true, reprovar: true });
      expect(acoesDaExcecao(pendente, perm(), eu())).toEqual(NADA);
    });

    it('quem pediu cancela; só o MOR aprova a própria, e com motivo (autoaprovação)', () => {
      const minha = exc({ estado: 'pendente', pedidaPorNome: 'Bruno' });
      expect(acoesDaExcecao(minha, perm({ podeDecidirExcecao: true }), eu())).toEqual({ ...NADA, cancelar: true });
      expect(acoesDaExcecao(minha, perm({ podeDecidirExcecao: true }), eu({ perfis: ['mor'] }))).toEqual({
        ...NADA, cancelar: true, aprovar: true, reprovar: true, autoaprovacao: true,
      });
    });

    it('ativa: revoga quem decide, renova quem pede; vencida só renova; encerrada não tem ação', () => {
      expect(acoesDaExcecao(exc(), perm({ podeDecidirExcecao: true }), eu())).toEqual({ ...NADA, revogar: true, renovar: true });
      expect(acoesDaExcecao(exc(), perm(), eu())).toEqual({ ...NADA, renovar: true });
      expect(acoesDaExcecao(exc({ vencida: true }), perm({ podeDecidirExcecao: true }), eu())).toEqual({ ...NADA, renovar: true });
      expect(acoesDaExcecao(exc({ estado: 'reprovada' }), perm({ podeDecidirExcecao: true }), eu({ perfis: ['mor'] }))).toEqual(NADA);
    });

    it('sem as permissões da Aplicação (ainda não lidas) só quem pediu cancela', () => {
      expect(acoesDaExcecao(exc({ estado: 'pendente', pedidaPorNome: 'Bruno' }), null, eu())).toEqual({ ...NADA, cancelar: true });
      expect(acoesDaExcecao(exc({ estado: 'pendente' }), null, eu({ perfis: ['mor'] }))).toEqual(NADA);
    });
  });

  describe('validação do pedido', () => {
    const base = { tipo: 'falso-positivo', ambientes: ['qa'], validaAte: '2026-12-28', motivo: 'x'.repeat(20) };

    it('atalhos de prazo: 30, 90 e 180 para falso positivo; 30 e 90 para risco aceito', () => {
      expect(atalhosDePrazo('falso-positivo')).toEqual([30, 90, 180]);
      expect(atalhosDePrazo('risco-aceito')).toEqual([30, 90]);
    });

    it('pedido válido não falta nada e avisa quando vence', () => {
      expect(avaliarPedido(base, HOJE)).toEqual({ faltam: [], erroDaData: '', avisoDaData: 'vence em 30 dias; depois disso o achado volta a bloquear', faltamNoMotivo: 0 });
    });

    it('diz o que falta, na ordem: Ambiente, validade, motivo', () => {
      const r = avaliarPedido({ tipo: 'risco-aceito', ambientes: [], validaAte: '2027-03-30', motivo: 'curto' }, HOJE);
      expect(r.faltam).toEqual(['marque ao menos um ambiente', 'ajuste a validade', 'escreva o motivo']);
      expect(r.erroDaData).toBe('Risco aceito: no máximo 90 dias (até 26/02/2027)');
      expect(r.faltamNoMotivo).toBe(15);
    });

    it('data vazia, de hoje ou do passado é recusada; 180 dias de falso positivo ainda vale', () => {
      expect(avaliarPedido({ ...base, validaAte: '' }, HOJE).erroDaData).toBe('Escolha a data');
      expect(avaliarPedido({ ...base, validaAte: '2026-11-28' }, HOJE).erroDaData).toBe('Precisa ser depois de hoje');
      expect(avaliarPedido({ ...base, validaAte: '2027-05-27' }, HOJE).erroDaData).toBe('');
      expect(avaliarPedido({ ...base, validaAte: '2027-05-28' }, HOJE).erroDaData).toContain('no máximo 180 dias');
    });

    it('o motivo conta sem os espaços das pontas', () => {
      expect(avaliarPedido({ ...base, motivo: `  ${'x'.repeat(19)}  ` }, HOJE).faltamNoMotivo).toBe(1);
    });
  });

  it('os links levam à Entrega da Etapa e ao histórico filtrado na Auditoria', () => {
    expect(linkDaEtapa({ entregaId: 'e1', fluxoId: 'f1', etapa: 'qa' })).toEqual(['/entregas', 'e1']);
    expect(linkDaAuditoria(exc())).toEqual({ rota: ['/auditoria'], query: { app: 'a1', cat: 'excecao', objeto: 'opengrep:sqli', periodo: 'tudo' } });
  });
});
