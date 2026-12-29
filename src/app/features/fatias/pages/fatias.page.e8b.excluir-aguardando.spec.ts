import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregasApiService } from '../../entregas/entregas-api.service';
import { LiberacaoApiService } from '../../entregas/liberacao-api.service';
import { FatiasApiService } from '../fatias-api.service';
import type { FatiaDoPainel, PainelLista } from '../fatias.tipos';
import { FatiasPage } from './fatias.page';

const aguardando: FatiaDoPainel = {
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'Q1', titulo: 'Fatia Q1', estado: 'aguardando-liberacao', progresso: null, emCorrecao: false,
  formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true, flag: true,
  liberacao: { estado: 'aguardando', idadeDias: 3, liberadaDepois: false, entregaId: 'e1' },
  permissoes: { podeLiberar: true, podeExcluir: true },
} as FatiaDoPainel;
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [],
  aplicacoes: [{ id: 'a1', nome: 'Valuto', sigla: 'VLT', geradoEm: '2026-12-19T10:00:00Z', desatualizado: false }],
  geradoEm: '2026-12-19T10:00:00Z', desatualizado: false,
});

describe('[E8b] FatiasPage: Excluir Fatia aguardando mostra o resultado da issue de limpeza', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<FatiasPage>;

  async function montar(issue: { numero: number; link: string } | null) {
    api = {
      listar: vi.fn(async (f: { aba: string }) => lista(f.aba === 'aguardando' ? [aguardando] : [])),
      atualizar: vi.fn(), gaveta: vi.fn(),
      hotfixes: vi.fn(async () => ({ aplicacaoId: 'a1', itens: [], aviso: null })),
      excluir: vi.fn(async () => ({ codigoFatia: 'Q1', estado: 'excluida', semFlag: false, issueDeLimpeza: issue })),
      pedirLimpeza: vi.fn(async () => ({ codigoFatia: 'Q1', estado: 'excluida', semFlag: false, issueDeLimpeza: { numero: 7, link: '/ws/-/issues/7' } })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: FatiasApiService, useValue: api },
        { provide: LiberacaoApiService, useValue: {} },
        { provide: EntregasApiService, useValue: {} },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => ['E8b', 'E8', 'E7b'].includes(c) } },
      ],
    });
    fixture = TestBed.createComponent(FatiasPage);
    await estavel();
  }
  const estavel = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 10));
      fixture.detectChanges();
      await fixture.whenStable();
    }
    fixture.detectChanges();
  };
  const q = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);
  async function excluirQ1() {
    document.querySelector<HTMLElement>('#aba-aguardando')!.click();
    await estavel();
    document.querySelector<HTMLElement>('[data-testid="fatia-linha"]')!.click();
    await estavel();
    document.querySelector<HTMLButtonElement>('[data-testid="excluir-fatia"]')!.click();
    await estavel();
    expect(q('excluir-texto')!.textContent).toContain('A Esteira cria a issue de limpeza');
    const campo = q<HTMLTextAreaElement>('excluir-motivo')!;
    campo.value = 'escopo cancelado pela área';
    campo.dispatchEvent(new Event('input'));
    await estavel();
    q('excluir-confirmar')!.click();
    await estavel();
  }

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('com a issue criada, a gaveta fica aberta com o link da issue de limpeza', async () => {
    await montar({ numero: 9, link: '/ws/-/issues/9' });
    await excluirQ1();
    expect(q('excluir-resultado')).not.toBeNull();
    expect(q('excluir-issue')!.textContent).toContain('#9');
  });

  it('com a issue nula, mostra o aviso e o reenvio, que usa a rota de pedir a limpeza', async () => {
    await montar(null);
    await excluirQ1();
    expect(q('excluir-sem-issue')).not.toBeNull();
    q('pedir-limpeza')!.click();
    await estavel();
    expect(api['pedirLimpeza']).toHaveBeenCalledExactlyOnceWith('a1', 'Q1');
    expect(q('excluir-issue')!.textContent).toContain('#7');
  });
});
