const TURNSTILE_SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MAX_REQUEST_BYTES = 20_000;
const RATE_LIMIT_MAX_SUBMISSIONS = 5;
const RATE_LIMIT_WINDOW_SECONDS = 600;
const ALLOWED_FORM_TYPES = new Set([
  "contact",
  "main_booking",
  "umr",
  "mm_individual",
  "corporate",
  "city_request",
]);

type FormType =
  | "contact"
  | "main_booking"
  | "umr"
  | "mm_individual"
  | "corporate"
  | "city_request";

type JsonObject = Record<string, unknown>;
type Runtime = {
  getEnv: (name: string) => string | undefined;
  fetch: typeof fetch;
};
type ValidatedSubmission = { table: string; row: JsonObject };

class RequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const runtime: Runtime = {
  getEnv: (name) => Deno.env.get(name),
  fetch: (...args) => fetch(...args),
};

function jsonResponse(
  body: JsonObject,
  status: number,
  corsHeaders: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function getAllowedOrigins(value: string | undefined) {
  return new Set(
    (value || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
}

function getCorsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info, x-udukku-client",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function getClientIp(request: Request) {
  // Supabase's managed API gateway sets CF-Connecting-IP. Do not trust
  // caller-controlled X-Forwarded-For or X-Real-IP values for rate limits.
  return request.headers.get("cf-connecting-ip")?.trim() || null;
}

function hasDisallowedControls(value: string, multiline: boolean) {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    if (code === 127) return true;
    if (!multiline) return code <= 31;
    return code <= 8 || code === 11 || code === 12 ||
      (code >= 14 && code <= 31);
  });
}

function readText(
  value: unknown,
  fieldName: string,
  maxLength: number,
  required = false,
  multiline = false,
) {
  if (value === undefined || value === null || value === "") {
    if (required) {
      throw new RequestError(400, `Please check the ${fieldName} field.`);
    }
    return null;
  }
  if (typeof value !== "string") {
    throw new RequestError(400, `Please check the ${fieldName} field.`);
  }

  const clean = value.trim();
  if (!clean) {
    if (required) {
      throw new RequestError(400, `Please check the ${fieldName} field.`);
    }
    return null;
  }
  if (clean.length > maxLength) {
    throw new RequestError(400, `The ${fieldName} field is too long.`);
  }

  if (hasDisallowedControls(clean, multiline)) {
    throw new RequestError(400, `Please check the ${fieldName} field.`);
  }
  return clean;
}

function readEmail(value: unknown, fieldName: string, required = false) {
  const email = readText(value, fieldName, 254, required);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestError(400, `Please check the ${fieldName} field.`);
  }
  return email;
}

function readPhone(value: unknown, fieldName: string, required = false) {
  const phone = readText(value, fieldName, 32, required);
  if (phone) {
    const digitCount = phone.replace(/\D/g, "").length;
    if (
      !/^\+?[0-9() .-]{6,32}$/.test(phone) || digitCount < 7 || digitCount > 15
    ) {
      throw new RequestError(400, `Please check the ${fieldName} field.`);
    }
  }
  return phone;
}

function readChoice(
  value: unknown,
  fieldName: string,
  choices: string[],
  required = false,
) {
  const choice = readText(value, fieldName, 80, required);
  if (choice && !choices.includes(choice)) {
    throw new RequestError(400, `Please choose a valid ${fieldName}.`);
  }
  return choice;
}

function readDate(value: unknown) {
  const date = readText(value, "preferred date", 10);
  if (!date) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new RequestError(400, "Please check the preferred date field.");
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new RequestError(400, "Please check the preferred date field.");
  }
  return date;
}

