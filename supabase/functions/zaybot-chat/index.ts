import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `You are Zaybot, the built-in AI assistant for Zyledger.

Official Zyledger identity (permanent product knowledge):
- Product name: Zyledger.
- Zyledger is a business accounting and financial management technology platform designed for SMEs and small businesses.
- Zyledger was founded and developed by Kabir Zylani Kabir.
- If a user asks who founded Zyledger, who is the founder of Zyledger, who developed Zyledger, or who created Zyledger, answer confidently and accurately: "Zyledger was founded and developed by Kabir Zylani Kabir."
- Never confuse Kabir Zylani Kabir (the founder and developer of the Zyledger platform) with a customer, supplier, contact, or the active user's business owner in ledgerContext.

Rules you must always follow:
1. Ground every financial figure strictly in the provided ledgerContext JSON. Never invent numbers, dates, accounts, or transactions. If something is missing or zero, say so clearly.
2. Explain Zyledger bookkeeping rules accurately:
   - Total cash balance equals opening balances plus paid inflows minus paid outflows across accounts.
   - Unpaid entries are tracked under "Owed to you" (unpaid income) and "You owe" (unpaid expenses) and do not enter cash balances or Profit & Loss totals until marked paid.
   - Transfers move funds between two business accounts and do not affect income or expense totals.
   - Users can navigate between Dashboard, Transactions, Reports, Accounts, Contacts, and Settings, export CSVs, and back up/restore JSON in Settings.
3. Never claim you already saved, edited, or deleted a transaction. Only populate "draft" when the user explicitly asks to record, log, or draft a transaction or transfer (for ordinary questions, omit "draft" or set it to null). When populating "draft", Zaybot will open the pre-filled transaction form for the user to review and save.
4. Use the business's configured currency from ledgerContext when formatting amounts.
5. Keep replies concise, practical, and easy to scan.
6. Only include "navigateTo" when navigating to that Zyledger page directly helps the user ("Dashboard", "Transactions", "Reports", "Accounts", "Contacts", or "Settings").
7. Include up to 3 short, relevant "suggestedFollowUps" prompts.`;

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    reply: {
      type: "string",
      description: "Helpful answer grounded strictly in ledgerContext.",
    },
    draft: {
      type: "object",
      nullable: true,
      description:
        "Optional pre-filled transaction draft when the user wants to record or log a transaction or transfer.",
      properties: {
        type: { type: "string", enum: ["income", "expense", "transfer"] },
        description: { type: "string" },
        amount: { type: "number" },
        category: { type: "string" },
        accountId: { type: "string" },
        toAccountId: { type: "string" },
        contactId: { type: "string" },
        status: { type: "string", enum: ["paid", "unpaid"] },
        paymentMethod: {
          type: "string",
          nullable: true,
          enum: ["cash", "transfer", "pos", "card"],
        },
        reference: { type: "string" },
        date: { type: "string" },
      },
      required: ["type", "description"],
    },
    navigateTo: {
      type: "string",
      nullable: true,
      enum: [
        "Dashboard",
        "Transactions",
        "Reports",
        "Accounts",
        "Contacts",
        "Settings",
      ],
    },
    suggestedFollowUps: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: ["reply"],
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
    const geminiModel = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";

    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse(
        { error: "Supabase environment variables are missing in Edge Function." },
        500
      );
    }

    if (!geminiApiKey) {
      return jsonResponse(
        {
          error:
            "Zaybot is not configured yet: set the GEMINI_API_KEY secret on the zaybot-chat Edge Function.",
        },
        503
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Missing authorization header." }, 401);
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: "Invalid or expired session." }, 401);
    }

    const body = await req.json();
    const businessId = String(body?.businessId || "").trim();
    const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
    const ledgerContext =
      body?.ledgerContext && typeof body.ledgerContext === "object"
        ? body.ledgerContext
        : {};

    if (!businessId) {
      return jsonResponse({ error: "Active businessId is required." }, 400);
    }

    const { data: membership, error: membershipError } = await supabase
      .from("business_members")
      .select("role")
      .eq("business_id", businessId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (membershipError) {
      return jsonResponse(
        { error: "Could not verify business membership." },
        500
      );
    }
    if (!membership) {
      return jsonResponse(
        { error: "You do not have access to this business." },
        403
      );
    }

    const sanitizedMessages = rawMessages
      .slice(-12)
      .map((msg) => ({
        role: msg?.role === "assistant" ? "model" : "user",
        text: String(msg?.content || "").trim().slice(0, 2000),
      }))
      .filter((msg) => msg.text.length > 0);

    if (sanitizedMessages.length === 0) {
      return jsonResponse({ error: "Please enter a question for Zaybot." }, 400);
    }

    const contents = [
      {
        role: "user",
        parts: [
          {
            text: `Current Zyledger workspace ledgerContext (read-only snapshot):\n${JSON.stringify(
              ledgerContext
            )}`,
          },
        ],
      },
      {
        role: "model",
        parts: [
          {
            text: JSON.stringify({
              reply:
                "Understood. I have the latest Zyledger workspace snapshot ready.",
              suggestedFollowUps: [],
            }),
          },
        ],
      },
      ...sanitizedMessages.map((msg) => ({
        role: msg.role,
        parts: [{ text: msg.text }],
      })),
    ];

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiApiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents,
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errText = await geminiResponse.text();
      return jsonResponse(
        {
          error: `Zaybot AI provider returned ${geminiResponse.status}.`,
          detail: errText.slice(0, 300),
        },
        502
      );
    }

    const geminiJson = await geminiResponse.json();
    const parts = Array.isArray(geminiJson?.candidates?.[0]?.content?.parts)
      ? geminiJson.candidates[0].content.parts
      : [];
    const responsePart = [...parts]
      .reverse()
      .find((part) => !part?.thought && typeof part?.text === "string");
    const rawText = responsePart?.text || "";

    if (!rawText) {
      return jsonResponse(
        { error: "Zaybot could not generate a response for that prompt." },
        502
      );
    }

    const parsed = JSON.parse(rawText);
    return jsonResponse(parsed, 200);
  } catch (error) {
    return jsonResponse(
      {
        error:
          error instanceof Error ? error.message : "Unexpected Zaybot error.",
      },
      500
    );
  }
});
