import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { FeatureFlagsService } from '../../core/config/feature-flags.service';
import { TempoRealService } from '../../core/tempo-real/tempo-real.service';
import type { EventoTempoReal } from '../../core/tempo-real/tempo-real.tipos';
import { NotasApiService } from './notas-api.service';
import { NotasDoFluxoService } from './notas.service';
import type { NotasDoFluxo } from './notas.tipos';

const dados = (versao = 1, estado = 'pronta'): NotasDoFluxo => ({
  estado,
  notas: [{ codigoFatia: 'E5', titulo: 'Notas', texto: 'Texto', origem: 'gerada', editadaPor: null, editadaEm: null, versao }],
  mudancasTecnicas: null,
  permissoes: { podeEditar: true, podeGerar: true },
});
const erroApi = (status: number, code: string, message = 'Mensagem da API.') =>
  new HttpErrorResponse({ status, error: { errors: [{ code, message, type: 'x' }] } });

describe('[E5] NotasDoFluxoService', () => {
  let api: Record<'obter' | 'gerar' | 'editar' | 'regenerar', ReturnType<typeof vi.fn>>;
  let flagE5: boolean;
  let eventos: Subject<EventoTempoReal>;
  let servico: NotasDoFluxoService;

  beforeEach(() => {
    flagE5 = true;
    eventos = new Subject<EventoTempoReal>();
    api = { obter: vi.fn(async () => dados()), gerar: vi.fn(async () => undefined), editar: vi.fn(async () => undefined), regenerar: vi.fn(async () => undefined) };
    TestBed.configureTestingModule({
      providers: [
        { provide: NotasApiService, useValue: api },
        { provide: TempoRealService, useValue: { eventos } },
        { provide: FeatureFlagsService, useValue: { isEnabled: (c: string) => c === 'E5' && flagE5 } },
      ],
    });
    servico = TestBed.inject(NotasDoFluxoService);
  });

  it('flag E5 desligada: habilitado falso e abrir não chama a API', async () => {
    flagE5 = false;
    expect(servico.habilitado()).toBe(false);
    await servico.abrir('e1', 'f1');
    expect(api.obter).not.toHaveBeenCalled();
    expect(servico.dados()).toBeNull();
  });

  it('abrir carrega as Notas do Fluxo', async () => {
    await servico.abrir('e1', 'f1');
    expect(api.obter).toHaveBeenCalledWith('e1', 'f1');
    expect(servico.dados()?.notas).toHaveLength(1);
    expect(servico.carregando()).toBe(false);
    expect(servico.erro()).toBeNull();
  });

  it('indisponivel (antes do HML) é um estado, não erro', async () => {
    api.obter.mockResolvedValue({ ...dados(), estado: 'indisponivel', notas: [] });
    await servico.abrir('e1', 'f1');
    expect(servico.dados()?.estado).toBe('indisponivel');
    expect(servico.erro()).toBeNull();
  });

  it('falha na leitura: erro com a mensagem da API e dados limpos', async () => {
    api.obter.mockRejectedValue(erroApi(503, 'notas.leitura-indisponivel', 'Leitura indisponível agora.'));
    await servico.abrir('e1', 'f1');
    expect(servico.erro()).toBe('Leitura indisponível agora.');
    expect(servico.dados()).toBeNull();
  });

  it('editar: PUT com texto e versão, depois refaz o GET (a versão sobe) e devolve true', async () => {
    await servico.abrir('e1', 'f1');
    api.obter.mockResolvedValue(dados(2));
    expect(await servico.editar('E5', 'novo', 1)).toBe(true);
    expect(api.editar).toHaveBeenCalledWith('e1', 'f1', 'E5', 'novo', 1);
    expect(servico.dados()?.notas[0].versao).toBe(2);
    expect(servico.ocupado()).toBe(false);
  });

  it('conflito de edição (409): recarrega, avisa e devolve false', async () => {
    await servico.abrir('e1', 'f1');
    api.editar.mockRejectedValue(erroApi(409, 'notas.conflito-de-edicao'));
    api.obter.mockResolvedValue(dados(5));
    expect(await servico.editar('E5', 'x', 1)).toBe(false);
    expect(servico.dados()?.notas[0].versao).toBe(5);
    expect(servico.aviso()).toMatch(/alterad/i);
    expect(servico.erroDaAcao()).toBeNull();
  });

  it('texto inválido (422): mostra a mensagem da API e não recarrega', async () => {
    await servico.abrir('e1', 'f1');
    api.obter.mockClear();
    api.editar.mockRejectedValue(erroApi(422, 'notas.texto-invalido', 'Texto inválido.'));
    expect(await servico.editar('E5', ' ', 1)).toBe(false);
    expect(servico.erroDaAcao()).toBe('Texto inválido.');
    expect(api.obter).not.toHaveBeenCalled();
  });

  it('sem permissão (403): mensagem da API em erroDaAcao', async () => {
    await servico.abrir('e1', 'f1');
    api.regenerar.mockRejectedValue(erroApi(403, 'acesso.papel-insuficiente', 'Papel insuficiente.'));
    expect(await servico.regenerar('E5')).toBe(false);
    expect(servico.erroDaAcao()).toBe('Papel insuficiente.');
  });

  it('regenerar: POST e refaz o GET', async () => {
    await servico.abrir('e1', 'f1');
    api.obter.mockResolvedValue(dados(3));
    expect(await servico.regenerar('E5')).toBe(true);
    expect(api.regenerar).toHaveBeenCalledWith('e1', 'f1', 'E5');
    expect(servico.dados()?.notas[0].versao).toBe(3);
  });

  it('fluxo superado (409) ao regenerar: recarrega e avisa', async () => {
    await servico.abrir('e1', 'f1');
    api.regenerar.mockRejectedValue(erroApi(409, 'notas.fluxo-superado', 'Fluxo superado.'));
    expect(await servico.regenerar('E5')).toBe(false);
    expect(api.obter).toHaveBeenCalledTimes(2);
    expect(servico.aviso()).toBeTruthy();
  });

  it('gerar: POST e refaz o GET; conflito de geração recarrega e avisa', async () => {
    api.obter.mockResolvedValue(dados(1, 'pendente'));
    await servico.abrir('e1', 'f1');
    api.obter.mockResolvedValue(dados(1, 'pronta'));
    expect(await servico.gerar()).toBe(true);
    expect(servico.dados()?.estado).toBe('pronta');
    api.gerar.mockRejectedValue(erroApi(409, 'notas.conflito-de-geracao', 'Outra geração em curso.'));
    expect(await servico.gerar()).toBe(false);
    expect(servico.aviso()).toBeTruthy();
  });

  it('gerar sem HML (409 fluxo-sem-hml): mensagem da API', async () => {
    await servico.abrir('e1', 'f1');
    api.gerar.mockRejectedValue(erroApi(409, 'notas.fluxo-sem-hml', 'O Fluxo ainda não chegou ao HML.'));
    expect(await servico.gerar()).toBe(false);
    expect(servico.erroDaAcao()).toBe('O Fluxo ainda não chegou ao HML.');
  });

  it('uma ação por vez', async () => {
    await servico.abrir('e1', 'f1');
    let solta!: () => void;
    api.editar.mockReturnValue(new Promise<void>((r) => (solta = r)));
    const primeira = servico.editar('E5', 'a', 1);
    expect(servico.ocupado()).toBe(true);
    expect(await servico.editar('E5', 'b', 1)).toBe(false);
    solta();
    await primeira;
    expect(api.editar).toHaveBeenCalledTimes(1);
  });

  it('fechar limpa o estado', async () => {
    await servico.abrir('e1', 'f1');
    servico.fechar();
    expect(servico.dados()).toBeNull();
  });

  it('recarrega por entrega.atualizada do id em tela', async () => {
    vi.useFakeTimers();
    try {
      await servico.abrir('e1', 'f1');
      api.obter.mockClear();
      eventos.next({ tipo: 'entrega.atualizada', aplicacaoId: 'a', entregaId: 'outra' } as unknown as EventoTempoReal);
      eventos.next({ tipo: 'entrega.atualizada', aplicacaoId: 'a', entregaId: 'e1' } as unknown as EventoTempoReal);
      await vi.advanceTimersByTimeAsync(2000);
      expect(api.obter).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
