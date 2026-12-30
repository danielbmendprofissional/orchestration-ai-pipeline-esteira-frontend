import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { AplicacoesApiService } from '../aplicacoes-api.service';
import type { AplicacaoDetalhe, PermissoesAplicacao } from '../aplicacoes.tipos';
import { AplicacaoDetalhePage } from './aplicacao-detalhe.page';

const detalhe = (): AplicacaoDetalhe => ({
  id: 'a1',
  nome: 'Valuto',
  sigla: 'VLT',
  grupo: 'valuto',
  ativa: true,
  projetos: [],
  politicas: [
    { id: 'po1', ambiente: 'review', critica: null, alta: null, media: null, baixa: null, modo: 'avisa' },
    { id: 'po2', ambiente: 'qa', critica: 0, alta: 0, media: null, baixa: null, modo: 'bloqueia' },
    { id: 'po3', ambiente: 'hml', critica: 0, alta: 0, media: null, baixa: null, modo: 'bloqueia' },
    { id: 'po4', ambiente: 'producao', critica: 0, alta: 0, media: 5, baixa: null, modo: 'bloqueia' },
  ],
  papeis: [
    { id: 'pp1', usuario: 's1', nome: 'Ana Souza', email: 'ana@x', papel: 'analista' },
    { id: 'pp2', usuario: 's1', nome: 'Ana Souza', email: 'ana@x', papel: 'publicador' },
    { id: 'pp3', usuario: 's2', nome: 'Beto Lima', email: 'beto@x', papel: 'aprovador-tecnico' },
  ],
});
const permissoes = (v: boolean): PermissoesAplicacao => ({ podeEditar: v, podeEditarCadastro: v, podeEditarPolitica: v, podeGerenciarPapeis: v, podeEditarTetoCusto: v, podePedirExcecao: false, podeDecidirExcecao: false, podeAceitarExcecaoEmLote: false });
const erroDaApi = (code: string) => new HttpErrorResponse({ status: 422, error: { errors: [{ code, message: 'msg', type: 'Validation' }] } });

