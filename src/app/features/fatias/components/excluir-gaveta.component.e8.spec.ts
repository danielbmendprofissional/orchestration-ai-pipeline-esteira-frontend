import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { ExcluirGavetaComponent } from './excluir-gaveta.component';

describe('[E8] ExcluirGavetaComponent da Fatia Pronta', () => {
  let fixture: ComponentFixture<ExcluirGavetaComponent>;
  const confirmar = vi.fn<(motivo: string) => void>();
  const pedir = vi.fn<() => void>();
  const atualizar = async () => { for (let i = 0; i < 3; i++) { fixture.detectChanges(); await fixture.whenStable(); await new Promise((r) => setTimeout(r, 10)); } fixture.detectChanges(); };
  async function montar(entradas: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ExcluirGavetaComponent);
    for (const [k, v] of Object.entries({ aberta: true, codigo: 'V16', titulo: 'Módulo', enviando: false, erro: null, semFlag: false, ...entradas })) fixture.componentRef.setInput(k, v);
    fixture.componentInstance.confirmar.subscribe((m) => confirmar(m));
    fixture.componentInstance.pedirLimpeza.subscribe(() => pedir());
    await atualizar();
  }
  const q = <T extends HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`)!;
  const digitar = async (valor: string) => {
    const campo = q<HTMLTextAreaElement>('excluir-motivo');
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await atualizar();
  };
  beforeEach(() => { confirmar.mockClear(); pedir.mockClear(); });
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('Fatia com flag: o código segue inerte e a Esteira cria a issue', async () => {
    await montar({ semFlag: false });
    expect(q('excluir-texto').textContent).toContain('A Fatia fica Excluída e o código segue inerte na main. A Esteira cria a issue de limpeza.');
    expect(document.querySelector('[data-testid="excluir-aviso-sem-flag"]')).toBeNull();
  });

  it('Fatia sem flag: avisa que a Abertura do Projeto fica bloqueada até a limpeza', async () => {
    await montar({ semFlag: true });
    expect(q('excluir-texto').textContent).toContain('nenhuma Entrega nova que toque o Projeto abre até a limpeza ser feita');
    expect(q('excluir-texto').textContent).toContain('Hotfix continua permitido.');
    expect(q('excluir-aviso-sem-flag')).not.toBeNull();
  });

  it('exige o motivo e envia uma vez por clique', async () => {
    await montar({ semFlag: true });
    expect(q('excluir-confirmar').hasAttribute('disabled')).toBe(true);
    await digitar('escopo cancelado pela área');
    q('excluir-confirmar').click();
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('escopo cancelado pela área');
    fixture.componentRef.setInput('enviando', true);
    await atualizar();
    q('excluir-confirmar').click();
    expect(confirmar).toHaveBeenCalledTimes(1);
  });

  it('erro da API fica dentro da gaveta', async () => {
    await montar({ erro: 'Esta Fatia está numa Entrega.' });
    expect(q('excluir-erro').textContent).toContain('numa Entrega');
  });

  it('sucesso com issue: mostra o link composto com a base do GitLab', async () => {
    await montar({ resultado: { semFlag: true, issueDeLimpeza: { numero: 9, link: '/ws/-/issues/9' } }, gitlabBase: 'https://gl.local' });
    expect(q('excluir-motivo')).toBeNull();
    const a = q<HTMLAnchorElement>('excluir-issue-link');
    expect(a.getAttribute('href')).toBe('https://gl.local/ws/-/issues/9');
    expect(a.textContent).toContain('#9');
    expect(document.querySelector('[data-testid="pedir-limpeza"]')).toBeNull();
    const r = await axe.run(q('excluir-gaveta'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });

  it('sucesso com issue mas sem base do GitLab: número como texto, sem href', async () => {
    await montar({ resultado: { semFlag: false, issueDeLimpeza: { numero: 9, link: '/ws/-/issues/9' } } });
    expect(document.querySelector('[data-testid="excluir-issue-link"]')).toBeNull();
    expect(q('excluir-issue').textContent).toContain('#9');
  });

  it('issue nula: avisa e oferece Pedir a limpeza de novo, uma vez por clique', async () => {
    await montar({ resultado: { semFlag: true, issueDeLimpeza: null } });
    expect(q('excluir-sem-issue').textContent).toContain('limpeza');
    q('pedir-limpeza').click();
    expect(pedir).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('enviando', true);
    await atualizar();
    expect(q('pedir-limpeza').hasAttribute('disabled')).toBe(true);
    const r = await axe.run(q('excluir-gaveta'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
});
