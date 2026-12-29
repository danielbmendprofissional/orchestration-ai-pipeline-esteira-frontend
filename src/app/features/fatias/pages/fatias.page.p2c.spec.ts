import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { FatiasApiService } from '../fatias-api.service';
import type { FatiaDoPainel, Gaveta, PainelLista } from '../fatias.tipos';
import { FatiasPage } from './fatias.page';

const livre = { pode: true, motivo: null };
const acoes = (podeReabrir: { pode: boolean; motivo: string | null }) => ({ podeAbrirReview: livre, podeAprovar: livre, podeReprovar: livre, podeReabrir });
const fatia = (parcial: Partial<FatiaDoPainel> = {}): FatiaDoPainel => ({
  aplicacaoId: 'a1', aplicacao: 'Valuto', sigla: 'VLT', codigo: 'P2c', titulo: 'Reabrir', estado: 'em-revisao', progresso: null,
  emCorrecao: true, formatoAnterior: false, risco: 'alto', status: 'aprovada', statusReconhecido: true, repositorios: ['api'], specDisponivel: true,
  acoes: acoes(livre), review: { estado: 'nenhum', link: null }, decisao: 'nenhuma', ...parcial,
});
const lista = (itens: FatiaDoPainel[]): PainelLista => ({
  itens, pagina: 1, tamanhoPagina: 20, total: itens.length, totalPaginas: 1, avisos: [],
  aplicacoes: [{ id: 'a1', nome: 'Valuto', sigla: 'VLT', geradoEm: '2026-11-23T10:00:00Z', desatualizado: false }],
  geradoEm: '2026-11-23T10:00:00Z', desatualizado: false,
});
const gaveta = (parcial: Partial<Gaveta> = {}): Gaveta => ({
  aplicacaoId: 'a1', codigo: 'P2c', titulo: 'Reabrir', estado: 'em-revisao', progresso: null, emCorrecao: true, formatoAnterior: false,
  spec: { disponivel: true, caminho: 'specs/p2c.md', link: null, risco: 'alto', formatoAnterior: false },
  mae: null, filhas: [], repositorios: [], tasks: [], acoes: acoes(livre), acoesPedidas: [], decisao: 'nenhuma', ...parcial,
});

describe('[P2c] FatiasPage: Reabrir MR', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<FatiasPage>;

  async function montar(opcoes: { flag?: boolean; linha?: FatiaDoPainel; gaveta?: Gaveta } = {}) {
    api = {
      listar: vi.fn(async () => lista([opcoes.linha ?? fatia()])),
      atualizar: vi.fn(),
      gaveta: vi.fn(async () => opcoes.gaveta ?? gaveta()),
      hotfixes: vi.fn(async () => ({ aplicacaoId: 'a1', itens: [], aviso: null })),
      reabrir: vi.fn(async () => ({ acoes: [{ id: 'r1', tipo: 'reabrir', estado: 'pedida', repositorio: 'api', mrIid: 7 }] })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: FatiasApiService, useValue: api },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => (opcoes.flag ?? true) && c === 'P2' } },
      ],
    });
    fixture = TestBed.createComponent(FatiasPage);
    await estavel();
    fixture.nativeElement.querySelector('[data-testid="fatia-abrir"]').click();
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
  const q = (id: string) => document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
  const aviso = () => document.querySelector<HTMLElement>('[data-testid="gaveta-aviso"]');

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('Fatia em correção com flag ligado: a gaveta mostra o botão Reabrir MR habilitado', async () => {
    await montar();
    expect(q('gaveta-reabrir')!.disabled).toBe(false);
  });

  it('podeReabrir falso: botão desativado com o motivo no title', async () => {
    await montar({ gaveta: gaveta({ acoes: acoes({ pode: false, motivo: 'papel' }) }) });
    expect(q('gaveta-reabrir')!.disabled).toBe(true);
    expect(q('gaveta-reabrir')!.title).toBe('Seu papel não permite esta ação.');
  });

  it('flag desligado: sem botão', async () => {
    await montar({ flag: false });
    expect(q('gaveta-reabrir')).toBeNull();
  });

  it('Fatia fora de correção: sem botão', async () => {
    await montar({ linha: fatia({ emCorrecao: false }), gaveta: gaveta({ emCorrecao: false }) });
    expect(q('gaveta-reabrir')).toBeNull();
  });

  it('um clique abre a confirmação sem chamar a rota; Cancelar não chama', async () => {
    await montar();
    q('gaveta-reabrir')!.click();
    await estavel();
    expect(q('reabrir-confirmar')).not.toBeNull();
    expect(document.body.textContent).toContain('Reabrir a MR de P2c?');
    expect(api['reabrir']).not.toHaveBeenCalled();

    q('reabrir-cancelar')!.click();
    await estavel();
    expect(api['reabrir']).not.toHaveBeenCalled();
  });

  it('Confirmar: chama a rota uma vez, mostra "reabrindo" e recarrega a lista uma vez', async () => {
    await montar();
    const listagens = api['listar'].mock.calls.length;
    q('gaveta-reabrir')!.click();
    await estavel();

    q('reabrir-confirmar')!.click();
    await estavel();

    expect(api['reabrir']).toHaveBeenCalledTimes(1);
    expect(api['reabrir']).toHaveBeenCalledWith('a1', 'P2c');
    expect(api['listar'].mock.calls.length).toBe(listagens + 1);
    expect(aviso()!.getAttribute('role')).toBe('status');
    expect(aviso()!.textContent).toContain('Reabrindo a MR');
  });

  it('erro de negócio: o texto da API vai (como texto) para o aviso da gaveta', async () => {
    await montar();
    api['reabrir'].mockRejectedValue(
      new HttpErrorResponse({ status: 409, error: { errors: [{ code: 'fatia.sem-mr-fechada', message: '<b>Não há MR fechada.</b>', type: 'Conflict' }] } }),
    );
    q('gaveta-reabrir')!.click();
    await estavel();
    q('reabrir-confirmar')!.click();
    await estavel();

    expect(aviso()!.getAttribute('role')).toBe('alert');
    expect(aviso()!.textContent).toContain('<b>Não há MR fechada.</b>');
    expect(aviso()!.querySelector('b')).toBeNull();
  });

  it('decisão reabrindo: a gaveta mostra "reabrindo a MR" e o botão fica desativado', async () => {
    await montar({ linha: fatia({ decisao: 'reabrindo' }), gaveta: gaveta({ decisao: 'reabrindo' }) });
    expect(document.querySelector('[data-testid="decisao-estado"]')!.textContent).toContain('reabrindo a MR');
    expect(q('gaveta-reabrir')!.disabled).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('[data-testid="acao-aprovar"]')!.disabled).toBe(true);
    expect(document.querySelector<HTMLButtonElement>('[data-testid="acao-reprovar"]')!.disabled).toBe(true);
  });
});
