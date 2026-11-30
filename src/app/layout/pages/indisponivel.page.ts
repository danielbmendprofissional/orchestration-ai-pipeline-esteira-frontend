import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { AuthService } from '../../core/auth/auth.service';
import { returnUrlSeguro } from '../../core/auth/return-url';

/** Fora do shell e sem `authGuard`: o provedor de login está fora do ar, não há sessão para mostrar menu. */
@Component({
  selector: 'est-indisponivel-page',
  imports: [HlmButtonImports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 class="text-3xl font-semibold tracking-tight text-fg">Serviço de login indisponível</h1>
      <p role="status" class="mt-2 max-w-prose text-fg-muted">
        @if (tentouEFalhou()) {
          O serviço de login ainda está indisponível. Tente de novo em instantes.
        } @else {
          O serviço de login está indisponível. Tente de novo em instantes.
        }
      </p>
      <button hlmBtn type="button" class="mt-4" [disabled]="tentando()" (click)="tentarDeNovo()">Tentar de novo</button>
    </main>
  `,
})
export class IndisponivelPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly returnUrl = inject(ActivatedRoute).snapshot.queryParamMap.get('returnUrl');

  protected readonly tentando = signal(false);
  protected readonly tentouEFalhou = signal(false);

  protected async tentarDeNovo(): Promise<void> {
    if (this.tentando()) return;
    this.tentando.set(true);
    try {
      await this.auth.carregar();
      if (this.auth.usuario()) {
        await this.router.navigateByUrl(returnUrlSeguro(this.returnUrl));
      } else {
        this.tentouEFalhou.set(this.auth.indisponivel());
      }
    } finally {
      this.tentando.set(false);
    }
  }
}
