import { getSupabaseClient } from "../lib/supabase";
import { parseZaybotResponse } from "../utils/zaybot";

/**
 * Invokes the zaybot-chat Supabase Edge Function with the user's conversation and ledger snapshot.
 */
export async function askZaybot({
  businessId,
  messages,
  ledgerContext,
  draftOptions,
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.functions.invoke("zaybot-chat", {
    body: {
      businessId,
      messages,
      ledgerContext,
    },
  });

  if (error) {
    let message = error.message || "Zaybot could not be reached.";
    if (error.context && typeof error.context.json === "function") {
      try {
        const body = await error.context.json();
        if (body?.error) {
          message = body.detail ? `${body.error} (${body.detail})` : body.error;
        }
      } catch {
        // Ignore JSON parse failures on non-JSON error responses.
      }
    }
    if (/404|Failed to send a request to the Edge Function/i.test(message)) {
      throw new Error(
        "Zaybot Edge Function is not deployed yet. Deploy supabase/functions/zaybot-chat and set GEMINI_API_KEY in Supabase Secrets."
      );
    }
    throw new Error(message);
  }

  return parseZaybotResponse(data, draftOptions);
}
