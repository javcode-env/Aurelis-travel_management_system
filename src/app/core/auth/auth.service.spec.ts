import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';

function tokenWithAuthorities(authorities: readonly string[]): string {
  const payload = btoa(JSON.stringify({ sub: 'aurelis.user@example.test', authorities }));
  return `header.${payload}.signature`;
}

describe('AuthService', () => {
  let httpTesting: HttpTestingController;
  let service: AuthService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('reads only supported role authorities from the backend access token', () => {
    const accessToken = tokenWithAuthorities(['ROLE_MANAGER', 'ROLE_ADMIN', 'ROLE_UNKNOWN']);
    service.login({ email: 'aurelis.user@example.test', password: 'password' }).subscribe();
    const request = httpTesting.expectOne('/api/v1/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      email: 'aurelis.user@example.test',
      password: 'password',
    });
    request.flush({
      accessToken,
      refreshToken: null,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
    });

    expect(service.roleHints()).toEqual(['MANAGER', 'ADMIN']);
    expect(service.accessToken()).toBe(accessToken);
    expect(localStorage.getItem('aurelis-access-token')).toBe(accessToken);
  });

  it('loads the supported profile DTO and logout clears the persisted session', () => {
    service.login({ email: 'aurelis.user@example.test', password: 'password' }).subscribe();
    httpTesting.expectOne('/api/v1/auth/login').flush({
      accessToken: tokenWithAuthorities(['ROLE_EMPLOYEE']),
      refreshToken: null,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
    });
    const profileResponse = {
      id: 3,
      email: 'aurelis.user@example.test',
      displayName: 'Aurelis User',
      departmentId: 2,
      managerUserId: null,
      active: true,
      createdAt: '2026-11-01T10:00:00',
      updatedAt: '2026-11-02T10:00:00',
    };
    service.loadProfile().subscribe();
    const profileRequest = httpTesting.expectOne('/api/v1/users/me');
    expect(profileRequest.request.method).toBe('GET');
    profileRequest.flush(profileResponse);
    expect(service.currentUser()).toEqual(profileResponse);

    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    service.logout();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem('aurelis-access-token')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/login']);
  });

  it('uses an empty role hint list when stored token claims cannot be decoded', () => {
    localStorage.setItem('aurelis-access-token', 'not-a-jwt');
    expect(TestBed.inject(AuthService).roleHints()).toEqual([]);
  });
});