describe('[A1] AplicacaoDetalhePage — abas Política de segurança e Pessoas e papéis', () => {
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let fixture: ComponentFixture<AplicacaoDetalhePage>;
  let raiz: HTMLElement;

  async function montar(pode = true) {
    api = {
      obter: vi.fn(async () => detalhe()),
      permissoes: vi.fn(async () => permissoes(pode)),
      alterarPolitica: vi.fn(async (_id: string, ambiente: string, p: object) => ({ id: 'x', ambiente, ...p })),
      buscarPessoas: vi.fn(async () => [
        { sub: 's3', nome: 'Caio Prado', email: 'caio@x' },
        { sub: 's1', nome: 'Ana Souza', email: 'ana@x' },
      ]),
      vincularPapel: vi.fn(async (_id: string, p: { usuario: string; papel: string }) => ({ id: 'novo', nome: 'Caio Prado', email: 'caio@x', ...p })),
      desvincularPapel: vi.fn(async () => undefined),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AplicacoesApiService, useValue: api },
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'a1' })) } },
      ],
    });
    fixture = TestBed.createComponent(AplicacaoDetalhePage);
    raiz = fixture.nativeElement as HTMLElement;
    await estavel();
  }

  const estavel = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const botao = (nome: string | RegExp, contexto: ParentNode = document) =>
    Array.from(contexto.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      typeof nome === 'string' ? (b.getAttribute('aria-label') ?? b.textContent?.trim()) === nome : nome.test(b.textContent ?? ''),
    );
  const abrirAba = async (nome: string) => {
    Array.from(raiz.querySelectorAll<HTMLElement>('[role=tab]')).find((t) => t.textContent?.includes(nome))!.click();
    await estavel();
  };
  const painel = () => raiz.querySelector('[role=tabpanel]:not([hidden])') as HTMLElement;
  const digitar = (el: HTMLInputElement, texto: string) => {
    el.value = texto;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const entrada = (rotulo: string) => painel().querySelector(`[aria-label="${rotulo}"]`) as HTMLInputElement;
  const maximo = (severidade: string, ambiente: string) => entrada(`Máximo de ${severidade} sem exceção em ${ambiente}`);
  const bloquearReview = async () => {
    botao('Bloqueia', painel())!.click();
    await estavel();
  };
  const salvar = async (nome: string) => {
    botao(nome, raiz)!.click();
    await estavel();
  };

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((o) => (o.innerHTML = '')));

  describe('Política de segurança', () => {
    it('mostra a tabela ambiente × severidade, com "sem limite" para null', async () => {
      await montar();
      await abrirAba('Política');

      const cabecalho = Array.from(painel().querySelectorAll('thead th')).map((t) => t.textContent?.trim());
      expect(cabecalho).toEqual(['Máximo sem exceção', 'Reviewendurecida', 'QApadrão', 'HMLpadrão', 'PRDendurecida'].map((t) => expect.stringContaining(t.replace(/padrão|endurecida/, ''))));
      expect(painel().querySelectorAll('tbody tr')).toHaveLength(5);
      expect(maximo('Média', 'PRD').value).toBe('5');
      expect(maximo('Média', 'Review').value).toBe('');
      expect(maximo('Média', 'Review').placeholder).toBe('só avisa');
      expect(maximo('Média', 'QA').placeholder).toBe('sem limite');
    });

    it('o piso fixo (qa, hml, produção: modo bloqueia, Crítica e Alta em 0) aparece travado; review é livre', async () => {
      await montar();
      await abrirAba('Política');

      for (const amb of ['QA', 'HML', 'PRD']) {
        expect(maximo('Crítica', amb)).toBeNull();
        expect(maximo('Alta', amb)).toBeNull();
        expect(maximo('Média', amb).disabled).toBe(false);
      }
      expect(maximo('Crítica', 'Review').disabled).toBe(true);
      await bloquearReview();
      expect(maximo('Crítica', 'Review').disabled).toBe(false);
    });

    it('o admin (MOR) muda Crítica e Alta em produção, e o Ambiente aparece como afrouxada', async () => {
      TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { usuario: () => ({ perfis: ['mor'] }) } }] });
      await montar();
      await abrirAba('Política');

      digitar(maximo('Alta', 'PRD'), '2');
      await estavel();
      expect(painel().textContent).toContain('afrouxada');
      await salvar('Salvar política');

      expect(api['alterarPolitica']).toHaveBeenCalledWith('a1', 'producao', { critica: 0, alta: 2, media: 5, baixa: null, modo: 'bloqueia' });
    });

    it('salva os limites digitados (vazio = null) e o modo', async () => {
      await montar();
      await abrirAba('Política');

      digitar(maximo('Média', 'HML'), '3');
      await estavel();
      await salvar('Salvar política');

      expect(api['alterarPolitica']).toHaveBeenCalledWith('a1', 'hml', { critica: 0, alta: 0, media: 3, baixa: null, modo: 'bloqueia' });
    });

    it('review pode endurecer: bloquear e limitar Crítica', async () => {
      await montar();
      await abrirAba('Política');

      await bloquearReview();
      digitar(maximo('Crítica', 'Review'), '1');
      await estavel();
      await salvar('Salvar política');

      expect(api['alterarPolitica']).toHaveBeenCalledWith('a1', 'review', { critica: 1, alta: null, media: null, baixa: null, modo: 'bloqueia' });
    });

    it('mostra o erro de limite negativo da API junto da tabela', async () => {
      await montar();
      api['alterarPolitica'].mockRejectedValue(erroDaApi('politica.limite-negativo'));
      await abrirAba('Política');

      await bloquearReview();
      digitar(maximo('Baixa', 'Review'), '-1');
      await estavel();
      await salvar('Salvar política');

      expect(painel().querySelector('[role=alert]')?.textContent).toContain('negativo');
    });

    it('mostra o erro de piso (abaixo do mínimo) da API', async () => {
      await montar();
      api['alterarPolitica'].mockRejectedValue(erroDaApi('politica.abaixo-do-minimo'));
      await abrirAba('Política');

      digitar(maximo('Média', 'QA'), '2');
      await estavel();
      await salvar('Salvar política');

      expect(painel().querySelector('[role=alert]')?.textContent).toContain('mínimo');
    });

    it('sem permissão: tudo travado e nenhum botão Salvar (critério 18)', async () => {
      await montar(false);
      await abrirAba('Política');

      expect(botao(/Salvar política/, raiz)).toBeUndefined();
      expect(maximo('Média', 'Review').disabled).toBe(true);
      expect(maximo('Média', 'Review').value).toBe('');
    });
  });

  describe('Pessoas e papéis', () => {
    it('mostra a matriz pessoa × papel', async () => {
      await montar();
      await abrirAba('Pessoas');

      const cabecalho = Array.from(painel().querySelectorAll('thead th')).map((t) => t.textContent?.trim());
      expect(cabecalho).toEqual(['Pessoa', 'Analista', 'Membro', 'Aprovador técnico', 'Aprovador de negócio', 'Publicador', 'Tirar']);
      expect(painel().querySelectorAll('tbody tr')).toHaveLength(2);
      expect(painel().textContent).toContain('Ana Souza');
      expect(entrada('Ana Souza: Analista').checked).toBe(true);
      expect(entrada('Ana Souza: Membro').checked).toBe(false);
      expect(entrada('Beto Lima: Aprovador técnico').checked).toBe(true);
    });

    it('desmarcar um papel desvincula pelo id do vínculo', async () => {
      await montar();
      await abrirAba('Pessoas');

      entrada('Ana Souza: Publicador').click();
      await estavel();
      await salvar('Salvar papéis');

      expect(api['desvincularPapel']).toHaveBeenCalledWith('a1', 'pp2');
    });

    it('marcar um papel vincula a pessoa', async () => {
      await montar();
      await abrirAba('Pessoas');

      entrada('Beto Lima: Membro').click();
      await estavel();
      await salvar('Salvar papéis');

      expect(api['vincularPapel']).toHaveBeenCalledWith('a1', { usuario: 's2', papel: 'membro' });
    });

    const adicionarCaio = async () => {
      await abrirAba('Pessoas');
      botao('Adicionar pessoa', raiz)!.click();
      await estavel();
      const busca = document.querySelector('[role=dialog] input[type=search]') as HTMLInputElement;
      digitar(busca, 'cai');
      busca.dispatchEvent(new Event('change', { bubbles: true }));
      await estavel();
      botao(/Caio Prado/)!.click();
      await estavel();
    };

    it('"Adicionar pessoa" busca em Pessoa, entra como Membro e só vincula ao salvar', async () => {
      await montar();
      await adicionarCaio();
      expect(api['buscarPessoas']).toHaveBeenCalledWith('cai');
      expect(document.querySelector('[role=dialog]')).toBeNull();
      expect(api['vincularPapel']).not.toHaveBeenCalled();

      await salvar('Salvar papéis');

      expect(api['vincularPapel']).toHaveBeenCalledWith('a1', { usuario: 's3', papel: 'membro' });
    });

    it('pessoa que nunca entrou: mostra o erro da API na aba', async () => {
      await montar();
      api['vincularPapel'].mockRejectedValue(erroDaApi('papel.pessoa-desconhecida'));
      await adicionarCaio();
      await salvar('Salvar papéis');

      expect(painel().querySelector('[role=alert]')?.textContent).toContain('nunca entrou');
    });

    it('sem permissão: sem Adicionar pessoa e caixas travadas (critério 18)', async () => {
      await montar(false);
      await abrirAba('Pessoas');

      expect(botao('Adicionar pessoa', raiz)).toBeUndefined();
      expect(painel().querySelector('input[type=checkbox]')).toBeNull();
    });
  });
});
