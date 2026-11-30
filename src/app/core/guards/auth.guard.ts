import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { UserRole } from '../../shared/models/role.model';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree(['/auth/login']);
};

/** Prevents authenticated users from visiting auth pages (login/register). */
export const noAuthGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return true;
  }

  return router.createUrlTree([dashboardForRoles(authService.roleHints())]);
};

/** Stable landing precedence for accounts with multiple JWT authorities. */
export function dashboardForRoles(roles: readonly UserRole[]): string {
  if (roles.includes('ADMIN')) return '/app/admin';
  if (roles.includes('FINANCE')) return '/app/finance';
  if (roles.includes('MANAGER')) return '/app/manager';
  return '/app/employee';
}

export const dashboardLandingGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (!['/app/dashboard', '/app/dashboard/'].includes(state.url) && !state.url.startsWith('/app/dashboard/')) return true;
  return router.parseUrl(dashboardForRoles(authService.roleHints()));
};

/** UI navigation guard only. API authorization remains enforced by Spring Security. */
export function roleGuard(allowedRoles: readonly UserRole[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    return allowedRoles.some((role) => authService.roleHints().includes(role))
      ? true
      : router.createUrlTree(['/app/unauthorized']);
  };
}
