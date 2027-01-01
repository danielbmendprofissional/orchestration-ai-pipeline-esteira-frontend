import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { BrnSheetImports } from '@spartan-ng/brain/sheet';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { lucideCheck, lucideChevronRight, lucideClock, lucideLock, lucideShield, lucideX } from '@ng-icons/lucide';
import { PaginacaoComponent } from '../../../shared/ui/paginacao/paginacao.component';
import { paginar } from '../../../shared/ui/paginacao/paginar';
import type { ResultadoComando } from '../aplicacoes.service';
import type { ProjetoResumo } from '../aplicacoes.tipos';

import { OrdenarColuna, ordenar } from '../../../shared/ui/ordenar/ordenar';
const MODOS = [
  { id: 'completo', nome: 'Completo', texto: 'Ataca as rotas e os formulários e grava dados no QA. Até 15 minutos de scan.' },
  { id: 'superficial', nome: 'Superficial', texto: 'Só observa as respostas, sem atacar. Poucos minutos.' },
  { id: 'desligado', nome: 'Desligado', texto: 'Não roda o DAST em nenhum ambiente.' },
] as const;

/**
 * Aba DAST (ADR-0031): o scan de cada Projeto. Os repositórios da própria Esteira chegam sem `scan` e não aparecem:
 * a escolha deles fica no .gitlab-ci.yml.
 */
@Component({
  selector: 'est-dast-aba',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [OrdenarColuna, HlmSheetImports, BrnSheetImports, NgIcon, RouterLink, PaginacaoComponent],
  providers: [provideIcons({ lucideCheck, lucideChevronRight, lucideClock, lucideLock, lucideShield, lucideX })],
  template: `
    @if (!podeEditar()) {
      <div class="so-leitura"><ng-icon class="i" name="lucideLock" aria-hidden="true" />Somente leitura · quem altera: Aprovador técnico ou MOR</div>
    }
    <div class="box tw">
      <table class="clic">
        <thead>
          <tr><th [attr.aria-sort]="ordem.aria('projeto')"><est-ordenar [sentido]="ordem.sentido('projeto')" (alternar)="ordem.por('projeto')">Projeto</est-ordenar></th><th [attr.aria-sort]="ordem.aria('scan')"><est-ordenar [sentido]="ordem.sentido('scan')" (alternar)="ordem.por('scan')">Scan no QA</est-ordenar></th><th><span class="sr-only">Abrir</span></th></tr>
        </thead>
        <tbody>
          @for (p of paginas.visiveis(); track p.id) {
            <tr tabindex="0" [title]="(podeEditar() ? 'Editar o scan de ' : 'Ver o scan de ') + p.caminho" (click)="abrir(p)" (keydown.enter)="abrir(p)">
              <td class="mono">{{ p.caminho }}</td>
              <td>{{ nome(p.scan) }}</td>
              <td class="dir"><ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></td>
            </tr>
          } @empty {
            <tr><td colspan="3">Nenhum projeto com scan escolhido por aqui.</td></tr>
          }
        </tbody>
      </table>
      @if (paginas.total() > 5) {
        <est-paginacao [pagina]="paginas.pagina()" [totalPaginas]="paginas.totalPaginas()" [total]="paginas.total()" [tamanho]="paginas.tamanho()" (irPara)="paginas.irPara($event)" (mudarTamanho)="paginas.mudarTamanho($event)" />
      }
    </div>
    <p class="obs-scan"><ng-icon class="i" name="lucideShield" aria-hidden="true" />Completo ou superficial vale para o QA; em HML e produção o scan é sempre superficial. Crítica e alta barram em QA e HML; em produção só avisa. Desligado vale para todos os ambientes.</p>
    @if (auditoria()) {
      <div class="links">
        <a class="link-aud" routerLink="/auditoria" [queryParams]="{ app: aplicacaoId(), cat: 'politica' }"><ng-icon class="i" name="lucideClock" aria-hidden="true" />Quem mudou o scan e quando: ver na auditoria<ng-icon class="i" name="lucideChevronRight" aria-hidden="true" /></a>
      </div>
    }

    <hlm-sheet side="right" [state]="aberto() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <div class="gaveta" *hlmSheetPortal>
        @if (aberto(); as p) {
          <div class="dh">
            <div>
              <span class="pill"><span class="mono">{{ p.caminho }}</span></span>
              <h2 brnSheetTitle>Scan DAST no QA</h2>
            </div>
            <button type="button" class="x" aria-label="Fechar" (click)="fechar()"><ng-icon class="i" name="lucideX" aria-hidden="true" /></button>
          </div>
          <form novalidate (submit)="gravar($event)">
            <div class="modos" role="radiogroup" aria-label="Scan no QA">
              @for (m of modos; track m.id) {
                <label class="modo" [class.on]="escolha() === m.id">
                  <input type="radio" name="scan" [value]="m.id" [checked]="escolha() === m.id" [disabled]="!podeEditar()" (change)="escolha.set(m.id)" />
                  <span><b>{{ m.nome }}</b><small>{{ m.texto }}</small></span>
                </label>
              }
            </div>
            @if (escolha() === 'desligado') {
              <p class="obs-scan" role="status">Sem scan, nada desse projeto é testado em execução, em nenhum ambiente.</p>
            }
            @if (mensagem(); as aviso) { <p class="erro-tx" role="alert">{{ aviso }}</p> }
          </form>
          <div class="acoes dir">
            <button type="button" class="btn g" (click)="fechar()">{{ podeEditar() ? 'Cancelar' : 'Fechar' }}</button>
            @if (podeEditar()) {
              <button type="button" class="btn p" [disabled]="escolha() === p.scan || enviando()" (click)="gravar($event)"><ng-icon class="i" name="lucideCheck" aria-hidden="true" />Salvar</button>
            }
          </div>
        }
      </div>
    </hlm-sheet>
  `,
})
export class DastAbaComponent {
  readonly projetos = input.required<ProjetoResumo[]>();
  readonly podeEditar = input(false);
  readonly salvar = input.required<(projetoId: string, scan: string) => Promise<ResultadoComando>>();
  readonly aplicacaoId = input('');
  readonly auditoria = input(false);

