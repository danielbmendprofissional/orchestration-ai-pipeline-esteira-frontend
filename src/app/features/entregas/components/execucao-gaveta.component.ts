import { ChangeDetectionStrategy, Component, DestroyRef, Injector, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideCircleCheck, lucideCircleDashed, lucideCircleX, lucideExternalLink, lucideLoader, lucideRotateCcw, lucideTriangleAlert, lucideX } from '@ng-icons/lucide';
import { BrnDialogState } from '@spartan-ng/brain/dialog';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { errosDaResposta } from '../../../core/http/erro-api';
import { ExecucaoApiService, type AlvoDaExecucao, type Execucao } from '../execucao-api.service';

/** O que a gaveta mostra além do que lê da API; quem abre sabe o título, o link e se o Reexecutar existente vale. */
export interface ExecucaoAberta extends AlvoDaExecucao {
  titulo: string;
  subtitulo: string;
  pipelineUrl: string | null;
  podeReexecutar: boolean;
}

const INTERVALO_MS = 5000;

const PASSO: Record<string, { texto: string; icone: string; classe: string }> = {
  ok: { texto: 'Concluído', icone: 'lucideCircleCheck', classe: 'text-ok-fg' },
  rodando: { texto: 'Em execução', icone: 'lucideLoader', classe: 'text-run-fg' },
  falhou: { texto: 'Falhou', icone: 'lucideCircleX', classe: 'text-bad-fg' },
  aviso: { texto: 'Com aviso', icone: 'lucideTriangleAlert', classe: 'text-run-fg' },
  espera: { texto: 'Não rodou', icone: 'lucideCircleDashed', classe: 'text-fg-dim' },
};

/**
 * Gaveta de uma execução: os passos da pipeline, só as linhas que ela marca com [ERRO], o link e o que dá para repetir.
 * Relê sozinha enquanto houver passo rodando. O log é texto de terceiro: entra só por interpolação.
 */
