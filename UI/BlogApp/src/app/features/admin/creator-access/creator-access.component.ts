import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { CreatorAccessRequest } from './creator-access-request.model';
import { CreatorAccessService } from './creator-access.service';

@Component({
  selector: 'app-creator-access',
  templateUrl: './creator-access.component.html',
  styleUrls: ['./creator-access.component.css']
})
export class CreatorAccessComponent implements OnInit, OnDestroy {
  requests: CreatorAccessRequest[] = [];
  isLoading = true;
  errorMessage = '';
  toastMessage = '';
  processingUserIds = new Set<string>();
  private toastTimeout?: ReturnType<typeof setTimeout>;

  constructor(private creatorAccessService: CreatorAccessService) {}

  ngOnInit(): void {
    this.loadRequests();
  }

  handleRequest(request: CreatorAccessRequest, isApproved: boolean): void {
    if (this.processingUserIds.has(request.userId)) {
      return;
    }

    this.errorMessage = '';
    this.processingUserIds.add(request.userId);

    this.creatorAccessService.handleRequest(request.userId, isApproved).subscribe({
      next: response => {
        this.requests = this.requests.filter(item => item.userId !== request.userId);
        this.showToast(response.message);
        this.processingUserIds.delete(request.userId);
      },
      error: error => {
        console.error('Unable to process the creator access request.', error);
        this.errorMessage = this.getErrorMessage(error);
        this.processingUserIds.delete(request.userId);
      }
    });
  }

  private loadRequests(): void {
    this.creatorAccessService.getPendingRequests().subscribe({
      next: requests => {
        this.requests = requests;
        this.isLoading = false;
      },
      error: error => {
        console.error('Unable to load creator access requests.', error);
        this.errorMessage = this.getErrorMessage(error);
        this.isLoading = false;
      }
    });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const detail = error.error?.detail ?? error.error?.message;
      if (typeof detail === 'string') {
        return detail;
      }
    }

    return 'The creator access request could not be processed. Please try again.';
  }

  ngOnDestroy(): void {
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }
  }

  private showToast(message: string): void {
    this.toastMessage = message;
    if (this.toastTimeout) {
      clearTimeout(this.toastTimeout);
    }

    this.toastTimeout = setTimeout(() => {
      this.toastMessage = '';
      this.toastTimeout = undefined;
    }, 4000);
  }
}
