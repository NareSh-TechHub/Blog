export interface CreatorAccessRequest {
  userId: string;
  userName: string;
  requestedAt: string;
}

export interface CreatorAccessDecision {
  message: string;
  userId: string;
  email: string;
  approved: boolean;
}
