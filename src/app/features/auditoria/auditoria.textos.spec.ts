import { codigoDoObjeto, fraseDaAcao, resumoLegivel, rotuloDoCampo, valorLegivel } from './auditoria.textos';

const objeto = (entidade: string, codigo: string) => ({ entidade, codigo, nome: null, entidadeId: 'x' });

describe('[X1] textos da Auditoria', () => {
  it('Tarefa do bot sem jargão e sem repetir o nome da entidade', () => {
    expect(codigoDoObjeto(objeto('AcaoBot', 'AcaoBot'))).toBeNull();
    expect(fraseDaAcao('alterou a Ação do bot', objeto('AcaoBot', 'AcaoBot'))).toBe('atualizou uma tarefa do bot');
    expect(fraseDaAcao('criou a Ação do bot', objeto('AcaoBot', 'V4'))).toBe('pediu uma tarefa ao bot na Fatia');
  });

  it('SHA e identificador curtos; ambiente por extenso', () => {
    expect(codigoDoObjeto(objeto('Fluxo', '9f2c41a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6'))).toBe('9f2c41a0');
    expect(codigoDoObjeto(objeto('Entrega', '019a0000-0000-7000-8000-0000000000e1'))).toBe('019a0000');
    expect(codigoDoObjeto(objeto('EtapaFluxo', 'qa'))).toBe('QA');
    expect(fraseDaAcao('saiu da fila', objeto('Fluxo', 'hml'))).toBe('tirou o Fluxo da fila de');
  });

  it('nomes de campo e valores em pt-BR', () => {
    expect(resumoLegivel('fatia, motivo, autoaprovacao e mais 1')).toBe('Fatia, Motivo, Autoaprovação e mais 1');
    expect(resumoLegivel('acao, shaAlvo, contractIgnorado')).toBe('Ação, SHA alvo, Contract ignorado');
    expect(rotuloDoCampo('politicas[0].critica')).toBe('Política 1 · Críticas (máx. sem Exceção)');
    expect(rotuloDoCampo('configuracao.KUBE_CONTEXT')).toBe('Configuração · KUBE_CONTEXT');
    expect(valorLegivel('estado', 'aguardando-aprovacao')).toBe('Aguardando aprovação');
    expect(valorLegivel('autoaprovacao', 'false')).toBe('Não');
    expect(valorLegivel('nome', 'Valuto')).toBe('Valuto');
  });
});
