import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { AuthFacadeService } from '../../services/auth-facade.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('renders the sign-in heading and required form controls', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent).toContain('Sign in to Aurelis Travel');
    expect(element.querySelector('#login-email')).toBeTruthy();
    expect(element.querySelector('#login-password')).toBeTruthy();
  });

  it('toggles password visibility when the show/hide button is clicked', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const passwordInput = element.querySelector('#login-password') as HTMLInputElement;
    const toggleBtn = element.querySelector('.login-form__toggle-pw') as HTMLButtonElement;

    expect(passwordInput.type).toBe('password');
    toggleBtn.click();
    fixture.detectChanges();
    expect(passwordInput.type).toBe('text');
  });

  it('displays validation messages when submitting an empty form', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const form = element.querySelector('form') as HTMLFormElement;

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(element.querySelector('#login-email-error')?.textContent).toContain(
      'Email address is required.',
    );
    expect(element.querySelector('#login-password-error')?.textContent).toContain(
      'Password is required.',
    );
  });

  it('shows loading state on submit and presents an error banner when authentication fails', () => {
    const signIn$ = new Subject<never>();
    const facade = TestBed.inject(AuthFacadeService);
    const signInSpy = vi.spyOn(facade, 'signIn').mockReturnValue(signIn$.asObservable());

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    const emailInput = element.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = element.querySelector('#login-password') as HTMLInputElement;
    const submitBtn = element.querySelector('.login-form__submit') as HTMLButtonElement;
    const form = element.querySelector('form') as HTMLFormElement;

    emailInput.value = 'alex.morgan@aurelis.example';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'valid-input';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(signInSpy).toHaveBeenCalledOnce();
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.textContent).toContain('Signing in');

    signIn$.error(new Error('Authentication service is not connected yet.'));
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(false);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Authentication service is not connected yet.',
    );
  });

  it('loads the signed-in profile before navigating to the dashboard', async () => {
    const facade = TestBed.inject(AuthFacadeService);
    const router = TestBed.inject(Router);
    const signInSpy = vi.spyOn(facade, 'signIn').mockReturnValue(
      of({
        accessToken: 'test-access-token',
        refreshToken: null,
        tokenType: 'Bearer',
        expiresInSeconds: 900,
      }),
    );
    const profileSpy = vi.spyOn(facade, 'loadProfile').mockReturnValue(
      of({
        id: 1,
        email: 'alex.morgan@aurelis.example',
        displayName: 'Alex Morgan',
        departmentId: null,
        managerUserId: null,
        active: true,
        createdAt: '',
        updatedAt: '',
      }),
    );
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const emailInput = element.querySelector('#login-email') as HTMLInputElement;
    const passwordInput = element.querySelector('#login-password') as HTMLInputElement;
    emailInput.value = 'alex.morgan@aurelis.example';
    emailInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'valid-input';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (element.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(signInSpy).toHaveBeenCalledOnce();
    expect(profileSpy).toHaveBeenCalledOnce();
    expect(navigateSpy).toHaveBeenCalledWith('/app/employee');
  });
});
