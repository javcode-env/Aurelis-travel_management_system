import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { UserApiService } from '../../core/services/user-api.service';
import { UserResponse } from '../../shared/models/user.model';
import { ProfileComponent } from './profile.component';

const profile: UserResponse = {
  id: 7,
  email: 'alex@aurelis.example',
  displayName: 'Alex Morgan',
  departmentId: 12,
  managerUserId: 3,
  active: true,
  createdAt: '2026-01-02T10:00:00Z',
  updatedAt: '2026-02-03T10:00:00Z',
};

describe('ProfileComponent', () => {
  let api: { getMyProfile: ReturnType<typeof vi.fn>; updateMyProfile: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = { getMyProfile: vi.fn(() => of(profile)), updateMyProfile: vi.fn(() => of(profile)) };
    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [provideHttpClient(), { provide: UserApiService, useValue: api }],
    }).compileComponents();
  });

  it('loads and displays the current profile', () => {
    const fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    expect(api.getMyProfile).toHaveBeenCalledOnce();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Alex Morgan');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('alex@aurelis.example');
  });

  it('validates and updates editable profile fields while preserving other DTO values', () => {
    const fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      startEditing: () => void;
      save: () => void;
      form: {
        controls: {
          displayName: { setValue: (value: string) => void };
          email: { setValue: (value: string) => void };
        };
      };
    };
    component.startEditing();
    component.form.controls.displayName.setValue('');
    component.save();
    expect(api.updateMyProfile).not.toHaveBeenCalled();
    component.form.controls.displayName.setValue('Jordan Lee');
    component.form.controls.email.setValue('jordan@aurelis.example');
    component.save();
    fixture.detectChanges();

    expect(api.updateMyProfile).toHaveBeenCalledWith({
      email: 'jordan@aurelis.example',
      displayName: 'Jordan Lee',
      departmentId: 12,
      managerUserId: 3,
      active: true,
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Your profile has been updated.',
    );
  });
});
