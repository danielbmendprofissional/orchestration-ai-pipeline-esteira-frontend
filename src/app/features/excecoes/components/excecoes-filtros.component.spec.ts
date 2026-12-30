import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { MudancaDeFiltro } from '../excecoes.service';
import type { FiltroDeExcecoes } from '../excecoes.tipos';
import { ExcecoesFiltrosComponent } from './excecoes-filtros.component';

const CONTAGENS = { pendentes: 2, ativas: 3, vencendo: 1, vencidas: 0, encerradas: 4, todas: 9 };

describe('[E2b] ExcecoesFiltrosComponent', () => {
  let fixture: ComponentFixture<ExcecoesFiltrosComponent>;
  let el: HTMLElement;
  const emitidos: MudancaDeFiltro[] = [];

  function montar(filtro: FiltroDeExcecoes = { grupo: 'pendentes' }) {
    emitidos.length = 0;
    fixture = TestBed.createComponent(ExcecoesFiltrosComponent);
    fixture.componentRef.setInput('filtro', filtro);
    fixture.componentRef.setInput('contagens', CONTAGENS);
    fixture.componentRef.setInput('aplicacoes', [{ id: 'a1', nome: 'Valuto' }, { id: 'a2', nome: 'Portal <b>do</b> Cliente' }]);
    fixture.componentInstance.filtrar.subscribe((m) => emitidos.push(m));
    fixture.detectChanges();
    el = fixture.nativeElement;
  }
  const abas = () => Array.from(el.querySelectorAll<HTMLButtonElement>('[data-testid="aba"]'));

  afterEach(() => vi.useRealTimers());

  it('mostra as seis abas com o contador de cada uma; a do filtro vem marcada', () => {
    montar({ grupo: 'ativas' });

    expect(abas().map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual([
      'Aguardando aprovação 2', 'Ativas 3', 'Vencendo 1', 'Vencidas 0', 'Encerradas 4', 'Todas 9',
    ]);
    expect(abas().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false', 'false', 'false', 'false']);
  });

  it('clicar numa aba emite o grupo dela', () => {
    montar();

    abas()[3].click();

    expect(emitidos).toEqual([{ grupo: 'vencidas' }]);
  });

  it('o seletor lista as Aplicações (nome como texto), marca a escolhida e emite a mudança', () => {
    montar({ grupo: 'pendentes', aplicacaoId: 'a2' });
    const botao = el.querySelector<HTMLButtonElement>('[data-testid="filtro-aplicacao"]')!;
    const abrir = () => {
      botao.click();
      fixture.detectChanges();
    };
    expect(botao.textContent!.trim()).toBe('Portal <b>do</b> Cliente');
    expect(botao.querySelector('b')).toBeNull();

    abrir();
    el.querySelector<HTMLInputElement>('[data-testid="opcao-aplicacao"][value="a1"]')!.click();
    fixture.detectChanges();
    abrir();
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent!.trim() === 'Limpar seleção')!.click();

    expect(emitidos).toEqual([{ aplicacaoId: 'a1' }, { aplicacaoId: undefined }]);
  });

  it('a busca espera a pessoa parar de digitar: uma consulta por pausa', () => {
    vi.useFakeTimers();
    montar();
    const busca = el.querySelector<HTMLInputElement>('[data-testid="filtro-busca"]')!;

    for (const texto of ['s', 'sq', 'sql']) {
      busca.value = texto;
      busca.dispatchEvent(new Event('input'));
      vi.advanceTimersByTime(100);
    }
    expect(emitidos).toEqual([]);

    vi.advanceTimersByTime(300);
    expect(emitidos).toEqual([{ busca: 'sql' }]);
  });

  it('a busca do filtro aparece no campo', () => {
    montar({ grupo: 'todas', busca: 'csharp' });

    expect(el.querySelector<HTMLInputElement>('[data-testid="filtro-busca"]')!.value).toBe('csharp');
  });
});
