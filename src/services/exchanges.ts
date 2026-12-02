import { supabase } from "../lib/supabase";
import type { WishlistItem } from "../types/domain";
import { wishSchema } from "../validations";

const requireClient = () => {
  if (!supabase) throw new Error("Supabase no está configurado.");
  return supabase;
};

export async function requestSecureDraw(exchangeId: string) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke("draw-exchange", {
    body: { exchangeId },
  });
  if (error) {
    const response = error.context;
    if (response instanceof Response) {
      const payload = (await response
        .clone()
        .json()
        .catch(() => null)) as { error?: unknown } | null;
      if (typeof payload?.error === "string") throw new Error(payload.error);
    }
    throw error;
  }
  return data as { exchangeId: string; assignmentCount: number };
}

export async function saveWishlistItem(
  wishlistId: string,
  input: Omit<WishlistItem, "id">,
) {
  const parsed = wishSchema.parse(input);
  const client = requireClient();
  const { data, error } = await client
    .from("wishlist_items")
    .insert({
      wishlist_id: wishlistId,
      title: parsed.title,
      description: parsed.description || null,
      estimated_price: parsed.estimatedPrice ?? null,
      purchase_url: parsed.purchaseUrl || null,
      size: parsed.size || null,
      color: parsed.color || null,
      priority: parsed.priority,
      is_favorite: parsed.isFavorite,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function sendAnonymousMessage(threadId: string, body: string) {
  const client = requireClient();
  const { data, error } = await client.rpc("send_anonymous_message", {
    p_thread_id: threadId,
    p_body: body,
  });
  if (error) throw error;
  return data;
}
