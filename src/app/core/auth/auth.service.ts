import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginRequest, LoginResponse, RegisterRequest } from '../../shared/models/auth.model';
import { UserResponse } from '../../shared/models/user.model';
import { isUserRole, UserRole } from '../../shared/models/role.model';
import { UserApiService } from '../services/user-api.service';
import { StorageService } from '../services/storage.service';

const TOKEN_STORAGE_KEY = 'aurelis-access-token';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly storage = inject(StorageService);
  private readonly userApi = inject(UserApiService);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly tokenState = signal<string | null>(this.loadStoredToken());
  private readonly currentUserState = signal<UserResponse | null>(null);

  readonly accessToken = this.tokenState.asReadonly();
  readonly currentUser = this.currentUserState.asReadonly();
  readonly isAuthenticated = computed(() => this.tokenState() !== null);
  /** Role hints decoded from the signed access token for UI only; the API remains authoritative. */
  readonly roleHints = computed(() => this.readRoleHints(this.tokenState()));

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiBaseUrl}/auth/login`, request).pipe(
      tap((response) => {
        this.tokenState.set(response.accessToken);
        this.storage.setItem(TOKEN_STORAGE_KEY, response.accessToken);
      }),
      catchError((httpError) => throwError(() => this.extractErrorMessage(httpError))),
    );
  }

  register(request: RegisterRequest): Observable<UserResponse> {
    return this.http
      .post<UserResponse>(`${environment.apiBaseUrl}/auth/register`, request)
      .pipe(catchError((httpError) => throwError(() => this.extractErrorMessage(httpError))));
  }

  loadProfile(): Observable<UserResponse> {
    return this.userApi.getMyProfile().pipe(tap((user) => this.currentUserState.set(user)));
  }

  logout(): void {
    this.tokenState.set(null);
    this.currentUserState.set(null);
    this.storage.removeItem(TOKEN_STORAGE_KEY);
    this.router.navigate(['/auth/login']);
  }

  handleUnauthorized(): void {
    if (this.tokenState() !== null) {
      this.logout();
    }
  }

  private loadStoredToken(): string | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }
    return this.storage.getItem(TOKEN_STORAGE_KEY);
  }

  private readRoleHints(token: string | null): readonly UserRole[] {
    if (!token) return [];
    try {
      const payload = token.split('.')[1];
      if (!payload) return [];
      const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
      const binary = globalThis.atob(padded);
      const json = decodeURIComponent(
        Array.from(
          binary,
          (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`,
        ).join(''),
      );
      const decoded: unknown = JSON.parse(json);
      if (typeof decoded !== 'object' || decoded === null || !('authorities' in decoded)) return [];
      const authorities = decoded.authorities;
      if (!Array.isArray(authorities)) return [];
      return [
        ...new Set(
          authorities
            .filter((authority): authority is string => typeof authority === 'string')
            .map((authority) => (authority.startsWith('ROLE_') ? authority.slice(5) : authority))
            .filter(isUserRole),
        ),
      ];
    } catch {
      return [];
    }
  }

  private extractErrorMessage(httpError: unknown): Error {
    const body =
      httpError instanceof HttpErrorResponse && typeof httpError.error === 'object'
        ? httpError.error
        : null;
    const responseMessage =
      body !== null && 'message' in body && typeof body.message === 'string' ? body.message : null;
    const message =
      responseMessage ??
      (httpError instanceof HttpErrorResponse ? httpError.statusText : null) ??
      'An unexpected error occurred.';
    return new Error(message);
  }
}
