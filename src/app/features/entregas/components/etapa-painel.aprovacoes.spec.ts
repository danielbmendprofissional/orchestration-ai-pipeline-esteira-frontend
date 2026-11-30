import { TestBed } from '@angular/core/testing';
import type { EntregaEtapa, EntregaFluxo } from '../entregas.tipos';
import { EtapaPainelComponent } from './etapa-painel.component';

const etapa = (nome: string, estado: string, extra: Partial<EntregaEtapa> = {}): EntregaEtapa => ({
  etapa: nome, estado, codigoFalha: null, pulada: null, pipelineUrl: null, atualizadaEm: '2026-11-28T10:00:00Z', ...extra,
});
const TUDO = { podeAprovar: true, podeReprovar: true, podeConfirmarProducao: true, podeUsarAtalho: true, seraAutoaprovacao: false };
const NADA = { podeAprovar: false, podeReprovar: false, podeConfirmarProducao: false, podeUsarAtalho: false, seraAutoaprovacao: false };
const fluxo = (permissoes: EntregaFluxo['permissoes']): EntregaFluxo => ({
  id: 'f1', projeto: { id: 'p1', nome: 'valuto-api' }, tipoMudanca: 'feature', sha: 'abc1234', fatias: [], etapas: [], permissoes,
});