@Component({
  selector: 'est-execucao-gaveta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgIcon, HlmSheetImports, HlmButtonImports],
  providers: [provideIcons({ lucideCircleCheck, lucideCircleDashed, lucideCircleX, lucideExternalLink, lucideLoader, lucideRotateCcw, lucideTriangleAlert, lucideX })],
  template: `
    <hlm-sheet side="right" [state]="aberta() ? 'open' : 'closed'" (stateChanged)="aoMudarEstado($event)">
      <hlm-sheet-content *hlmSheetPortal [showCloseButton]="false" class="w-full gap-0 border-line bg-surface-1 p-0 shadow-drawer sm:max-w-[34rem]">
        @if (aberta(); as a) {
          <div data-testid="execucao-gaveta" class="flex h-full min-h-0 flex-col">
            <header class="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
              <div class="flex min-w-0 flex-col gap-2">
                <h2 hlmSheetTitle class="text-xl font-semibold text-fg">{{ a.titulo }}</h2>
                <p hlmSheetDescription class="text-sm text-fg-muted">{{ a.subtitulo }}</p>
              </div>
              <button hlmBtn type="button" variant="ghost" size="icon-sm" data-testid="execucao-fechar" aria-label="Fechar" (click)="fechar.emit()">
                <ng-icon name="lucideX" size="16" aria-hidden="true" />
              </button>
            </header>

            <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
              @if (erro(); as mensagem) {
                <p data-testid="execucao-erro" role="alert" class="rounded-lg border border-bad-line bg-bad-soft px-3.5 py-2.5 text-sm text-fg-2">{{ mensagem }}</p>
              }
              @if (lida(); as l) {
                @if (l.soORegistroFalhou) {
                  <p data-testid="execucao-sem-registro" role="status" class="rounded-lg border border-line-strong bg-surface-2 px-3.5 py-2.5 text-sm text-fg-2">O que tinha de ser publicado foi publicado. Só o registro do resultado na Esteira falhou.</p>
                }
                <ul aria-label="Passos" aria-live="polite">
                  @for (p of l.passos; track $index) {
                    <li data-testid="execucao-passo" class="flex flex-col gap-2 border-b border-line py-2.5">
                      <div class="flex items-center justify-between gap-3 text-sm">
                        <span class="text-fg [overflow-wrap:anywhere]">{{ p.nome }}</span>
                        <span class="inline-flex shrink-0 items-center gap-1.5 font-semibold" [class]="passo(p.estado).classe">
                          <ng-icon [name]="passo(p.estado).icone" size="15" aria-hidden="true" [class.motion-safe:animate-spin]="p.estado === 'rodando'" />{{ passo(p.estado).texto }}
                        </span>
                      </div>
                      @if (p.erros.length) {
                        <pre data-testid="execucao-linhas" tabindex="0" aria-label="Mensagem de erro" class="whitespace-pre-wrap rounded-lg border border-bad-line bg-rail px-3.5 py-3 font-mono text-xs text-bad-fg [overflow-wrap:anywhere]">{{ p.erros.join('\\n') }}</pre>
                      } @else if (p.estado === 'falhou') {
                        <p class="text-xs text-fg-muted">A pipeline não marcou a mensagem deste passo. Abra a pipeline para ler o log.</p>
                      }
                    </li>
                  }
                </ul>
              } @else if (!erro()) {
                <p data-testid="execucao-carregando" role="status" class="text-sm text-fg-muted">Lendo a pipeline…</p>
              }

              <div class="flex flex-wrap gap-2">
                @if (lida()?.podeRegistrarDeNovo) {
                  <button hlmBtn type="button" data-testid="execucao-registrar" [disabled]="registrando()" (click)="registrar()">
                    <ng-icon name="lucideRotateCcw" size="16" aria-hidden="true" />{{ registrando() ? 'Registrando…' : 'Registrar o resultado de novo' }}
                  </button>
                }
                @if (a.podeReexecutar) {
                  <button hlmBtn type="button" data-testid="execucao-reexecutar" (click)="reexecutar.emit(a)"><ng-icon name="lucideRotateCcw" size="16" aria-hidden="true" />Reexecutar</button>
                }
                @if (a.pipelineUrl; as url) {
                  <a hlmBtn variant="outline" data-testid="execucao-pipeline" [href]="url" target="_blank" rel="noopener noreferrer"><ng-icon name="lucideExternalLink" size="16" aria-hidden="true" />Abrir a pipeline<span class="sr-only"> (abre em nova aba)</span></a>
                }
              </div>
            </div>
          </div>
        }
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class ExecucaoGavetaComponent {
  readonly aberta = input<ExecucaoAberta | null>(null);
  readonly fechar = output<void>();
  readonly reexecutar = output<ExecucaoAberta>();

  /** Só é pedido quando a gaveta abre. */
  private readonly injector = inject(Injector);
  protected readonly lida = signal<Execucao | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly registrando = signal(false);
  private readonly chave = computed(() => {
    const a = this.aberta();
    return a ? `${a.fluxoId}|${a.etapa ?? ''}|${a.fatia ?? ''}` : null;
  });
  private consulta = 0;
  private releitura: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const chave = this.chave();
      untracked(() => {
        this.parar();
        this.lida.set(null);
        this.erro.set(null);
        this.registrando.set(false);
        if (chave) void this.ler();
      });
    });
    inject(DestroyRef).onDestroy(() => this.parar());
  }

  protected passo = (estado: string) => PASSO[estado] ?? PASSO['espera'];

  protected async registrar(): Promise<void> {
    const alvo = this.aberta();
    if (!alvo || this.registrando()) return;
    this.registrando.set(true);
    this.erro.set(null);
    try {
      await this.injector.get(ExecucaoApiService).registrarDeNovo(alvo);
      this.agendar();
    } catch (e) {
      this.erro.set(errosDaResposta(e)[0]?.message ?? 'Não foi possível registrar de novo. Tente outra vez.');
      this.registrando.set(false);
    }
  }

  private async ler(): Promise<void> {
    const alvo = this.aberta();
    if (!alvo) return;
    const minha = ++this.consulta;
    try {
      const lida = await this.injector.get(ExecucaoApiService).obter(alvo);
      if (minha !== this.consulta) return;
      this.lida.set(lida);
      if (!lida.soORegistroFalhou) this.registrando.set(false);
      if (this.registrando() || lida.passos.some((p) => p.estado === 'rodando')) this.agendar();
    } catch (e) {
      if (minha === this.consulta) this.erro.set(errosDaResposta(e)[0]?.message ?? 'Não foi possível ler a pipeline.');
    }
  }

  private agendar(): void {
    this.parar();
    this.releitura = setTimeout(() => void this.ler(), INTERVALO_MS);
  }

  private parar(): void {
    this.consulta++;
    if (this.releitura) clearTimeout(this.releitura);
    this.releitura = null;
  }

  protected aoMudarEstado(estado: BrnDialogState): void {
    if (estado === 'closed' && this.aberta()) this.fechar.emit();
  }
}
