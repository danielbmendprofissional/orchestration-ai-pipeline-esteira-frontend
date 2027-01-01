import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import type { OrdemDoAtalho } from '../entregas.tipos';
import { AtalhoGavetaComponent } from './atalho-gaveta.component';

const PROJETOS = [
  { fluxoId: 'api', nome: 'valuto-api', temHml: true, qa: true, hml: true, pode: true },
  { fluxoId: 'web', nome: 'valuto-frontend', temHml: false, qa: true, hml: false, pode: true },
];
const TUDO = [{ fluxoId: 'api', etapas: ['qa', 'hml'] }, { fluxoId: 'web', etapas: ['qa'] }];

describe('[E3] AtalhoGavetaComponent', () => {
  let fixture: ComponentFixture<AtalhoGavetaComponent>;
  const enviar = vi.fn<(o: OrdemDoAtalho) => void>();
  const cancelar = vi.fn<() => void>();
  const atualizar = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(AtalhoGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, projetos: PROJETOS, enviando: false, erro: null, hoje: new Date(2026, 10, 29), ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.enviar.subscribe((o) => enviar(o));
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
  const preencher = async () => {
    await digitar('atalho-ordenado-por', '  Carla Mendes ');
    await digitar('atalho-motivo', ' falha no extrato em produção ');
  };
  beforeEach(() => { enviar.mockClear(); cancelar.mockClear(); });

  it('avisa que não pula o gate de segurança nem a trava de dependência da Liberação', async () => {
    await montar();
    const avisos = q('atalho-avisos').textContent!;
    expect(avisos).toMatch(/não pula o gate de segurança/i);
    expect(avisos).toMatch(/trava de dependência/i);
  });

  it('confirmar desativado dizendo o que falta; contador de 1000', async () => {
    await montar();
    expect(q('atalho-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('atalho-confirmar').getAttribute('title')).toMatch(/quem ordenou/i);
    expect(q('atalho-contador').textContent).toContain('0 / 1000');
    expect(q<HTMLTextAreaElement>('atalho-motivo').maxLength).toBe(1000);
    expect(q<HTMLInputElement>('atalho-ordenado-por').maxLength).toBe(200);
    await digitar('atalho-ordenado-por', 'Carla');
    await digitar('atalho-motivo', 'curto');
    expect(q('atalho-confirmar').hasAttribute('disabled')).toBe(true);
    expect(q('atalho-contador').textContent).toContain('5 / 1000');
  });

  it('com nome e motivo emite a ordem aparada, sem validaAte', async () => {
    await montar();
    await preencher();
    expect(q('atalho-confirmar').hasAttribute('disabled')).toBe(false);
    q('atalho-confirmar').click();
    expect(enviar).toHaveBeenCalledWith({ ordenadoPor: 'Carla Mendes', motivo: 'falha no extrato em produção', aceitarBloqueantes: false, fluxos: TUDO });
  });

  it('só pede validaAte ao marcar a caixa dos bloqueantes, com limite de 90 dias', async () => {
    await montar();
    expect(document.querySelector('[data-testid="atalho-validade"]')).toBeNull();
    q<HTMLInputElement>('atalho-bloqueantes').click();
    await atualizar();
    expect(q('atalho-validade')).toBeTruthy();
    expect(q('atalho-validade').getAttribute('max')).toBe('2027-02-27');
    await preencher();
    expect(q('atalho-confirmar').hasAttribute('disabled')).toBe(true);
    await digitar('atalho-validade', '2027-06-01');
    expect(q('atalho-validade-erro').textContent).toMatch(/90 dias/);
    expect(q('atalho-confirmar').hasAttribute('disabled')).toBe(true);
    await digitar('atalho-validade', '2026-11-29');
    expect(q('atalho-validade-erro').textContent).toMatch(/depois de hoje/i);
    await digitar('atalho-validade', '2027-01-15');
    expect(document.querySelector('[data-testid="atalho-validade-erro"]')).toBeNull();
    q('atalho-confirmar').click();
    expect(enviar).toHaveBeenCalledWith({ ordenadoPor: 'Carla Mendes', motivo: 'falha no extrato em produção', aceitarBloqueantes: true, validaAte: '2027-01-15', fluxos: TUDO });
  });

  it('vem tudo marcado: pular tudo até a produção em todos os Projetos', async () => {
    await montar();
    expect(q<HTMLInputElement>('atalho-qa-api').checked).toBe(true);
    expect(q<HTMLInputElement>('atalho-hml-api').checked).toBe(true);
    expect(q('atalho-confirmar').textContent).toContain('Pular tudo até a produção');
    expect(q('atalho-resumo').textContent).toContain('pula QA e HML, vai para a produção');
    expect(document.querySelector('[data-testid="atalho-marcar-tudo"]')).toBeNull();
  });

  it('escolha parcial: pular o QA leva o HML; desmarcar o HML desmarca o QA; sem nada o botão fica desativado', async () => {
    await montar();
    await preencher();
    q<HTMLInputElement>('atalho-hml-api').click();
    await atualizar();
    expect(q<HTMLInputElement>('atalho-qa-api').checked).toBe(false);
    expect(q('atalho-resumo').textContent).toContain('não pula nada, roda QA');
    expect(q('atalho-confirmar').textContent).toContain('Pular 1 etapa');
    q('atalho-confirmar').click();
    expect(enviar.mock.calls[0][0].fluxos).toEqual([{ fluxoId: 'web', etapas: ['qa'] }]);
    q<HTMLInputElement>('atalho-qa-web').click();
    await atualizar();
    expect(q('atalho-confirmar').hasAttribute('disabled')).toBe(true);
    q<HTMLInputElement>('atalho-qa-api').click();
    await atualizar();
    expect(q<HTMLInputElement>('atalho-hml-api').checked).toBe(true);
    q('atalho-marcar-tudo').click();
    await atualizar();
    expect(q('atalho-confirmar').textContent).toContain('Pular tudo até a produção');
  });

  it('mostra o erro da API em role=alert; cancelar emite; enviando desativa', async () => {
    await montar({ erro: 'A Etapa mudou de estado.' });
    expect(q('atalho-erro').getAttribute('role')).toBe('alert');
    expect(q('atalho-erro').textContent).toContain('A Etapa mudou de estado');
    q('atalho-cancelar').click();
    expect(cancelar).toHaveBeenCalled();
    await montar({ enviando: true });
    await preencher();
    expect(q('atalho-confirmar').hasAttribute('disabled')).toBe(true);
  });

  it('sem violações de acessibilidade (axe), com a caixa marcada', async () => {
    await montar();
    q<HTMLInputElement>('atalho-bloqueantes').click();
    await atualizar();
    const r = await axe.run(q('atalho'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations).toEqual([]);
  });
});
