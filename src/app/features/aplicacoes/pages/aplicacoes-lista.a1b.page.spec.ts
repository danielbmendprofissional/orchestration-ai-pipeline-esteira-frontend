import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FeatureFlagsService } from '../../../core/config/feature-flags.service';
import { AplicacoesApiService } from '../aplicacoes-api.service';
import { LIMITES } from '../aplicacoes.limites';
import { AplicacoesListaPage } from './aplicacoes-lista.page';

const erroDaApi = (code: string, status = 422, message = 'msg da API') =>
  new HttpErrorResponse({ status, error: { errors: [{ code, message, type: 'Validation' }] } });

describe('[A1b] gaveta "Nova aplicação": validação do grupo', () => {
  let api: Record<'listar' | 'permissoesGlobais' | 'criar' | 'consultarGrupo', ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<AplicacoesListaPage>;

  async function montar(flagLigado = true) {
    api = {
      listar: vi.fn(async () => ({ itens: [], total: 0, totalPaginas: 1, pagina: 1, tamanho: 20 })),
      permissoesGlobais: vi.fn(async () => ({ podeCriar: true, podeVer: true })),
      criar: vi.fn(async () => ({})),
      consultarGrupo: vi.fn(async () => ({ caminho: 'valuto', nome: 'Valuto S.A.', jaVinculado: false })),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AplicacoesApiService, useValue: api },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => flagLigado && c === 'A1b' } },
      ],
    });
    fixture = TestBed.createComponent(AplicacoesListaPage);
    await estavel();
    botao('Nova aplicação')!.click();
    await estavel();
  }

  const estavel = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const botao = (nome: string) => Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === nome);
  const grupo = () => document.getElementById('ap-grupoGitLab') as HTMLInputElement;
  const digitar = (el: HTMLInputElement, texto: string) => {
    el.value = texto;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const sair = async (el: HTMLInputElement) => {
    el.dispatchEvent(new Event('blur'));
    await estavel();
  };
  const estado = () => document.getElementById('ap-grupoGitLab-estado');

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  it('ao sair do campo com valor, consulta e mostra o grupo encontrado', async () => {
    await montar();
    digitar(grupo(), '  valuto ');
    await sair(grupo());

    expect(api.consultarGrupo).toHaveBeenCalledWith('valuto');
    expect(estado()?.textContent).toContain('Grupo encontrado: Valuto S.A. (valuto)');
    expect(grupo().getAttribute('aria-describedby')).toContain('ap-grupoGitLab-estado');
  });

  it('campo vazio não consulta', async () => {
    await montar();
    await sair(grupo());

    expect(api.consultarGrupo).not.toHaveBeenCalled();
  });

  it('enquanto a consulta não volta, mostra carregando', async () => {
    await montar();
    api.consultarGrupo.mockReturnValue(new Promise(() => undefined));
    digitar(grupo(), 'valuto');
    grupo().dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    expect(estado()?.textContent).toContain('Consultando o grupo');
  });

  it('grupo já vinculado a outra Aplicação vira aviso, e criar continua liberado', async () => {
    await montar();
    api.consultarGrupo.mockResolvedValue({ caminho: 'valuto', nome: 'Valuto S.A.', jaVinculado: true });
    digitar(grupo(), 'valuto');
    await sair(grupo());

    expect(estado()?.textContent).toContain('já está vinculado a outra Aplicação');
    expect(botao('Criar aplicação')!.disabled).toBe(false);
  });

  it('grupo inexistente mostra o erro da API no campo', async () => {
    await montar();
    api.consultarGrupo.mockRejectedValue(erroDaApi('gitlab.grupo-nao-encontrado', 404));
    digitar(grupo(), 'nada');
    await sair(grupo());

    expect(estado()?.textContent).toContain('Grupo não encontrado');
    expect(grupo().getAttribute('aria-invalid')).toBe('true');
  });

  it('erro de validação sem mapa próprio (grande/obrigatório) mostra a mensagem da API', async () => {
    await montar();
    api.consultarGrupo.mockRejectedValue(erroDaApi('aplicacao.grupo-obrigatorio', 422, 'O caminho do grupo passa de 255 caracteres.'));
    digitar(grupo(), 'x');
    await sair(grupo());

    expect(estado()?.textContent).toContain('O caminho do grupo passa de 255 caracteres.');
  });

  it('GitLab indisponível avisa sem bloquear Salvar', async () => {
    await montar();
    api.consultarGrupo.mockRejectedValue(erroDaApi('gitlab.indisponivel', 503));
    digitar(grupo(), 'valuto');
    await sair(grupo());

    expect(estado()?.textContent).toContain('Não foi possível confirmar o grupo agora');
    expect(grupo().getAttribute('aria-invalid')).toBeNull();
    expect(botao('Criar aplicação')!.disabled).toBe(false);
  });

  it('digitar de novo limpa o resultado anterior', async () => {
    await montar();
    digitar(grupo(), 'valuto');
    await sair(grupo());
    digitar(grupo(), 'valuto2');
    await estavel();

    expect(estado()).toBeNull();
  });

  it('com o flag A1b desligado não consulta (comportamento da A1)', async () => {
    await montar(false);
    digitar(grupo(), 'valuto');
    await sair(grupo());

    expect(api.consultarGrupo).not.toHaveBeenCalled();
    expect(estado()).toBeNull();
  });

  it('os campos têm maxlength das constantes do cadastro', async () => {
    await montar();

    expect(document.getElementById('ap-nome')?.getAttribute('maxlength')).toBe(String(LIMITES.nomeAplicacao));
    expect(document.getElementById('ap-sigla')?.getAttribute('maxlength')).toBe(String(LIMITES.sigla));
    expect(grupo().getAttribute('maxlength')).toBe(String(LIMITES.grupo));
    expect(LIMITES).toMatchObject({ nomeAplicacao: 120, sigla: 20, grupo: 255, usuarioPapel: 100, nomeDestino: 100 });
  });
});
