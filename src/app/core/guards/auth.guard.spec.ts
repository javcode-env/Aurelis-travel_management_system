import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { authGuard, dashboardForRoles, roleGuard } from './auth.guard';

function tokenWithAuthorities(authorities: readonly string[]): string {
  return `header.${btoa(JSON.stringify({ authorities }))}.signature`;
}

describe('authGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient()],
    });
  });

  it('redirects unauthenticated requests to /auth/login', () => {
    const router = TestBed.inject(Router);
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/auth/login');
  });

  it('allows a protected route when the access token is present', () => {
    localStorage.setItem('aurelis-access-token', tokenWithAuthorities(['ROLE_EMPLOYEE']));
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

    expect(result).toBe(true);
    localStorage.clear();
  });

  it('allows role-specific routes only when the token contains a supported role hint', () => {
    localStorage.setItem('aurelis-access-token', tokenWithAuthorities(['ROLE_FINANCE']));
    const router = TestBed.inject(Router);
    const allowed = TestBed.runInInjectionContext(() =>
      roleGuard(['FINANCE'])({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    const denied = TestBed.runInInjectionContext(() =>
      roleGuard(['MANAGER'])({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );

    expect(allowed).toBe(true);
    expect(denied instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(denied as UrlTree)).toBe('/app/unauthorized');
    localStorage.clear();
  });

  it('uses a stable role landing precedence for multiple JWT authorities', () => {
    expect(dashboardForRoles(['EMPLOYEE'])).toBe('/app/employee');
    expect(dashboardForRoles(['MANAGER', 'EMPLOYEE'])).toBe('/app/manager');
    expect(dashboardForRoles(['FINANCE', 'MANAGER'])).toBe('/app/finance');
    expect(dashboardForRoles(['ADMIN', 'FINANCE'])).toBe('/app/admin');
  });
});
