import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { TravelAmendmentSnapshot } from '../../../shared/models/dashboard.model';

@Component({
  selector: 'app-itinerary-snapshot',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  template: `
    <section class="snapshot aurelis-card" [attr.aria-label]="title">
      <h3>{{ title }}</h3>
      @if (snapshot) {
        <dl class="snapshot__summary">
          <div><dt>Destination</dt><dd>{{ snapshot.destination }}</dd></div>
          <div><dt>Purpose</dt><dd>{{ snapshot.purpose }}</dd></div>
          <div><dt>Dates</dt><dd>{{ snapshot.startDate | date:'mediumDate' }} – {{ snapshot.endDate | date:'mediumDate' }}</dd></div>
          <div><dt>Budget</dt><dd>{{ snapshot.estimatedBudget | currency:snapshot.currency:'code':'1.0-2' }}</dd></div>
          <div><dt>Class</dt><dd>{{ snapshot.travelClass.replaceAll('_', ' ') }}</dd></div>
          <div><dt>Time zone</dt><dd>{{ snapshot.tripTimezone }}</dd></div>
        </dl>
        <h4>Travel segments <span>{{ snapshot.segments.length }}</span></h4>
        @if (snapshot.segments.length) {
          <ul class="snapshot__items">
            @for (segment of snapshot.segments; track $index) {
              <li><strong>{{ segment.mode.replaceAll('_', ' ') }}</strong><span>{{ segment.origin }} → {{ segment.destination }}</span><small>{{ segment.departureUtc | date:'medium' }} – {{ segment.arrivalUtc | date:'shortTime' }}</small>@if (segment.bookingReference) { <small>Booking ref: {{ segment.bookingReference }}</small> }</li>
            }
          </ul>
        } @else { <p class="empty-note">No segments are included.</p> }
        <h4>Stays <span>{{ snapshot.stays.length }}</span></h4>
        @if (snapshot.stays.length) {
          <ul class="snapshot__items">
            @for (stay of snapshot.stays; track $index) {
              <li><strong>{{ stay.propertyName }}</strong><span>{{ stay.address }}</span><small>{{ stay.checkinUtc | date:'medium' }} – {{ stay.checkoutUtc | date:'medium' }}</small></li>
            }
          </ul>
        } @else { <p class="empty-note">No stays are included.</p> }
      } @else {
        <p class="empty-note">The current backend access scope does not provide this effective itinerary snapshot.</p>
      }
    </section>
  `,
  styles: [`
    .snapshot { min-width: 0; padding: var(--space-4); border-radius: var(--radius-lg); }
    h3 { margin: 0 0 var(--space-3); color: var(--text-primary); font-size: var(--text-md); }
    h4 { display: flex; justify-content: space-between; gap: var(--space-2); margin: var(--space-4) 0 var(--space-2); color: var(--text-primary); font-size: var(--text-sm); }
    h4 span { color: var(--text-muted); }
    .snapshot__summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); gap: var(--space-3); margin: 0; }
    dt, .snapshot__items small, .empty-note { color: var(--text-muted); font-size: var(--text-xs); }
    dd { margin: var(--space-1) 0 0; color: var(--text-primary); font-size: var(--text-sm); overflow-wrap: anywhere; }
    .snapshot__items { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .snapshot__items li { display: grid; gap: .2rem; min-width: 0; padding: var(--space-3); border: 1px solid var(--glass-border); border-radius: var(--radius-md); background: var(--glass-bg-subtle); }
    .snapshot__items strong, .snapshot__items span { color: var(--text-primary); font-size: var(--text-sm); overflow-wrap: anywhere; }
    .empty-note { margin: var(--space-2) 0 0; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItinerarySnapshotComponent {
  @Input({ required: true }) title = 'Itinerary';
  @Input() snapshot: TravelAmendmentSnapshot | null = null;
}
