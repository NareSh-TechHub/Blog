import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { CreatorAccessDecision, CreatorAccessRequest } from './creator-access-request.model';

@Injectable({ providedIn: 'root' })
export class CreatorAccessService {
  private readonly apiUrl = `${environment.apiBaseUrl}/api/AdminOperations`;

  constructor(private http: HttpClient) {}

  getPendingRequests(): Observable<CreatorAccessRequest[]> {
    return this.http.get<CreatorAccessRequest[]>(`${this.apiUrl}/PendingCreatorRequests`);
  }

  handleRequest(userId: string, isApproved: boolean): Observable<CreatorAccessDecision> {
    const params = new HttpParams()
      .set('userId', userId)
      .set('isApproved', isApproved);

    return this.http.post<CreatorAccessDecision>(
      `${this.apiUrl}/HandleCreatorAccessRequest`,
      null,
      { params }
    );
  }
}
