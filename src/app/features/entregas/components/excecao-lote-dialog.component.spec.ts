import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { OrdemDeLote } from '../../excecoes/excecoes.tipos';
import type { TipoDoLote } from '../excecoes-da-entrega.service';
import { ExcecaoLoteDialogComponent } from './excecao-lote-dialog.component';

const HOJE = new Date(2026, 10, 28, 12, 0, 0);
const TIPOS: TipoDoLote[] = [
  { chaveDoTipo: 'zap:A', severidade: 'critica', titulo: 'Injeção <script>alert(1)</script>', regraId: 'CWE-89' },
  { chaveDoTipo: 'zap:B', severidade: 'alta', titulo: 'Cabeçalho ausente', regraId: null },
];
const MOTIVO = 'Risco aceito pela diretoria até a correção do próximo ciclo.';

describe('[E2b] ExcecaoLoteDialogComponent', () => {
  let fixture: ComponentFixture<ExcecaoLoteDialogComponent>;
  const confirmar = vi.fn<(o: OrdemDeLote) => void>();
  const cancelar = vi.fn<() => void>();

  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ExcecaoLoteDialogComponent);
    for (const [k, v] of Object.entries({ aberta: true, tipos: TIPOS, carregando: false, erroDosTipos: false, enviando: false, erro: null, hoje: HOJE, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.confirmar.subscribe((o) => confirmar(o));
    fixture.componentInstance.cancelar.subscribe(() => cancelar());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (id: string, valor: string) => {
    const campo = q<HTMLInputElement>(id);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };

  beforeEach(() => { confirmar.mockClear(); cancelar.mockClear(); });

  it('lista os tipos que serão cobertos, com o texto do Achado escapado', async () => {
    await montar();
    const itens = document.querySelectorAll('[data-testid="lote-tipo"]');
    expect(itens).toHaveLength(2);
    expect(itens[0].textContent).toContain('<script>alert(1)</script>');
    expect(itens[0].querySelector('script')).toBeNull();
    expect(q('lote-resumo').textContent).toContain('2 tipos');
  });

  it('enviar fica desabilitado dizendo o que falta, e habilita com quem ordenou, motivo e validade', async () => {
    await montar();
    expect(q<HTMLButtonElement>('lote-confirmar').disabled).toBe(true);
    expect(q('lote-confirmar').getAttribute('title')).toMatch(/Falta: .*quem ordenou/);
    await digitar('lote-ordenado-por', 'Diretoria de Risco');
    await digitar('lote-motivo', MOTIVO);
    await digitar('lote-validade', '2026-12-28');
    expect(q<HTMLButtonElement>('lote-confirmar').disabled).toBe(false);
  });

  it('o Ambiente da Etapa vem marcado e travado, e a ordem leva os marcados', async () => {
    await montar({ etapa: 'prd' });
    expect(q<HTMLInputElement>('lote-ambiente-producao').checked).toBe(true);
    expect(q<HTMLInputElement>('lote-ambiente-producao').disabled).toBe(true);
    expect(q<HTMLInputElement>('lote-ambiente-qa').checked).toBe(false);
    q<HTMLInputElement>('lote-ambiente-qa').click();
    await digitar('lote-ordenado-por', 'Diretoria');
    await digitar('lote-motivo', MOTIVO);
    await digitar('lote-validade', '2026-12-28');
    q<HTMLButtonElement>('lote-confirmar').click();
    expect(confirmar.mock.calls[0][0].ambientes).toEqual(['qa', 'producao']);
  });

  it('validade além de 90 dias bloqueia e avisa', async () => {
    await montar();
    await digitar('lote-ordenado-por', 'Diretoria');
    await digitar('lote-motivo', MOTIVO);
    await digitar('lote-validade', '2027-03-15');
    expect(q<HTMLButtonElement>('lote-confirmar').disabled).toBe(true);
    expect(q('lote-validade-erro').textContent).toContain('90 dias');
  });

  it('motivo curto (menos de 20 caracteres) mantém bloqueado', async () => {
    await montar();
    await digitar('lote-ordenado-por', 'Diretoria');
    await digitar('lote-motivo', 'curto');
    await digitar('lote-validade', '2026-12-28');
    expect(q<HTMLButtonElement>('lote-confirmar').disabled).toBe(true);
  });

  it('confirmar emite a ordem pronta (campos aparados) no formato do contrato', async () => {
    await montar();
    await digitar('lote-ordenado-por', '  Diretoria de Risco ');
    await digitar('lote-motivo', ` ${MOTIVO} `);
    await digitar('lote-validade', '2026-12-28');
    q<HTMLButtonElement>('lote-confirmar').click();
    expect(confirmar).toHaveBeenCalledWith({ ordenadoPor: 'Diretoria de Risco', motivo: MOTIVO, validaAte: '2026-12-28', ambientes: ['qa'] });
  });

  it('sem tipos a cobrir, o envio fica desabilitado; carregando e erro têm estado próprio', async () => {
    await montar({ tipos: [] });
    expect(q('lote-vazio').textContent).toContain('Nenhum');
    expect(q<HTMLButtonElement>('lote-confirmar').disabled).toBe(true);
    await montar({ tipos: [], carregando: true });
    expect(q('lote-carregando')).not.toBeNull();
    await montar({ tipos: [], erroDosTipos: true });
    expect(q('lote-erro-tipos').textContent).toContain('Não foi possível');
  });

  it('erro do envio aparece como alerta; cancelar emite', async () => {
    await montar({ erro: 'excecao.lote-sem-bloqueantes' });
    expect(document.querySelector('[data-testid="lote-erro"]')!.textContent).toMatch(/bloqueante/i);
    q('lote-cancelar').click();
    expect(cancelar).toHaveBeenCalled();
  });
});
