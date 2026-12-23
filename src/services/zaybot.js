import { getSupabaseClient } from "../lib/supabase";
import { formatZaybotInvokeError, parseZaybotResponse } from "../utils/zaybot";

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
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Your session has expired. Please log in again to use Zaybot.");
  }

  const { data, error } = await supabase.functions.invoke("zaybot-chat", {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: {
      businessId,
      messages,
      ledgerContext,
    },
  });

  if (error) {
    const context = error.context;
    const isHttpResponse =
      context &&
      typeof context.status === "number" &&
      typeof context.text === "function";

    let responseBody = null;
    let responseText = "";
    if (isHttpResponse) {
      try {
        responseText = await context.text();
        responseBody = responseText ? JSON.parse(responseText) : null;
      } catch {
        // Response was not JSON; keep responseText for diagnostics.
      }
    }

    throw new Error(
      formatZaybotInvokeError({
        errorName: error.name,
        errorMessage: error.message,
        causeMessage: !isHttpResponse ? context?.message : undefined,
        status: isHttpResponse ? context.status : undefined,
        responseBody,
        responseText,
      })
    );
  }

  return parseZaybotResponse(data, draftOptions);
}
