import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error-message';

describe('apiErrorMessage', () => {
  it('uses the backend error envelope message for validation failures', () => {
    const error = new HttpErrorResponse({
      status: 400,
      statusText: 'Bad Request',
      url: '/api/v1/auth/login',
      error: {
        timestamp: '2026-11-26T10:00:00Z',
        status: 400,
        error: 'Bad Request',
        message: 'Email must be valid',
        path: '/api/v1/auth/login',
      },
    });

    expect(apiErrorMessage(error, 'Fallback')).toBe('Email must be valid');
  });

  it('returns the permission message for 403 and a fallback for network errors', () => {
    expect(
      apiErrorMessage(new HttpErrorResponse({ status: 403, statusText: 'Forbidden' }), 'Fallback'),
    ).toBe('You do not have permission to view this information.');
    expect(
      apiErrorMessage(
        new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }),
        'Fallback',
      ),
    ).toBe('Unknown Error');
    expect(apiErrorMessage(new Error('private detail'), 'Fallback')).toBe('Fallback');
  });
});