describe('[E3] EtapaPainelComponent (aprovações)', () => {
  const montar = (e: EntregaEtapa, permissoes: EntregaFluxo['permissoes'], extra: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(EtapaPainelComponent);
    fixture.componentRef.setInput('etapa', e);
    fixture.componentRef.setInput('fluxo', fluxo(permissoes));
    fixture.componentRef.setInput('acoesHabilitadas', true);
    for (const [k, v] of Object.entries(extra)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return fixture;
  };
  type Fx = ReturnType<typeof montar>;
  const q = (fx: Fx, id: string) => (fx.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const btn = (fx: Fx, id: string) => q(fx, id) as HTMLButtonElement | null;
  const digitar = (fx: Fx, valor: string) => {
    const campo = q(fx, 'motivo-da-decisao') as HTMLTextAreaElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fx.detectChanges();
  };

  it('QA aguardando com permissão: Aprovar QA e Reprovar habilitados, sem Confirmar produção', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), TUDO);
    expect(btn(fx, 'aprovar')!.textContent).toContain('Aprovar QA');
    expect(btn(fx, 'aprovar')!.disabled).toBe(false);
    expect(btn(fx, 'reprovar')!.disabled).toBe(false);
    expect(btn(fx, 'confirmar-producao')).toBeNull();
  });

  it('HML aguardando: o botão diz Aprovar HML e emite o motivo nulo', () => {
    const fx = montar(etapa('hml', 'aguardando-aprovacao'), TUDO);
    const emitidos: (string | null)[] = [];
    fx.componentInstance.aprovar.subscribe((m: string | null) => emitidos.push(m));
    expect(btn(fx, 'aprovar')!.textContent).toContain('Aprovar HML');
    btn(fx, 'aprovar')!.click();
    expect(emitidos).toEqual([null]);
  });

  it('sem permissão, os botões ficam desativados e o title diz o papel e a regra de quem abriu', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), NADA);
    for (const id of ['aprovar', 'reprovar']) {
      expect(btn(fx, id)!.disabled).toBe(true);
      expect(btn(fx, id)!.getAttribute('title')).toMatch(/Aprovador técnico/);
      expect(btn(fx, id)!.getAttribute('title')).toMatch(/quem abriu/i);
    }
  });

  it('com permissão, o title não existe', () => {
    expect(btn(montar(etapa('qa', 'aguardando-aprovacao'), TUDO), 'aprovar')!.hasAttribute('title')).toBe(false);
  });

  it('Aprovar habilitado e Reprovar desativado (permissões independentes)', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), { ...TUDO, podeReprovar: false });
    expect(btn(fx, 'aprovar')!.disabled).toBe(false);
    expect(btn(fx, 'reprovar')!.disabled).toBe(true);
  });

  it('Reprovar emite o pedido de abrir a gaveta', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), TUDO);
    let abriu = 0;
    fx.componentInstance.abrirReprovar.subscribe(() => abriu++);
    btn(fx, 'reprovar')!.click();
    expect(abriu).toBe(1);
  });

  it('PRD aguardando o Publicador: Confirmar produção; sem permissão, desativado com o papel no title', () => {
    const fx = montar(etapa('prd', 'aguardando-aprovacao'), TUDO);
    expect(btn(fx, 'confirmar-producao')!.textContent).toContain('Confirmar produção');
    expect(btn(fx, 'confirmar-producao')!.disabled).toBe(false);
    expect(btn(fx, 'aprovar')).toBeNull();
    const sem = montar(etapa('prd', 'aguardando-aprovacao'), NADA);
    expect(btn(sem, 'confirmar-producao')!.disabled).toBe(true);
    expect(btn(sem, 'confirmar-producao')!.getAttribute('title')).toMatch(/Publicador/);
    expect(btn(sem, 'confirmar-producao')!.getAttribute('title')).toMatch(/quem abriu/i);
  });

  it('PRD já confirmada: sem botão e mostra a confirmação', () => {
    const fx = montar(etapa('prd', 'aguardando-aprovacao', { confirmadaEm: '2026-11-28T11:00:00Z' }), TUDO);
    expect(btn(fx, 'confirmar-producao')).toBeNull();
    expect(q(fx, 'confirmada')!.textContent).toContain('Produção confirmada');
  });

  it('Etapa que não está aguardando aprovação não tem botão de decisão', () => {
    for (const estado of ['executando', 'concluido', 'bloqueada', 'nao-iniciado']) {
      const fx = montar(etapa('qa', estado), TUDO);
      expect(q(fx, 'acoes-da-decisao'), estado).toBeNull();
    }
  });

  it('flag E3 desligada oculta os botões', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), TUDO, { acoesHabilitadas: false });
    expect(q(fx, 'acoes-da-decisao')).toBeNull();
  });

  it('sem `permissoes` na resposta, nada habilitado (o front nunca decide sozinho)', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), undefined);
    expect(btn(fx, 'aprovar')!.disabled).toBe(true);
  });

  it('seraAutoaprovacao: pill, motivo obrigatório (10+) na aprovação e emite o motivo aparado', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), { ...TUDO, seraAutoaprovacao: true });
    const emitidos: (string | null)[] = [];
    fx.componentInstance.aprovar.subscribe((m: string | null) => emitidos.push(m));
    expect(q(fx, 'pill-autoaprovacao')!.textContent).toContain('autoaprovação');
    expect(btn(fx, 'aprovar')!.disabled).toBe(true);
    expect(btn(fx, 'aprovar')!.getAttribute('title')).toMatch(/motivo/i);
    digitar(fx, 'curto');
    expect(btn(fx, 'aprovar')!.disabled).toBe(true);
    digitar(fx, '  Único aprovador disponível hoje.  ');
    expect(btn(fx, 'aprovar')!.disabled).toBe(false);
    btn(fx, 'aprovar')!.click();
    expect(emitidos).toEqual(['Único aprovador disponível hoje.']);
  });

  it('seraAutoaprovacao na produção: motivo obrigatório também para confirmar', () => {
    const fx = montar(etapa('prd', 'aguardando-aprovacao'), { ...TUDO, seraAutoaprovacao: true });
    expect(btn(fx, 'confirmar-producao')!.disabled).toBe(true);
    digitar(fx, 'Publicação combinada com o time.');
    expect(btn(fx, 'confirmar-producao')!.disabled).toBe(false);
  });

  it('sem autoaprovação não há pill nem campo de motivo', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), TUDO);
    expect(q(fx, 'pill-autoaprovacao')).toBeNull();
    expect(q(fx, 'motivo-da-decisao')).toBeNull();
  });

  it('decidindo desativa os botões; o erro da API aparece com a mensagem', () => {
    const fx = montar(etapa('qa', 'aguardando-aprovacao'), TUDO, { decidindo: true, erroDaDecisao: 'A Etapa mudou de estado; recarregue e tente de novo.' });
    expect(btn(fx, 'aprovar')!.disabled).toBe(true);
    expect(q(fx, 'erro-da-decisao')!.getAttribute('role')).toBe('alert');
    expect(q(fx, 'erro-da-decisao')!.textContent).toContain('A Etapa mudou de estado');
  });

  it('Etapa reprovada: quem decidiu e o motivo, com o texto escapado', () => {
    const fx = montar(
      etapa('qa', 'reprovada', { decididaPor: 'Bia <b>Souza</b>', decididaEm: '2026-11-28T11:00:00Z', motivoDaDecisao: 'Regressão no extrato <script>x</script>' }),
      NADA,
    );
    const el = q(fx, 'reprovada')!;
    expect(el.textContent).toContain('Reprovada por Bia <b>Souza</b>');
    expect(el.textContent).toContain('Regressão no extrato <script>x</script>');
    expect(el.querySelector('b, script')).toBeNull();
    expect(q(fx, 'acoes-da-decisao')).toBeNull();
  });

  it('Etapa pulada: quem ordenou e o motivo', () => {
    const fx = montar(etapa('hml', 'pulada', { pulada: { por: 'Carla Mendes', motivo: 'falha urgente em produção' } }), NADA);
    expect(q(fx, 'pulada')!.textContent).toContain('Carla Mendes');
    expect(q(fx, 'pulada')!.textContent).toContain('falha urgente em produção');
  });

  it('Etapa decidida mostra quem aprovou e a pill de autoaprovação quando foi do MOR', () => {
    const fx = montar(etapa('qa', 'concluido', { decididaPor: 'Daniel', autoaprovacao: true, motivoDaDecisao: 'Sem outro aprovador.' }), NADA);
    expect(q(fx, 'decisao')!.textContent).toContain('Daniel');
    expect(q(fx, 'decisao')!.textContent).toContain('Sem outro aprovador.');
    expect(q(fx, 'pill-autoaprovacao-feita')!.textContent).toContain('autoaprovação');
  });
});
