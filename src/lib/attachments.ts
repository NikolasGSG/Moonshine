import { getStore, uuid, nowIso } from "./db";
import { getSupabase } from "./sync";
import type { Row } from "./store";

/* Attachments (feature 10). M4 limits set by developer pending Niko's
   answer at testing phase: images, PDF, plain text and office docs,
   max 10 MB per file (Supabase storage) / 2 MB stored locally as data URL
   when no Supabase project is configured yet. */

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const LOCAL_MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_PREFIXES = ["image/", "text/", "application/pdf", "application/msword", "application/vnd.openxmlformats", "application/vnd.ms-", "application/zip"];
const ALLOWED_EXTS = [".pdf", ".txt", ".md", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".zip", ".png", ".jpg", ".jpeg", ".gif", ".webp"];

export function checkAttachmentFile(name: string, mime: string, size: number): void {
  if (size > MAX_ATTACHMENT_BYTES) throw new Error("file_too_large");
  const extOk = ALLOWED_EXTS.some((e) => name.toLowerCase().endsWith(e));
  const mimeOk = ALLOWED_PREFIXES.some((p) => mime.startsWith(p));
  if (!extOk && !mimeOk) throw new Error("file_type_not_allowed");
}

export interface AttachmentRow {
  id: string; item_id: string; storage_path: string; filename: string;
  mime: string; size_bytes: number; uploaded_by: string; deleted_at: string | null;
}

export async function listAttachments(itemId: string): Promise<AttachmentRow[]> {
  const store = await getStore();
  return (await store.list("attachments")).filter((r) => String(r.item_id) === itemId && !r.deleted_at) as unknown as AttachmentRow[];
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

const LOCAL_KEY = "moonshine_attachment_data";

function loadLocalData(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}") as Record<string, string>; } catch { return {}; }
}
function saveLocalData(data: Record<string, string>): void {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(data)); } catch { /* quota: ignore */ }
}

/** Uploads to Supabase Storage when configured, else keeps a local data URL. */
export async function addAttachment(itemId: string, file: File, uploadedBy = "sunshine"): Promise<AttachmentRow> {
  checkAttachmentFile(file.name, file.type || "application/octet-stream", file.size);
  const store = await getStore();
  const now = nowIso();
  const id = uuid();
  const sb = getSupabase();
  let storagePath: string;
  if (sb && file.size <= MAX_ATTACHMENT_BYTES) {
    storagePath = `${itemId}/${id}-${file.name}`;
    const { error } = await sb.storage.from("attachments").upload(storagePath, file, { contentType: file.type || undefined });
    if (error) throw new Error(error.message);
  } else {
    if (file.size > LOCAL_MAX_BYTES) throw new Error("file_too_large_local");
    storagePath = `local:${id}`;
    const data = loadLocalData();
    data[id] = await readAsDataUrl(file);
    saveLocalData(data);
    // Verify persistence — never list an attachment whose bytes were lost (F-08).
    if (loadLocalData()[id] !== data[id]) throw new Error("local_storage_full");
  }
  const row: Row = {
    id, item_id: itemId, storage_path: storagePath, filename: file.name,
    mime: file.type || "", size_bytes: file.size, uploaded_by: uploadedBy,
    created_at: now, updated_at: now, deleted_at: null,
  };
  await store.put("attachments", row);
  return row as unknown as AttachmentRow;
}

export async function deleteAttachment(id: string): Promise<void> {
  const store = await getStore();
  const row = await store.get("attachments", id);
  if (row) {
    const path = String(row.storage_path);
    const sb = getSupabase();
    if (sb && !path.startsWith("local:")) await sb.storage.from("attachments").remove([path]).catch(() => {});
    if (path.startsWith("local:")) {
      const data = loadLocalData();
      delete data[String(row.id)];
      saveLocalData(data);
    }
  }
  const now = nowIso();
  if (row) await store.put("attachments", { ...row, deleted_at: now, updated_at: now });
}

/** Returns a downloadable URL (signed Supabase URL or local data URL). */
export async function attachmentUrl(row: AttachmentRow): Promise<string> {
  if (row.storage_path.startsWith("local:")) return loadLocalData()[row.id] ?? "";
  const sb = getSupabase();
  if (!sb) return "";
  const { data } = await sb.storage.from("attachments").createSignedUrl(row.storage_path, 3600);
  return data?.signedUrl ?? "";
}
