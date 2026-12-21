import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AplicacoesApiService } from '../aplicacoes-api.service';
import type { AplicacaoDetalhe } from '../aplicacoes.tipos';
import { AplicacaoDetalhePage } from './aplicacao-detalhe.page';

const base: AplicacaoDetalhe = { id: 'a1', nome: 'Valuto', sigla: 'VLT', grupo: 'valuto', ativa: true, politicas: [], papeis: [], projetos: [] };

describe('[E8b] AplicacaoDetalhePage — prazo da limpeza no Cadastro', () => {
  let fixture: ComponentFixture<AplicacaoDetalhePage>;
  async function montar(flag: boolean, a: AplicacaoDetalhe, editaTeto = true) {
    const api = {
      obter: vi.fn(async () => a),
      permissoes: vi.fn(async () => ({ podeEditar: true, podeEditarCadastro: true, podeEditarPolitica: true, podeGerenciarPapeis: true, podeEditarTetoCusto: editaTeto })),
      definirPrazoLimpeza: vi.fn(async (_i: string, v: number | null) => ({ prazoDias: v ?? 30 })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AplicacoesApiService, useValue: api },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'E8b' && flag } },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'a1' })) } },
      ],
    });
    fixture = TestBed.createComponent(AplicacaoDetalhePage);
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    return { api, raiz: fixture.nativeElement as HTMLElement };
  }

  it('flag desligada: sem campo do prazo, mesmo que a API mande prazoDias', async () => {
    const { raiz } = await montar(false, { ...base, prazoDias: 30 });
    expect(raiz.querySelector('[data-testid="prazo-limpeza-campo"]')).toBeNull();
  });

  it('flag ligada com prazoDias: mostra o campo; quem não edita o teto o vê só leitura', async () => {
    const edita = await montar(true, { ...base, prazoDias: 45 });
    expect((edita.raiz.querySelector('[data-testid="prazo-input"]') as HTMLInputElement).value).toBe('45');
    TestBed.resetTestingModule();
    const le = await montar(true, { ...base, prazoDias: 45 }, false);
    expect(le.raiz.querySelector('[data-testid="prazo-limpeza-campo"]')).not.toBeNull();
    expect(le.raiz.querySelector('[data-testid="prazo-input"]')).toBeNull();
  });

  it('flag ligada mas API sem prazoDias: sem campo', async () => {
    const { raiz } = await montar(true, base);
    expect(raiz.querySelector('[data-testid="prazo-limpeza-campo"]')).toBeNull();
  });
});
