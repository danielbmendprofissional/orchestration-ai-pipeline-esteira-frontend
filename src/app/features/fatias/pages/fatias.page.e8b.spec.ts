import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { EntregasApiService } from '../../entregas/entregas-api.service';
import { LiberacaoApiService } from '../../entregas/liberacao-api.service';
import { FatiasApiService } from '../fatias-api.service';
import type { FatiaDoPainel, PainelLista } from '../fatias.tipos';
import { FatiasPage } from './fatias.page';

const linha = (codigo: string, vencida: boolean, pendente = true): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo, titulo: `Fatia ${codigo}`, estado: 'excluida', progresso: null, emCorrecao: false,
  formatoAnterior: false, risco: 'medio', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true, flag: true,
  exclusao: { excluidaPor: 'Ana', motivo: 'escopo cancelado', idadeDias: vencida ? 45 : 5, semFlag: false, issueDeLimpeza: { numero: 9, link: '/ws/-/issues/9' }, podePedirLimpeza: false, limpezaPendente: pendente, vencida, prazoDias: 30 },
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [],
  aplicacoes: [{ id: 'a1', nome: 'Valuto', sigla: 'VLT', geradoEm: '2026-12-19T10:00:00Z', desatualizado: false }],
  geradoEm: '2026-12-19T10:00:00Z', desatualizado: false,
});

describe('[E8b] FatiasPage: aba Limpeza pendente', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<FatiasPage>;

  async function montar(opcoes: { flag?: boolean; itens?: FatiaDoPainel[] } = {}) {
    const itens = opcoes.itens ?? [linha('L1', true), linha('L2', false), linha('L3', false, false)];
    api = {
      listar: vi.fn(async (f: { aba: string }) => lista(f.aba === 'todas' ? itens : [])),
      atualizar: vi.fn(), gaveta: vi.fn(),
      hotfixes: vi.fn(async () => ({ aplicacaoId: 'a1', itens: [], aviso: null })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: FatiasApiService, useValue: api },
        { provide: LiberacaoApiService, useValue: {} },
        { provide: EntregasApiService, useValue: {} },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => (opcoes.flag ?? true) && ['E8b', 'E8', 'E7b'].includes(c) } },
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
  const abas = () => Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]')).map((a) => {
    const n = a.querySelector('.n')?.textContent;
    const rotulo = a.textContent!.replace(n ?? '', '').trim();
    return n && /^(Aguardando|Limpeza)/.test(rotulo) ? `${rotulo} (${n})` : rotulo;
  });
  const codigos = () => Array.from(document.querySelectorAll('[data-testid="fatia-linha"]')).map((l) => l.getAttribute('data-codigo'));
  const irParaLimpeza = async () => { document.querySelector<HTMLElement>('#aba-limpeza')!.click(); await estavel(); };

  it('critérios 1 e 12: a aba aparece com contador, lista idade, motivo, quem e a issue', async () => {
    await montar();
    expect(abas()).toEqual(['Em andamento', 'Prontas para Entrega', 'Aguardando liberação (0)', 'Limpeza pendente (2)', 'Liberadas', 'Todas']);
    await irParaLimpeza();
    expect(codigos()).toEqual(['L1', 'L2']);
    document.querySelector<HTMLElement>('[data-testid="fatia-linha"]')!.click();
    await estavel();
    const texto = document.body.textContent!;
    expect(texto).toContain('há 45 dias');
    expect(texto).toContain('Ana');
    expect(texto).toContain('escopo cancelado');
    expect(texto).toContain('Limpeza #9');
  });

  it('critério 3: o filtro Vencidas restringe a aba e destaca a Fatia', async () => {
    await montar();
    await irParaLimpeza();
    expect(document.querySelectorAll('[data-testid="fatia-alerta"]')).toHaveLength(1);
    document.querySelector<HTMLElement>('[data-testid="filtro-vencidas"]')!.click();
    await estavel();
    expect(codigos()).toEqual(['L1']);
    expect(document.querySelector('[data-testid="filtro-vencidas"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('critério 12: vazia mostra "Nenhuma limpeza pendente"', async () => {
    await montar({ itens: [linha('L3', false, false)] });
    await irParaLimpeza();
    expect(document.body.textContent).toContain('Nenhuma limpeza pendente');
  });

  it('critério 11: sem a flag não há aba, filtro nem chamada de limpeza', async () => {
    await montar({ flag: false });
    expect(abas()).not.toContain('Limpeza pendente');
    expect(document.querySelector('[data-testid="filtro-vencidas"]')).toBeNull();
    expect(api['listar']).not.toHaveBeenCalledWith({ aba: 'todas' }, { pagina: 1, tamanho: 100 });
  });
});
