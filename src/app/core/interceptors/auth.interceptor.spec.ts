import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../auth/auth.service';
import { authInterceptor } from './auth.interceptor';

@Component({ standalone: true, template: '' })
class TestRouteComponent {}

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let authService: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'auth/login', component: TestRouteComponent }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => httpTesting.verify());

  function signIn(): void {
    authService.login({ email: 'person@example.test', password: 'password' }).subscribe();
    const request = httpTesting.expectOne('/api/v1/auth/login');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({
      accessToken: 'test-access-token',
      refreshToken: null,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
    });
  }

  it('attaches the access token to protected API requests and clears it on 401', () => {
    signIn();

    http.get('/api/v1/users/me').subscribe({ error: () => undefined });
    const request = httpTesting.expectOne('/api/v1/users/me');
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    request.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(authService.isAuthenticated()).toBe(false);
  });

  it('keeps the session for 403 and does not attach credentials to non-API requests', () => {
    signIn();

    http.get('/api/v1/reports/travel').subscribe({ error: () => undefined });
    const forbiddenRequest = httpTesting.expectOne('/api/v1/reports/travel');
    expect(forbiddenRequest.request.headers.get('Authorization')).toBe('Bearer test-access-token');
    forbiddenRequest.flush({}, { status: 403, statusText: 'Forbidden' });
    expect(authService.isAuthenticated()).toBe(true);

    http.get('https://example.test/public').subscribe();
    const publicRequest = httpTesting.expectOne('https://example.test/public');
    expect(publicRequest.request.headers.has('Authorization')).toBe(false);
    publicRequest.flush({});
  });

  it('keeps login public when a previous access token is present', () => {
    localStorage.setItem('aurelis-access-token', 'existing-access-token');
    authService = TestBed.inject(AuthService);

    authService.login({ email: 'person@example.test', password: 'password' }).subscribe();
    const loginRequest = httpTesting.expectOne('/api/v1/auth/login');
    expect(loginRequest.request.method).toBe('POST');
    expect(loginRequest.request.headers.has('Authorization')).toBe(false);
    loginRequest.flush({
      accessToken: 'new-access-token',
      refreshToken: null,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
    });
  });

  it('retains the session after a network failure', () => {
    signIn();
    http.get('/api/v1/users/me').subscribe({ error: () => undefined });
    const request = httpTesting.expectOne('/api/v1/users/me');
    request.error(new ProgressEvent('error'));

    expect(authService.isAuthenticated()).toBe(true);
    expect(authService.accessToken()).toBe('test-access-token');
  });

  it('handles repeated 401 responses without repeated logout navigation', () => {
    signIn();
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get('/api/v1/users/me').subscribe({ error: () => undefined });
    httpTesting
      .expectOne('/api/v1/users/me')
      .flush({}, { status: 401, statusText: 'Unauthorized' });
    http.get('/api/v1/users/me').subscribe({ error: () => undefined });
    httpTesting
      .expectOne('/api/v1/users/me')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(authService.isAuthenticated()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/auth/login']);
  });
});