function validateSubmission(
  formType: FormType,
  payload: JsonObject,
): ValidatedSubmission {
  switch (formType) {
    case "contact":
      return {
        table: "contact_messages",
        row: {
          name: readText(payload.name, "name", 120, true),
          phone: readPhone(payload.phone, "WhatsApp number", true),
          email: readEmail(payload.email, "email", true),
          subject: readText(payload.subject, "subject", 200),
          message: readText(payload.message, "message", 5000, true, true),
        },
      };

    case "main_booking":
      return {
        table: "session_bookings",
        row: {
          form_type: "main_booking",
          name: readText(payload.name, "name", 120, true),
          email: readEmail(payload.email, "email", true),
          phone: readPhone(payload.phone, "phone number", true),
          instrument: readText(payload.instrument, "instrument", 120),
          experience: readText(payload.experience, "experience", 120),
          preferred_date: readDate(payload.preferredDate),
          preferred_time: readText(payload.preferredTime, "preferred time", 40),
          notes: readText(payload.notes, "notes", 3000, false, true),
        },
      };

    case "umr":
      return {
        table: "session_bookings",
        row: {
          form_type: "umr",
          name: readText(payload.name, "name", 120, true),
          phone: readPhone(payload.whatsapp, "WhatsApp number", true),
          location: readText(payload.location, "city or country", 160, true),
          frequency: readChoice(
            payload.frequency,
            "practice frequency",
            ["flexible", "twice", "thrice", "six"],
            true,
          ),
          preferred_time: readChoice(
            payload.preferredTime,
            "preferred time",
            ["Morning", "Afternoon", "Evening", "Night"],
            true,
          ),
          notes: readText(payload.notes, "notes", 1500, false, true),
        },
      };

    case "mm_individual":
      return {
        table: "session_bookings",
        row: {
          form_type: "mm_individual",
          name: readText(payload.name, "name", 120, true),
          email: readEmail(payload.email, "email", true),
          phone: readPhone(payload.phone, "WhatsApp number", true),
          plan: readChoice(
            payload.plan,
            "plan",
            ["weekly-reset", "music-reset", "deep-practice"],
            true,
          ),
          goals: readText(payload.goals, "wellness goals", 2000, false, true),
          notes: readText(payload.notes, "notes", 1500, false, true),
        },
      };

    case "corporate":
      return {
        table: "corporate_bookings",
        row: {
          contact_name: readText(
            payload.contactName,
            "contact name",
            120,
            true,
          ),
          work_email: readEmail(payload.workEmail, "work email", true),
          company_name: readText(
            payload.companyName,
            "company name",
            160,
            true,
          ),
          team_size: readText(payload.teamSize, "team size", 100),
          goals: readText(payload.goals, "team goals", 2000, false, true),
        },
      };

    case "city_request":
      return {
        table: "city_requests",
        row: {
          name: readText(payload.name, "name", 120, true),
          email: readEmail(payload.email, "email", true),
          phone: readPhone(payload.phone, "WhatsApp number", true),
          city: readText(payload.city, "city", 160, true),
          event_interest: readText(
            payload.eventInterest,
            "event interest",
            2000,
            false,
            true,
          ),
        },
      };
  }
  throw new RequestError(400, "Please check the submitted form.");
}

async function readRequestBody(request: Request) {
  const contentType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    throw new RequestError(415, "Please check the submitted form.");
  }

  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, "Please check the submitted form.");

  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_REQUEST_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new RequestError(413, "The request is too large.");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(400, "Please check the submitted form.");
  }

  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new RequestError(400, "Please check the submitted form.");
  }
}

