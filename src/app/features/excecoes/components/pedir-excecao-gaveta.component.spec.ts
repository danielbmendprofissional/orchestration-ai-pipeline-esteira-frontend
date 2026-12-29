import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { AchadoParaPedido, PedidoDeExcecao } from '../excecoes.tipos';
import { PedirExcecaoGavetaComponent } from './pedir-excecao-gaveta.component';

const HOJE = new Date(2026, 10, 28, 12, 0, 0);

const achado = (extra: Partial<AchadoParaPedido> = {}): AchadoParaPedido => ({
  aplicacaoId: 'a1', aplicacaoNome: 'Valuto', chaveDoTipo: 'opengrep:upload', titulo: 'Upload sem validação de tipo de arquivo', fonte: 'Opengrep',
  regraId: 'csharp.web.unrestricted-upload', severidade: 'alta', entregaId: 'e1', fluxoId: 'f1', ...extra,
});
const MOTIVO = 'O arquivo é validado no gateway antes de chegar aqui.';

describe('[E2b] PedirExcecaoGavetaComponent', () => {
  let fixture: ComponentFixture<PedirExcecaoGavetaComponent>;
  const enviar = vi.fn<(p: PedidoDeExcecao) => void>();
  const cancelar = vi.fn<() => void>();

  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PedirExcecaoGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, achado: achado(), enviando: false, erro: null, hoje: HOJE, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.enviar.subscribe((p) => enviar(p));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const painel = () => document.querySelector<HTMLElement>('[data-testid="pedido"]')!;
  const q = <T extends HTMLElement>(sel: string) => painel().querySelector<T>(sel)!;
  const botaoEnviar = () => q<HTMLButtonElement>('[data-testid="enviar"]');
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  const digitarMotivo = async (texto: string) => {
    const campo = q<HTMLTextAreaElement>('[data-testid="motivo"]');
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  const escolherData = async (iso: string) => {
    const campo = q<HTMLInputElement>('[data-testid="validade"]');
    campo.value = iso;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  const tipo = async (valor: string) => {
    const radio = q<HTMLInputElement>(`[data-testid="tipo-${valor}"]`);
    radio.click();
    await atualizar();
  };

  beforeEach(() => { enviar.mockClear(); cancelar.mockClear(); });
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('mostra o Achado e a regra, a Aplicação, o tipo com o prazo máximo e aviso de que continua bloqueando', async () => {
    await montar();

    expect(painel().closest('[role="dialog"]')).not.toBeNull();
    const t = painel().textContent!.replace(/\s+/g, ' ');
    expect(t).toContain('Upload sem validação de tipo de arquivo');
    expect(t).toContain('Opengrep');
    expect(t).toContain('csharp.web.unrestricted-upload');
    expect(t).toContain('Valuto');
    expect(t).toContain('Falso positivo');
    expect(t).toContain('até 180 dias');
    expect(t).toContain('Risco aceito');
    expect(t).toContain('até 90 dias');
    expect(t).toContain('Até ser aprovada por outra pessoa, o achado continua bloqueando.');
  });

  it('"Vale em" tem QA, HML e PRD (Review desabilitado), todos marcados para falso positivo', async () => {
    await montar();

    const caixas = Array.from(painel().querySelectorAll<HTMLInputElement>('[data-testid="ambiente"]'));
    expect(caixas.map((c) => c.value)).toEqual(['qa', 'hml', 'producao']);
    expect(caixas.map((c) => c.checked)).toEqual([true, true, true]);
    expect(painel().querySelector<HTMLInputElement>('input[type="checkbox"]:disabled')!.closest('label')!.textContent).toContain('Review');
  });

  it('a validade começa em 90 dias (falso positivo) e avisa quando vence', async () => {
    await montar();

    expect(q<HTMLInputElement>('[data-testid="validade"]').value).toBe('2027-02-26');
    expect(q('[data-testid="validade-aviso"]').textContent).toContain('vence em 90 dias; depois disso o achado volta a bloquear');
  });

  it('atalhos 30/90/180 acertam a data; risco aceito só tem 30 e 90', async () => {
    await montar();
    const atalhos = () => Array.from(painel().querySelectorAll<HTMLButtonElement>('[data-testid="atalho"]'));

    expect(atalhos().map((b) => b.textContent!.trim())).toEqual(['30 dias', '90 dias', '180 dias']);
    atalhos()[2].click();
    await atualizar();
    expect(q<HTMLInputElement>('[data-testid="validade"]').value).toBe('2027-05-27');

    await tipo('risco-aceito');
    expect(atalhos().map((b) => b.textContent!.trim())).toEqual(['30 dias', '90 dias']);
    atalhos()[0].click();
    await atualizar();
    expect(q<HTMLInputElement>('[data-testid="validade"]').value).toBe('2026-12-28');
  });

  it('trocar para risco aceito volta a validade para 30 dias e desmarca PRD', async () => {
    await montar();

    await tipo('risco-aceito');

    expect(q<HTMLInputElement>('[data-testid="validade"]').value).toBe('2026-12-28');
    expect(Array.from(painel().querySelectorAll<HTMLInputElement>('[data-testid="ambiente"]')).map((c) => c.checked)).toEqual([true, true, false]);
  });

  it('validade acima do prazo do tipo é recusada com a explicação', async () => {
    await montar();
    await tipo('risco-aceito');

    await escolherData('2027-03-30');

    expect(q('[data-testid="validade-erro"]').textContent).toContain('Risco aceito: no máximo 90 dias (até 26/02/2027)');
    expect(painel().querySelector('[data-testid="validade-aviso"]')).toBeNull();
  });

  it('o contador do motivo diz quantos caracteres faltam (mínimo 20)', async () => {
    await montar();
    expect(q('[data-testid="motivo-contador"]').textContent).toContain('20 caracteres a mais, no mínimo');

    await digitarMotivo('curto');
    expect(q('[data-testid="motivo-contador"]').textContent).toContain('15 caracteres a mais, no mínimo');

    await digitarMotivo(MOTIVO);
    expect(q('[data-testid="motivo-contador"]').textContent).not.toContain('a mais');
  });

  it('o botão desabilitado diz o que falta', async () => {
    await montar();
    expect(botaoEnviar().disabled).toBe(true);
    expect(botaoEnviar().getAttribute('title')).toBe('Falta: escreva o motivo');

    for (const caixa of Array.from(painel().querySelectorAll<HTMLInputElement>('[data-testid="ambiente"]'))) { caixa.click(); }
    await atualizar();
    expect(botaoEnviar().getAttribute('title')).toBe('Falta: marque ao menos um ambiente; escreva o motivo');

    await digitarMotivo(MOTIVO);
    expect(botaoEnviar().getAttribute('title')).toBe('Falta: marque ao menos um ambiente');
  });

  it('com tudo certo envia o pedido no formato do contrato, com o motivo aparado', async () => {
    await montar();
    await digitarMotivo(`  ${MOTIVO}  `);
    expect(botaoEnviar().disabled).toBe(false);
    expect(botaoEnviar().getAttribute('title')).toBeNull();

    botaoEnviar().click();

    expect(enviar).toHaveBeenCalledWith({
      aplicacaoId: 'a1', entregaId: 'e1', fluxoId: 'f1', achado: { chaveDoTipo: 'opengrep:upload' }, tipo: 'falso-positivo',
      ambientes: ['qa', 'hml', 'producao'], validaAte: '2027-02-26', motivo: MOTIVO, renovaId: null,
    });
  });

  it('pedido sem origem (Entrega) manda os identificadores nulos', async () => {
    await montar({ achado: achado({ entregaId: null, fluxoId: undefined }) });
    await digitarMotivo(MOTIVO);

    botaoEnviar().click();

    expect(enviar.mock.calls[0][0]).toMatchObject({ entregaId: null, fluxoId: null });
  });

  it('renovação já vem com o tipo e os Ambientes da Exceção, prazo de até 90 dias e o renovaId', async () => {
    await montar({ achado: achado({ renova: { id: 'x0', tipo: 'risco-aceito', ambientes: ['hml'] } }) });

    expect(painel().textContent).toContain('renovação');
    expect(q<HTMLInputElement>('[data-testid="tipo-risco-aceito"]').checked).toBe(true);
    expect(Array.from(painel().querySelectorAll<HTMLInputElement>('[data-testid="ambiente"]')).map((c) => c.checked)).toEqual([false, true, false]);
    expect(q<HTMLInputElement>('[data-testid="validade"]').value).toBe('2027-02-26');

    await digitarMotivo(MOTIVO);
    botaoEnviar().click();
    expect(enviar.mock.calls[0][0]).toMatchObject({ renovaId: 'x0', tipo: 'risco-aceito', ambientes: ['hml'] });
  });

  it('enviando: o botão fica desabilitado e diz que está enviando; não envia de novo', async () => {
    await montar({ enviando: true });
    await digitarMotivo(MOTIVO);

    expect(botaoEnviar().disabled).toBe(true);
    expect(botaoEnviar().textContent).toContain('Enviando');
  });

  it('erro do envio aparece na gaveta, em português; pedido pendente repetido tem texto próprio', async () => {
    await montar({ erro: 'excecao.pedido-pendente-existe' });
    expect(q('[role="alert"]').textContent).toContain('Já existe um pedido pendente para este tipo de achado nesta aplicação');

    await montar({ erro: 'excecao.outro' });
    expect(q('[role="alert"]').textContent).toContain('Não foi possível enviar o pedido');
  });

  it('Cancelar e o X emitem cancelar', async () => {
    await montar();

    q<HTMLButtonElement>('[data-testid="cancelar"]').click();
    q<HTMLButtonElement>('[data-testid="pedido-fechar"]').click();

    expect(cancelar).toHaveBeenCalledTimes(2);
  });

  it('o título do Achado é texto, nunca HTML', async () => {
    await montar({ achado: achado({ titulo: '<script>alert(1)</script>', regraId: '<b>r</b>' }) });

    expect(painel().querySelector('script, b')).toBeNull();
    expect(painel().textContent).toContain('<script>alert(1)</script>');
  });

  it('abrir de novo com outro Achado zera o formulário', async () => {
    await montar();
    await digitarMotivo(MOTIVO);
    await tipo('risco-aceito');

    fixture.componentRef.setInput('achado', achado({ chaveDoTipo: 'outro' }));
    await atualizar();

    expect(q<HTMLTextAreaElement>('[data-testid="motivo"]').value).toBe('');
    expect(q<HTMLInputElement>('[data-testid="tipo-falso-positivo"]').checked).toBe(true);
  });
});
