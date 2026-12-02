import { supabase } from "../lib/supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type {
  ExchangeSummary,
  FamilySummary,
  NotificationItem,
  WishlistItem,
} from "../types/domain";

type Profile = {
  id: string;
  display_name: string;
  avatar_path: string | null;
  notification_consent: boolean;
};
type Membership = { family_id: string; role: "admin" | "participant" };
export type WorkspaceData = {
  profile: Profile;
  families: FamilySummary[];
  memberships: Membership[];
  exchanges: ExchangeSummary[];
};

const client = () => {
  if (!supabase) throw new Error("Supabase no está configurado.");
  return supabase;
};
const toExchange = (row: Record<string, unknown>): ExchangeSummary => ({
  id: String(row.id),
  familyId: String(row.family_id),
  name: String(row.name),
  status: row.status as ExchangeSummary["status"],
  timezone: String(row.timezone),
  drawAt: String(row.draw_at ?? ""),
  deliveryAt: String(row.delivery_at),
  registrationDeadline: String(row.registration_deadline),
  budgetMin: Number(row.budget_min),
  budgetMax: Number(row.budget_max),
  location: row.location as string | undefined,
  description: row.description as string | undefined,
  rules: row.rules as string | undefined,
});
const toNotification = (item: Record<string, unknown>): NotificationItem => ({
  id: String(item.id),
  title: String(item.title),
  body: String(item.body),
  createdAt: String(item.created_at),
  readAt: item.read_at ? String(item.read_at) : undefined,
  kind:
    item.kind === "anonymous_message"
      ? "message"
      : item.kind === "draw_result"
        ? "draw"
        : "system",
  exchangeId:
    item.data &&
    typeof item.data === "object" &&
    typeof (item.data as Record<string, unknown>).exchangeId === "string"
      ? String((item.data as Record<string, unknown>).exchangeId)
      : undefined,
});

export async function loadWorkspace(): Promise<WorkspaceData> {
  const active = client();
  const { data: identity } = await active.auth.getUser();
  if (!identity.user) throw new Error("Sesión requerida.");
  const [
    profileResult,
    familiesResult,
    membershipsResult,
    exchangesResult,
    exchangeMembershipsResult,
  ] = await Promise.all([
    active
      .from("profiles")
      .select("id,display_name,avatar_path,notification_consent")
      .eq("id", identity.user.id)
      .single(),
    active.from("families").select("id,name,photo_path"),
    active
      .from("family_members")
      .select("family_id,role")
      .eq("profile_id", identity.user.id),
    active
      .from("exchanges")
      .select("*")
      .order("delivery_at", { ascending: true }),
    active
      .from("exchange_members")
      .select("exchange_id")
      .eq("profile_id", identity.user.id),
  ]);
  for (const result of [
    profileResult,
    familiesResult,
    membershipsResult,
    exchangesResult,
    exchangeMembershipsResult,
  ])
    if (result.error) throw result.error;
  if (!profileResult.data)
    throw new Error("No se encontró el perfil asociado a la sesión.");
  const memberCounts = new Map<string, number>();
  // Count is intentionally not exposed as a direct cross-member query to participants.
  const families = (familiesResult.data ?? []).map((family) => ({
    id: family.id,
    name: family.name,
    photoUrl: family.photo_path ?? undefined,
    memberCount: 0,
  }));
  for (const family of families) memberCounts.set(family.id, 0);
  const memberships = membershipsResult.data ?? [];
  const adminFamilyIds = new Set(
    memberships
      .filter((membership) => membership.role === "admin")
      .map((membership) => membership.family_id),
  );
  const joinedExchangeIds = new Set(
    (exchangeMembershipsResult.data ?? []).map((membership) =>
      String(membership.exchange_id),
    ),
  );
  const exchangePriority: Record<ExchangeSummary["status"], number> = {
    drawn: 0,
    drawing: 1,
    registration_open: 2,
    registration_closed: 3,
    scheduled: 4,
    draft: 5,
    completed: 6,
  };
  const exchanges = (exchangesResult.data ?? [])
    .map(toExchange)
    .filter(
      (exchange) =>
        adminFamilyIds.has(exchange.familyId) ||
        joinedExchangeIds.has(exchange.id),
    )
    .sort(
      (left, right) =>
        exchangePriority[left.status] - exchangePriority[right.status] ||
        new Date(right.registrationDeadline).valueOf() -
          new Date(left.registrationDeadline).valueOf(),
    );
  return {
    profile: profileResult.data,
    families,
    memberships,
    exchanges,
  };
}

