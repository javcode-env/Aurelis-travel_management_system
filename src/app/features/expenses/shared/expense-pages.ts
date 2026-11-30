import { EMPTY, Observable, expand, map, reduce } from 'rxjs';
import { PageResponse } from '../../../shared/models/api.model';

/** Reads every page from an API endpoint that uses the standard PageResponse envelope. */
export function readAllPages<T>(load: (page: number) => Observable<PageResponse<T>>): Observable<T[]> {
  return load(0).pipe(
    expand((response) =>
      response.page + 1 < response.totalPages ? load(response.page + 1) : EMPTY,
    ),
    reduce((all, response) => all.concat(response.items), [] as T[]),
    map((items) => items),
  );
}