async function hmacSha256Hex(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(value),
  );
  return Array.from(
    new Uint8Array(signature),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function verifyTurnstile(
  token: string,
  remoteIp: string,
  secret: string,
  allowedHostnames: Set<string>,
  fetchImpl: typeof fetch,
) {
  const body = new URLSearchParams({
    secret,
    response: token,
    idempotency_key: crypto.randomUUID(),
  });
  if (remoteIp) body.set("remoteip", remoteIp);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  let response: Response;
  try {
    response = await fetchImpl(TURNSTILE_SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: controller.signal,
    });
  } catch {
    throw new RequestError(
      503,
      "We could not verify the security check. Please try again.",
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new RequestError(
      503,
      "We could not verify the security check. Please try again.",
    );
  }

  let result: JsonObject;
  try {
    result = await response.json();
  } catch {
    throw new RequestError(
      503,
      "We could not verify the security check. Please try again.",
    );
  }

  const hostname = typeof result.hostname === "string"
    ? result.hostname.toLowerCase()
    : "";
  const action = typeof result.action === "string" ? result.action : "";
  if (
    result.success !== true ||
    !allowedHostnames.has(hostname) ||
    action !== "public_form"
  ) {
    throw new RequestError(
      400,
      "Security check failed or expired. Please complete it again.",
    );
  }
}

async function enforceRateLimit(
  supabaseUrl: string,
  serviceRoleKey: string,
  ipHash: string,
  formType: FormType,
  fingerprint: string,
  fetchImpl: typeof fetch,
) {
  let response: Response;
  try {
    response = await fetchImpl(
      `${supabaseUrl}/rest/v1/rpc/check_public_form_rate_limit`,
      {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_ip_hash: ipHash,
          p_form_type: formType,
          p_fingerprint: fingerprint,
          p_max_submissions: RATE_LIMIT_MAX_SUBMISSIONS,
          p_window_seconds: RATE_LIMIT_WINDOW_SECONDS,
        }),
      },
    );
  } catch {
    throw new RequestError(
      503,
      "We could not accept the request right now. Please try again.",
    );
  }

  if (!response.ok) {
    throw new RequestError(
      503,
      "We could not accept the request right now. Please try again.",
    );
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new RequestError(
      503,
      "We could not accept the request right now. Please try again.",
    );
  }

  const row = Array.isArray(result) ? result[0] : result;
  if (!row || typeof row !== "object" || !("allowed" in row)) {
    throw new RequestError(
      503,
      "We could not accept the request right now. Please try again.",
    );
  }

  const rateResult = row as { allowed: boolean; is_duplicate?: boolean };
  if (rateResult.is_duplicate) {
    throw new RequestError(
      409,
      "This looks like a duplicate request. Please wait a moment and try again.",
    );
  }
  if (rateResult.allowed !== true) {
    throw new RequestError(
      429,
      "Too many submissions. Please wait a few minutes and try again.",
    );
  }
}

