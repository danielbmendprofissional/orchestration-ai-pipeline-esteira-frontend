import { TestBed } from '@angular/core/testing';
import { MainApiService, type MainDoProjeto } from '../main-api.service';
import { AvisoDaMainComponent, INTERVALO_DA_MAIN_MS } from './aviso-da-main.component';

const projeto = (nome: string, estado: MainDoProjeto['estado']): MainDoProjeto => ({
  projetoId: nome,
  nome,
  repositorio: 'api',
  estado,
  link: `https://gitlab.test/${nome}/-/pipelines/1`,
});

describe('AvisoDaMain', () => {
  const obter = vi.fn<(id: string) => Promise<MainDoProjeto[]>>();

  beforeEach(() => {
    vi.useFakeTimers();
    obter.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: MainApiService, useValue: { obter } }],
    });
  });

  afterEach(() => vi.useRealTimers());

  async function montar(projetos: string[] | null = null) {
    const fixture = TestBed.createComponent(AvisoDaMainComponent);
    fixture.componentRef.setInput('aplicacoes', ['app-1']);
    fixture.componentRef.setInput('projetos', projetos);
    const passar = async (ms = 0) => {
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(ms);
      fixture.detectChanges();
    };
    await passar();
    const linhas = () => [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="main-do-projeto"]'),
    ];
    return { passar, linhas };
  }

  it('mostra só o que não está verde, com o link da pipeline', async () => {
    obter.mockResolvedValue([
      projeto('api', 'falhou'),
      projeto('front', 'verde'),
      projeto('outro', 'indisponivel'),
    ]);

    const { linhas } = await montar();

    expect(linhas().map((l) => l.textContent)).toEqual([
      expect.stringContaining('api: a pipeline da main falhou'),
    ]);
    expect(linhas()[0].querySelector('a')!.getAttribute('href')).toBe(
      'https://gitlab.test/api/-/pipelines/1',
    );
  });

  it('com pipeline rodando relê sozinho e some quando fica verde', async () => {
    obter
      .mockResolvedValueOnce([projeto('api', 'rodando')])
      .mockResolvedValue([projeto('api', 'verde')]);
    const { passar, linhas } = await montar();
    expect(linhas()).toHaveLength(1);

    await passar(INTERVALO_DA_MAIN_MS);

    expect(linhas()).toHaveLength(0);
    expect(obter).toHaveBeenCalledTimes(2);
    await passar(INTERVALO_DA_MAIN_MS * 3);
    expect(obter).toHaveBeenCalledTimes(2);
  });

  it('respeita o filtro de Projetos', async () => {
    obter.mockResolvedValue([projeto('api', 'falhou'), projeto('front', 'falhou')]);

    const { linhas } = await montar(['front']);

    expect(linhas()).toHaveLength(1);
  });

  it('erro da API não mostra nada', async () => {
    obter.mockRejectedValue(new Error('404'));

    const { linhas } = await montar();

    expect(linhas()).toHaveLength(0);
  });
});
