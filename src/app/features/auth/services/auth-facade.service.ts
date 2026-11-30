import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { LoginRequest, LoginResponse, RegisterRequest } from '../../../shared/models/auth.model';
import { UserResponse } from '../../../shared/models/user.model';

@Injectable({
  providedIn: 'root',
})
export class AuthFacadeService {
  private readonly authService = inject(AuthService);

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly currentUser = this.authService.currentUser;
  readonly roleHints = this.authService.roleHints;

  signIn(credentials: LoginRequest): Observable<LoginResponse> {
    return this.authService.login(credentials);
  }

  register(request: RegisterRequest): Observable<UserResponse> {
    return this.authService.register(request);
  }

  loadProfile(): Observable<UserResponse> {
    return this.authService.loadProfile();
  }

  logout(): void {
    this.authService.logout();
  }
}
