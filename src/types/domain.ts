export type AppRole = "admin" | "participant";
export type ExchangeStatus =
  | "draft"
  | "registration_open"
  | "registration_closed"
  | "scheduled"
  | "drawing"
  | "drawn"
  | "completed";
export type WishPriority = "low" | "medium" | "high";

export interface FamilySummary {
  id: string;
  name: string;
  photoUrl?: string;
  memberCount: number;
}
export interface ExchangeSummary {
  id: string;
  familyId: string;
  name: string;
  status: ExchangeStatus;
  timezone: string;
  drawAt: string;
  deliveryAt: string;
  registrationDeadline: string;
  budgetMin: number;
  budgetMax: number;
  location?: string;
  description?: string;
  rules?: string;
}
export interface WishlistItem {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  estimatedPrice?: number;
  purchaseUrl?: string;
  size?: string;
  color?: string;
  priority: WishPriority;
  isFavorite: boolean;
}
export interface AnonymousMessage {
  id: string;
  body: string;
  sentAt: string;
  author: "me" | "secret-santa";
}
export interface DemoParticipant {
  id: string;
  displayName: string;
  initials: string;
  color: string;
  confirmed: boolean;
}
export interface AssignmentReveal {
  recipientName: string;
  recipientAvatarUrl?: string;
  wishes: WishlistItem[];
}
export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt?: string;
  kind: "system" | "message" | "draw";
  exchangeId?: string;
}
