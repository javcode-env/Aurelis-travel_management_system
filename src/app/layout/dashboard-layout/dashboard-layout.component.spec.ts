import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { AuthFacadeService } from '../../features/auth/services/auth-facade.service';
import { UserResponse } from '../../shared/models/user.model';
import { DashboardLayoutComponent } from './dashboard-layout.component';

const currentUser: UserResponse = {
  id: 9,
  email: 'finance@example.test',
  displayName: 'Finley Finance',
  departmentId: 4,
  managerUserId: null,
  active: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
};

describe('DashboardLayoutComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardLayoutComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthFacadeService,
          useValue: {
            currentUser: signal(currentUser),
            roleHints: signal(['FINANCE']),
            loadProfile: () => of(currentUser),
            logout: vi.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  it('renders profile context and role appropriate navigation', () => {
    const fixture = TestBed.createComponent(DashboardLayoutComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Finley Finance');
    expect(element.textContent).toContain('FINANCE');
    expect(element.textContent).toContain('Expense Review');
    expect(element.textContent).not.toContain('Team Approvals');
  });

  it('opens the mobile navigation drawer through its accessible toggle', () => {
    const fixture = TestBed.createComponent(DashboardLayoutComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector(
      '[aria-label="Toggle workspace navigation"]',
    ) as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('.dashboard-shell__sidebar--open')).toBeTruthy();
  });

  it('allows the desktop sidebar to be collapsed and restored', () => {
    const fixture = TestBed.createComponent(DashboardLayoutComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector('.dashboard-shell__desktop-menu-btn') as HTMLButtonElement;
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('.dashboard-shell__sidebar--collapsed')).toBeTruthy();
  });
});
