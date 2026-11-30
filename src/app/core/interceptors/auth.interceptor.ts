import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.accessToken();
  const apiBaseUrl = environment.apiBaseUrl.replace(/\/$/, '');
  const isApiRequest =
    req.url === apiBaseUrl ||
    req.url.startsWith(`${apiBaseUrl}/`) ||
    req.url.startsWith(`${apiBaseUrl}?`);
  const isPublicAuthRequest =
    req.url === `${apiBaseUrl}/auth/login` || req.url === `${apiBaseUrl}/auth/register`;

  const authReq =
    token && isApiRequest && !isPublicAuthRequest
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (isApiRequest && error.status === 401) {
        authService.handleUnauthorized();
      }
      return throwError(() => error);
    }),
  );
};