export async function loadWishlist(
  exchangeId: string,
): Promise<{ wishlistId: string; items: WishlistItem[] }> {
  const active = client();
  const { data: identity } = await active.auth.getUser();
  if (!identity.user) throw new Error("Sesión requerida.");
  const { data: list, error: listError } = await active
    .from("wishlists")
    .select("id")
    .eq("exchange_id", exchangeId)
    .eq("profile_id", identity.user.id)
    .single();
  if (listError) {
    if (listError.code === "PGRST116")
      throw new Error(
        "Aún no estás inscrito en este intercambio. Pide al administrador que abra el registro y actualiza la página.",
      );
    throw listError;
  }
  const { data, error } = await active
    .from("wishlist_items")
    .select("*")
    .eq("wishlist_id", list.id)
    .order("is_favorite", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return {
    wishlistId: list.id,
    items: (data ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      description: item.description ?? undefined,
      imageUrl: item.image_path ?? undefined,
      estimatedPrice: item.estimated_price
        ? Number(item.estimated_price)
        : undefined,
      purchaseUrl: item.purchase_url ?? undefined,
      size: item.size ?? undefined,
      color: item.color ?? undefined,
      priority: item.priority,
      isFavorite: item.is_favorite,
    })),
  };
}

export async function getRecipientWishlist(
  exchangeId: string,
): Promise<WishlistItem[]> {
  const { data, error } = await client().rpc("get_my_recipient_wishlist", {
    p_exchange_id: exchangeId,
  });
  if (error) throw error;
  return (data ?? []).map((item: Record<string, unknown>) => ({
    id: String(item.id),
    title: String(item.title),
    description: item.description ? String(item.description) : undefined,
    imageUrl: item.image_path ? String(item.image_path) : undefined,
    estimatedPrice: item.estimated_price
      ? Number(item.estimated_price)
      : undefined,
    purchaseUrl: item.purchase_url ? String(item.purchase_url) : undefined,
    size: item.size ? String(item.size) : undefined,
    color: item.color ? String(item.color) : undefined,
    priority: item.priority as WishlistItem["priority"],
    isFavorite: Boolean(item.is_favorite),
  }));
}

export async function loadNotifications(): Promise<NotificationItem[]> {
  const { data, error } = await client()
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  return (data ?? []).map(toNotification);
}

export function subscribeToNotifications(
  profileId: string,
  onNotification: (item: NotificationItem) => void,
): RealtimeChannel | null {
  if (!supabase) return null;
  return supabase
    .channel(`notifications:${profileId}`, { config: { private: true } })
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `profile_id=eq.${profileId}`,
      },
      (payload) => onNotification(toNotification(payload.new)),
    )
    .subscribe();
}

export async function getAssignment(exchangeId: string) {
  const { data, error } = await client().rpc("get_my_assignment", {
    p_exchange_id: exchangeId,
  });
  if (error) throw error;
  return data as { recipientName: string; revealedAt: string | null };
}

export async function getAnonymousThread(exchangeId: string) {
  const { data, error } = await client().rpc("get_my_anonymous_threads", {
    p_exchange_id: exchangeId,
  });
  if (error) throw error;
  return (data ?? [])[0] as
    | { id: string; unread_count: number; last_message_at: string | null }
    | undefined;
}

export async function markNotificationRead(notificationId: string) {
  const { error } = await client()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId);
  if (error) throw error;
}

export async function getFamilyRoster(familyId: string) {
  const { data, error } = await client().rpc("get_family_roster", {
    p_family_id: familyId,
  });
  if (error) throw error;
  return data as { display_name: string; avatar_path: string | null }[];
}

export type ExchangeParticipation = { joined: boolean; confirmed: boolean };
export async function getMyExchangeParticipation(
  exchangeId: string,
): Promise<ExchangeParticipation> {
  const active = client();
  const { data: identity } = await active.auth.getUser();
  if (!identity.user) throw new Error("Sesión requerida.");
  const { data, error } = await active
    .from("exchange_members")
    .select("confirmed_at")
    .eq("exchange_id", exchangeId)
    .eq("profile_id", identity.user.id)
    .maybeSingle();
  if (error) throw error;
  return { joined: !!data, confirmed: !!data?.confirmed_at };
}

export type ManagedFamilyMember = {
  profile_id: string;
  display_name: string;
  avatar_path: string | null;
  role: "admin" | "participant";
  joined_at: string;
};
export async function getManagedFamilyMembers(
  familyId: string,
): Promise<ManagedFamilyMember[]> {
  const { data, error } = await client().rpc("get_family_management_members", {
    p_family_id: familyId,
  });
  if (error) throw error;
  return data ?? [];
}

export async function removeManagedFamilyMember(
  familyId: string,
  profileId: string,
) {
  const { error } = await client().rpc("remove_family_member", {
    p_family_id: familyId,
    p_profile_id: profileId,
  });
  if (error) throw error;
}
