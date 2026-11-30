import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthFacadeService } from '../../features/auth/services/auth-facade.service';
import { BrandMarkComponent } from '../../shared/components/brand-mark/brand-mark.component';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';
import { BreadcrumbsComponent } from '../../shared/components/breadcrumbs.component';
import { navigationForRoles } from '../../shared/models/navigation.model';

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    BrandMarkComponent,
    ThemeToggleComponent,
    BreadcrumbsComponent,
  ],
  templateUrl: './dashboard-layout.component.html',
  styleUrl: './dashboard-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardLayoutComponent implements OnInit {
  protected readonly authFacade = inject(AuthFacadeService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly mobileMenuOpen = signal(false);
  protected readonly sidebarCollapsed = signal(false);

  protected readonly navigationItems = computed(() => {
    return navigationForRoles(this.authFacade.roleHints());
  });
  protected readonly workspaceRole = computed(() => {
    const roles = this.authFacade.roleHints();
    return (['ADMIN', 'FINANCE', 'MANAGER', 'EMPLOYEE'] as const).find((role) => roles.includes(role)) ?? 'EMPLOYEE';
  });

  ngOnInit(): void {
    if (!this.authFacade.currentUser()) {
      this.authFacade
        .loadProfile()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ error: () => undefined });
    }
  }

  protected userInitials(): string {
    return (this.authFacade.currentUser()?.displayName ?? 'Aurelis User')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toLocaleUpperCase() ?? '')
      .join('');
  }

  protected roleLabel(): string {
    return this.authFacade.roleHints().join(' · ') || 'Authenticated user';
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  toggleDesktopSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  signOut(): void {
    if (
      typeof globalThis.confirm === 'function' &&
      !globalThis.confirm('Sign out of Aurelis Travel?')
    ) {
      return;
    }
    this.authFacade.logout();
  }
}
