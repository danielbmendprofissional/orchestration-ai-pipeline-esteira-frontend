import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Notificador } from '../../../core/notificacao/notificador.service';
import { AplicacoesApiService } from '../../aplicacoes/aplicacoes-api.service';
import { AberturaApiService, AberturaSemLocalizacao } from '../abertura-api.service';
import { AberturaPage } from './abertura.page';

describe('[E1a] AberturaPage (correções de review)', () => {
  it('201 sem Location navega para /entregas com aviso de que abriu', async () => {
    const api = {
      obter: vi.fn().mockResolvedValue({
        aplicacaoId: 'a1',
        projetos: [{ id: 'p1', nome: 'api', repositorio: 'api', versaoEmProducao: '1.0.0', dependeDe: [] }],
        fatias: [{ codigo: 'V6', titulo: 't', projetos: ['p1'], flag: true, risco: 'baixo', dependeDe: [], emEntrega: false, entregaId: null }],
        permissoes: { podeAbrir: true },
        avisos: { vaoJunto: [], limpezasPendentes: [], dependenciaNaoPublicada: [] },
      }),
      abrir: vi.fn().mockRejectedValue(new AberturaSemLocalizacao()),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AberturaApiService, useValue: api },
        { provide: AplicacoesApiService, useValue: { listar: vi.fn().mockResolvedValue({ itens: [{ id: 'a1', nome: 'A', ativa: true }], total: 1, totalPaginas: 1, pagina: 1, tamanho: 100 }) } },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ fatias: 'V6' }) } } },
      ],
    });
    const aviso = vi.spyOn(TestBed.inject(Notificador), 'aviso').mockImplementation(() => undefined);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fx = TestBed.createComponent(AberturaPage);
    fx.detectChanges();
    const assentar = async () => { await new Promise((r) => setTimeout(r, 0)); fx.detectChanges(); };
    await assentar();
    const campo = fx.nativeElement.querySelector('[data-testid="nome"]') as HTMLInputElement;
    campo.value = 'Cartões';
    campo.dispatchEvent(new Event('input'));
    fx.detectChanges();
    (fx.nativeElement.querySelector('[data-testid="abrir"]') as HTMLButtonElement).click();
    await assentar();
    expect(navegar).toHaveBeenCalledWith(['/entregas']);
    expect(aviso).toHaveBeenCalled();
  });
});