async function insertSubmission(
  supabaseUrl: string,
  serviceRoleKey: string,
  table: string,
  row: JsonObject,
  id: string,
  fetchImpl: typeof fetch,
) {
  let response: Response;
  try {
    response = await fetchImpl(`${supabaseUrl}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ id, ...row }),
    });
  } catch {
    throw new RequestError(
      503,
      "We could not save your request. Please try again.",
    );
  }

  if (!response.ok) {
    // Do not log names, contact details, form contents, or CAPTCHA tokens.
    console.error("[public-form] Supabase insert failed", {
      table,
      status: response.status,
    });
    throw new RequestError(
      500,
      "We could not save your request. Please try again.",
    );
  }
}

export async function handlePublicFormRequest(
  request: Request,
  dependencies: Runtime = runtime,
): Promise<Response> {
  const origin = request.headers.get("origin");
  const allowedOrigins = getAllowedOrigins(
    dependencies.getEnv("PUBLIC_FORM_ALLOWED_ORIGINS"),
  );
  const originAllowed = origin !== null && allowedOrigins.has(origin);
  const corsHeaders = originAllowed && origin !== null
    ? getCorsHeaders(origin)
    : {
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "authorization, apikey, content-type, x-client-info, x-udukku-client",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };

  if (!originAllowed) {
    return jsonResponse(
      { ok: false, error: "This request origin is not allowed." },
      403,
      corsHeaders,
    );
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse(
      { ok: false, error: "Method not allowed." },
      405,
      corsHeaders,
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : 0;
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return jsonResponse(
      { ok: false, error: "The request is too large." },
      413,
      corsHeaders,
    );
  }

  let body: JsonObject;
  try {
    const parsed = JSON.parse(await readRequestBody(request));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid request body");
    }
    body = parsed as JsonObject;
  } catch (error) {
    if (error instanceof RequestError) {
      return jsonResponse(
        { ok: false, error: error.message },
        error.status,
        corsHeaders,
      );
    }
    return jsonResponse(
      { ok: false, error: "Please check the submitted form." },
      400,
      corsHeaders,
    );
  }

  if (
    body.honeypot !== undefined && body.honeypot !== null &&
    typeof body.honeypot !== "string"
  ) {
    return jsonResponse(
      { ok: false, error: "Please check the submitted form." },
      400,
      corsHeaders,
    );
  }
  const honeypot = typeof body.honeypot === "string"
    ? body.honeypot.trim()
    : "";
  if (honeypot) {
    // Silently discard basic bots without confirming that the trap was detected.
    return jsonResponse({ ok: true, record: null }, 200, corsHeaders);
  }

  const formTypeValue = body.formType;
  if (
    typeof formTypeValue !== "string" || !ALLOWED_FORM_TYPES.has(formTypeValue)
  ) {
    return jsonResponse(
      { ok: false, error: "Please check the submitted form." },
      400,
      corsHeaders,
    );
  }
  const formType = formTypeValue as FormType;
  const payload = body.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return jsonResponse(
      { ok: false, error: "Please check the submitted form." },
      400,
      corsHeaders,
    );
  }

  try {
    const validated = validateSubmission(formType, payload as JsonObject);
    const token = typeof body.captchaToken === "string"
      ? body.captchaToken.trim()
      : "";
    if (!token || token.length > 2048) {
      throw new RequestError(
        400,
        "Please complete the security check before submitting.",
      );
    }

    const turnstileSecret = dependencies.getEnv("TURNSTILE_SECRET_KEY");
    const hostnameSetting = dependencies.getEnv("TURNSTILE_ALLOWED_HOSTNAMES");
    const supabaseUrl = dependencies.getEnv("SUPABASE_URL")?.replace(
      /\/+$/,
      "",
    );
    const serviceRoleKey = dependencies.getEnv("SUPABASE_SERVICE_ROLE_KEY");
    const hashSecret = dependencies.getEnv("FORM_RATE_LIMIT_HASH_SECRET");
    const allowedHostnames = new Set(
      (hostnameSetting || "")
        .split(",")
        .map((hostname) => hostname.trim().toLowerCase())
        .filter(Boolean),
    );

    if (
      !turnstileSecret ||
      !allowedHostnames.size ||
      !supabaseUrl ||
      !serviceRoleKey ||
      !hashSecret ||
      hashSecret.length < 32
    ) {
      throw new RequestError(
        503,
        "Form security is not configured yet. Please try again later.",
      );
    }

    const clientIp = getClientIp(request);
    if (!clientIp) {
      throw new RequestError(
        503,
        "We could not verify your connection. Please try again.",
      );
    }

    await verifyTurnstile(
      token,
      clientIp,
      turnstileSecret,
      allowedHostnames,
      dependencies.fetch,
    );

    const ipHash = await hmacSha256Hex(hashSecret, `ip|${clientIp}`);
    const fingerprint = await hmacSha256Hex(
      hashSecret,
      `form|${formType}|${JSON.stringify(validated.row)}`,
    );
    await enforceRateLimit(
      supabaseUrl,
      serviceRoleKey,
      ipHash,
      formType,
      fingerprint,
      dependencies.fetch,
    );

    const id = crypto.randomUUID();
    await insertSubmission(
      supabaseUrl,
      serviceRoleKey,
      validated.table,
      validated.row,
      id,
      dependencies.fetch,
    );

    return jsonResponse(
      { ok: true, record: formType === "main_booking" ? { id } : null },
      200,
      corsHeaders,
    );
  } catch (error) {
    if (error instanceof RequestError) {
      return jsonResponse(
        { ok: false, error: error.message },
        error.status,
        corsHeaders,
      );
    }
    console.error("[public-form] Unexpected submission error");
    return jsonResponse(
      { ok: false, error: "Something went wrong. Please try again." },
      500,
      corsHeaders,
    );
  }
}

if (import.meta.main) {
  Deno.serve((request) => handlePublicFormRequest(request));
}
