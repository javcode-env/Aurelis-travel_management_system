import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { TravelRequestSummaryResponse } from '../../shared/models/travel-request.model';

@Component({
  selector: 'app-employee-itinerary-index',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <section class="itinerary-index">
      <header><div><p class="eyebrow">Employee travel</p><h1>My itineraries</h1><p>Choose a trip to view or manage its itinerary details and travel history.</p></div><a class="aurelis-btn aurelis-btn--secondary" routerLink="/app/employee/travel-requests">All travel requests</a></header>
      @if (loading()) { <p class="state" role="status">Loading your trip list…</p> }
      @else if (error()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ error() }}</div> }
      @else if (requests()?.items?.length) { <div class="trip-list aurelis-card">@for (trip of requests()!.items; track trip.id) { <a [routerLink]="['/app/employee/travel-requests',trip.id]"><span class="trip-icon" aria-hidden="true">✈</span><span><strong>{{ trip.destination }}</strong><small>Request #{{ trip.id }} · {{ trip.startDate | date:'mediumDate' }} – {{ trip.endDate | date:'mediumDate' }}</small></span><span class="status">{{ trip.status.replaceAll('_',' ') }}</span><span aria-hidden="true">→</span></a> }</div> }
      @else { <div class="empty aurelis-card"><h2>No trips to plan yet</h2><p>Create or submit a travel request to start preparing itinerary details.</p><a class="aurelis-btn aurelis-btn--primary" routerLink="/app/employee/travel-requests/new">Create a travel request</a></div> }
      <p class="scope-note">Flight segments, stays, and itinerary amendments are managed from each travel request. The backend exposes itinerary details by travel request ID, not as a separate itinerary directory.</p>
    </section>
  `,
  styles: [`
    .itinerary-index{display:grid;gap:var(--space-5);max-width:68rem}header{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-4)}h1,h2,p{margin:0}h1{color:var(--text-primary);font-size:var(--text-2xl)}header p:not(.eyebrow){margin-top:var(--space-2);color:var(--text-secondary);font-size:var(--text-sm)}.eyebrow{margin-bottom:var(--space-2);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.1em;text-transform:uppercase}.trip-list{padding:0 var(--space-4);border-radius:var(--radius-xl)}.trip-list>a{display:grid;grid-template-columns:2.5rem minmax(0,1fr) auto auto;align-items:center;gap:var(--space-3);padding:var(--space-4) 0;border-bottom:1px solid var(--grid-line);color:var(--text-secondary);text-decoration:none}.trip-list>a:last-child{border-bottom:0}.trip-list>a:hover{background:var(--glass-bg)}.trip-icon{display:grid;place-items:center;width:2.3rem;height:2.3rem;border-radius:.75rem;background:var(--glass-bg-elevated);color:var(--brand-primary)}.trip-list strong,.trip-list small{display:block}.trip-list strong{color:var(--text-primary);font-size:var(--text-sm)}.trip-list small{margin-top:.25rem;color:var(--text-muted);font-size:var(--text-xs)}.status{padding:.3rem .55rem;border:1px solid var(--glass-border);border-radius:99px;font-size:var(--text-xs)}.empty{display:grid;justify-items:center;gap:var(--space-3);padding:var(--space-6);border-radius:var(--radius-xl);text-align:center}.empty h2{color:var(--text-primary)}.empty p,.scope-note,.state{color:var(--text-secondary);font-size:var(--text-sm);line-height:1.55}.scope-note{padding:var(--space-3) var(--space-4);border-left:2px solid var(--brand-primary);background:var(--glass-bg);}@media(max-width:620px){header{align-items:flex-start;flex-direction:column}.trip-list{padding:0 var(--space-3)}.trip-list>a{grid-template-columns:2.3rem minmax(0,1fr) auto}.trip-list>a>span:last-child{display:none}.status{font-size:.65rem}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmployeeItineraryIndexComponent implements OnInit {
  private readonly api = inject(TravelRequestApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly requests = signal<PageResponse<TravelRequestSummaryResponse> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  ngOnInit(): void {
    this.api.listMine(0, 50).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (value) => { this.requests.set(value); this.loading.set(false); },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Unable to load your trip list.')); this.loading.set(false); },
    });
  }
}
