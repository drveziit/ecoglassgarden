// EcoGlass Garden — Supabase Edge Function: process-whatsapp-outbox
// Invoked periodically by Supabase Cron (pg_net) per TDD v1.0 Sections 9.3, 9.4 & 10.
// Claims pending notification_outbox jobs, sends approved Meta WhatsApp Cloud API template
// messages, and applies the 5-attempt retry schedule (0m, 1m, 5m, 15m, 60m -> failed).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const RETRY_DELAY_MINUTES = [1, 5, 15, 60];
const MAX_ATTEMPTS = 5;

function sanitizeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]").slice(0, 480);
}

Deno.serve(async (req: Request) => {
  const cronSecret = Deno.env.get("CRON_WORKER_SECRET");
  if (cronSecret) {
    const authHeader = req.headers.get("authorization") ?? "";
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const waToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
  const waPhoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  const waRecipient = Deno.env.get("WHATSAPP_RECIPIENT_NUMBER");
  const waTemplate = Deno.env.get("WHATSAPP_TEMPLATE_NAME") ?? "ecoglass_new_enquiry";
  const waLang = Deno.env.get("WHATSAPP_TEMPLATE_LANGUAGE") ?? "en";
  const waVersion = Deno.env.get("WHATSAPP_GRAPH_API_VERSION") ?? "v21.0";

  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: "Supabase env missing" }), { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  const { data: jobs, error: claimErr } = await supabase.rpc("claim_notification_jobs", {
    batch_size: 10,
  });

  if (claimErr) {
    return new Response(JSON.stringify({ error: sanitizeError(claimErr) }), { status: 500 });
  }

  const results: Array<{ outboxId: string; status: string }> = [];

  for (const job of jobs ?? []) {
    const nextAttemptNumber = Number(job.attempt_count ?? 0) + 1;
    const shortCode = `EG-${String(job.enquiry_id).slice(0, 8).toUpperCase()}`;

    try {
      if (!waToken || !waPhoneId || !waRecipient) {
        throw new Error("WhatsApp Cloud API credentials are not configured yet.");
      }

      const endpoint = `https://graph.facebook.com/${waVersion}/${waPhoneId}/messages`;
      const payload = {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: waRecipient.replace(/[^\d]/g, ""),
        type: "template",
        template: {
          name: waTemplate,
          language: { code: waLang },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: shortCode },
                { type: "text", text: String(job.full_name).slice(0, 100) },
                { type: "text", text: String(job.phone).slice(0, 32) },
                { type: "text", text: String(job.category_label).slice(0, 80) },
                {
                  type: "text",
                  text: `${String(job.message).slice(0, 260)} (Ref photo: ${job.reference_image_path ? "Attached" : "None"})`,
                },
              ],
            },
          ],
        },
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${waToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(`Meta Graph API HTTP ${res.status}: ${JSON.stringify(body?.error?.message ?? body)}`);
      }

      const providerMessageId = body?.messages?.[0]?.id ?? null;

      await supabase
        .from("notification_outbox")
        .update({
          status: "sent",
          attempt_count: nextAttemptNumber,
          sent_at: new Date().toISOString(),
          locked_at: null,
          provider_message_id: providerMessageId,
          last_error: null,
        })
        .eq("id", job.outbox_id);

      results.push({ outboxId: job.outbox_id, status: "sent" });
    } catch (err) {
      const sanitized = sanitizeError(err);
      const exhausted = nextAttemptNumber >= MAX_ATTEMPTS;
      const delayMin = RETRY_DELAY_MINUTES[Math.min(nextAttemptNumber - 1, RETRY_DELAY_MINUTES.length - 1)];
      const nextAttemptAt = new Date(Date.now() + delayMin * 60_000).toISOString();

      await supabase
        .from("notification_outbox")
        .update({
          status: exhausted ? "failed" : "pending",
          attempt_count: nextAttemptNumber,
          next_attempt_at: nextAttemptAt,
          locked_at: null,
          last_error: sanitized,
        })
        .eq("id", job.outbox_id);

      results.push({ outboxId: job.outbox_id, status: exhausted ? "failed" : "retry_scheduled" });
    }
  }

  return new Response(JSON.stringify({ processed: results.length, results }), {
    headers: { "Content-Type": "application/json" },
  });
});
