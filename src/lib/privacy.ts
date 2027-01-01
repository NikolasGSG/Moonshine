/* Privacy (feature 45): an item's owner always sees it fully. The other
   user sees full/busy/private according to item.privacy.
   Server-side enforcement lives in Supabase RLS (supabase/schema.sql);
   this helper is the matching client/email masking rule. */

export type Privacy = "full" | "busy" | "private";
export type Visibility = "full" | "busy" | "private";

export function visibilityOf(item: { privacy?: string | null; assignee?: string | null; owner_id?: string | null }, viewer: string): Visibility {
  // Owner (creator) always sees fully; "both" items are co-owned.
  const owner = item.assignee === "both" ? null : (item.owner_id ?? item.assignee ?? "sunshine");
  if (owner == null || owner === viewer || item.assignee === viewer) return "full";
  const p = item.privacy ?? "full";
  return p === "private" ? "private" : p === "busy" ? "busy" : "full";
}

export function canSee(item: { privacy?: string | null; assignee?: string | null }, viewer: string): boolean {
  return visibilityOf(item, viewer) !== "private";
}

/** Title shown to the other user for a busy item ("time only"). */
export const BUSY_TITLE = "Busy";