  protected readonly modos = MODOS;
  private readonly comScan = computed(() => this.projetos().filter((p) => !!p.scan));
  protected readonly ordem = ordenar(this.comScan, { projeto: (p) => p.caminho, scan: (p) => this.nome(p.scan), criado: (p) => p.id }, { coluna: 'criado', sentido: 'desc' });
  protected readonly paginas = paginar(this.ordem.linhas);

  protected readonly aberto = signal<ProjetoResumo | null>(null);
  protected readonly escolha = signal('superficial');
  protected readonly mensagem = signal<string | null>(null);
  protected readonly enviando = signal(false);

  protected nome(scan: string | null | undefined): string {
    return MODOS.find((m) => m.id === scan)?.nome ?? scan ?? '';
  }

  protected abrir(projeto: ProjetoResumo): void {
    this.escolha.set(projeto.scan ?? 'superficial');
    this.mensagem.set(null);
    this.aberto.set(projeto);
  }

  protected fechar(): void {
    this.aberto.set(null);
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado !== 'open') this.fechar();
  }

  protected async gravar(evento: Event): Promise<void> {
    evento.preventDefault();
    const projeto = this.aberto();
    if (!projeto?.id || !this.podeEditar() || this.escolha() === projeto.scan) return;
    this.mensagem.set(null);
    this.enviando.set(true);
    try {
      const resultado = await this.salvar()(projeto.id, this.escolha());
      if (resultado.ok) this.fechar();
      else this.mensagem.set(resultado.mensagem ?? 'Não foi possível salvar o scan.');
    } finally {
      this.enviando.set(false);
    }
  }
}
