import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExecucaoApiService, type Execucao } from '../execucao-api.service';
import { ExecucaoGavetaComponent, type ExecucaoAberta } from './execucao-gaveta.component';

const ALVO: ExecucaoAberta = { entregaId: 'e1', fluxoId: 'f1', fatia: 'B9', titulo: 'Flag da Fatia B9 em api', subtitulo: 'x', pipelineUrl: 'https://gitlab.com/p/-/pipelines/1', podeReexecutar: false };

describe('ExecucaoGavetaComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  async function montar(lida: Execucao) {
    const api = { obter: vi.fn(async () => lida), registrarDeNovo: vi.fn(async () => undefined) };
    TestBed.configureTestingModule({ providers: [{ provide: ExecucaoApiService, useValue: api }] });
    const fixture = TestBed.createComponent(ExecucaoGavetaComponent);
    fixture.componentRef.setInput('aberta', ALVO);
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 10));
      fixture.detectChanges();
      await fixture.whenStable();
    }
    const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    return { api, fixture, q };
  }

  it('mostra os passos e as linhas de erro como texto, sem criar elemento', async () => {
    const { q, fixture } = await montar({ soORegistroFalhou: false, podeRegistrarDeNovo: false, passos: [{ nome: 'Deploy', estado: 'falhou', erros: ['[ERRO] <img src=x>'] }] });

    expect(q('execucao-linhas')!.textContent).toContain('[ERRO] <img src=x>');
    expect(q('execucao-gaveta')!.querySelector('img')).toBeNull();
    expect(q('execucao-registrar')).toBeNull();
    expect(q('execucao-pipeline')!.getAttribute('href')).toBe(ALVO.pipelineUrl);
    fixture.destroy();
  });

  it('quando só o registro falhou, avisa e registra de novo', async () => {
    const { api, q, fixture } = await montar({ soORegistroFalhou: true, podeRegistrarDeNovo: true, passos: [{ nome: 'Registrar na Esteira', estado: 'aviso', erros: ['[ERRO] A Esteira respondeu HTTP 422'] }] });

    expect(q('execucao-sem-registro')).not.toBeNull();
    q('execucao-registrar')!.click();
    await fixture.whenStable();

    expect(api.registrarDeNovo).toHaveBeenCalledExactlyOnceWith(ALVO);
    fixture.destroy();
  });
});
