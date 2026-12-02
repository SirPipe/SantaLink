import { supabase } from "../lib/supabase";
import { exchangeSchema } from "../validations";

const client = () => {
  if (!supabase) throw new Error("Supabase no está configurado.");
  return supabase;
};
const localDateTimeToIso = (value: string) => new Date(value).toISOString();
export async function createExchange(familyId: string, input: unknown) {
  const value = exchangeSchema.parse(input);
  const { data, error } = await client()
    .from("exchanges")
    .insert({
      family_id: familyId,
      name: value.name,
      budget_min: value.budgetMin,
      budget_max: value.budgetMax,
      timezone: value.timezone,
      draw_at: localDateTimeToIso(value.drawAt),
      delivery_at: localDateTimeToIso(value.deliveryAt),
      registration_deadline: localDateTimeToIso(value.registrationDeadline),
    })
    .select("id")
    .single();
  if (error) throw error;
  const { data: members, error: membersError } = await client()
    .from("family_members")
    .select("profile_id")
    .eq("family_id", familyId);
  if (membersError) throw membersError;
  const { error: joinError } = await client()
    .from("exchange_members")
    .insert(
      (members ?? []).map((member) => ({
        exchange_id: data.id,
        profile_id: member.profile_id,
      })),
    );
  if (joinError) throw joinError;
  return data.id;
}
export async function setExchangeStatus(
  exchangeId: string,
  status:
    "registration_open" | "registration_closed" | "scheduled" | "completed",
) {
  const active = client();
  const { error } = await active
    .from("exchanges")
    .update({ status })
    .eq("id", exchangeId);
  if (error) throw error;
  if (status === "registration_open") {
    const { error: syncError } = await active.rpc(
      "sync_exchange_members_from_family",
      { p_exchange_id: exchangeId },
    );
    if (syncError) throw syncError;
  }
}
export async function extendRegistrationDeadline(exchangeId: string) {
  const { error } = await client()
    .from("exchanges")
    .update({
      registration_deadline: new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      ).toISOString(),
    })
    .eq("id", exchangeId);
  if (error) throw error;
}
export async function confirmExchangeParticipation(exchangeId: string) {
  const { error } = await client().rpc("confirm_exchange_participation", {
    p_exchange_id: exchangeId,
  });
  if (error) throw error;
}
