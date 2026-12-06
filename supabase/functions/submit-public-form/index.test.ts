import { handlePublicFormRequest } from "./index.ts";

const TEST_ORIGIN = "https://www.udukkumusic.com";
const ENV: Record<string, string> = {
  PUBLIC_FORM_ALLOWED_ORIGINS: TEST_ORIGIN,
  TURNSTILE_SECRET_KEY: "test-secret",
  TURNSTILE_ALLOWED_HOSTNAMES: "www.udukkumusic.com",
  SUPABASE_URL: "https://test-project.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  FORM_RATE_LIMIT_HASH_SECRET: "a".repeat(64),
};

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function assertEquals(actual: unknown, expected: unknown, message: string) {
  if (actual !== expected) {
    throw new Error(
      `${message}: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
}

function mockRuntime({
  turnstile = {
    success: true,
    hostname: "www.udukkumusic.com",
    action: "public_form",
  },
  rateLimit = [{ allowed: true, is_duplicate: false, remaining: 4 }],
  insertStatus = 201,
}: {
  turnstile?: Record<string, unknown>;
  rateLimit?: Record<string, unknown>[];
  insertStatus?: number;
} = {}) {
  const calls: Array<
    { url: string; method: string; body: BodyInit | null | undefined }
  > = [];
  const fetchMock: typeof fetch = async (input, init = {}) => {
    await Promise.resolve();
    const url = String(input);
    calls.push({ url, method: init.method || "GET", body: init.body });
    if (url === "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
      return new Response(JSON.stringify(turnstile), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/rest/v1/rpc/check_public_form_rate_limit")) {
      return new Response(JSON.stringify(rateLimit), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.includes("/rest/v1/")) {
      return new Response(null, { status: insertStatus });
    }
    throw new Error(`Unexpected request: ${url}`);
  };
  return {
    calls,
    dependencies: {
      getEnv: (name: string) => ENV[name],
      fetch: fetchMock,
    },
  };
}

function makeRequest(body: Record<string, unknown>, origin = TEST_ORIGIN) {
  return new Request(
    "https://project.supabase.co/functions/v1/submit-public-form",
    {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.42",
      },
      body: JSON.stringify(body),
    },
  );
}

const formCases: Array<
  { formType: string; payload: Record<string, unknown>; table: string }
> = [
  {
    formType: "contact",
    table: "contact_messages",
    payload: {
      name: "Aanya Iyer",
      phone: "+919876543210",
      email: "aanya@example.com",
      subject: "Classes",
      message: "I would like to learn music.",
    },
  },
  {
    formType: "main_booking",
    table: "session_bookings",
    payload: {
      name: "Aanya Iyer",
      email: "aanya@example.com",
      phone: "+919876543210",
      instrument: "Guitar",
      experience: "Complete beginner",
      preferredDate: "2026-09-15",
      preferredTime: "10:00",
      notes: "Looking forward to a lesson.",
    },
  },
  {
    formType: "umr",
    table: "session_bookings",
    payload: {
      name: "Aanya Iyer",
      whatsapp: "+919876543210",
      location: "Mumbai, India",
      frequency: "twice",
      preferredTime: "Morning",
      notes: "Selected plan: Habit 8",
    },
  },
  {
    formType: "mm_individual",
    table: "session_bookings",
    payload: {
      name: "Aanya Iyer",
      email: "aanya@example.com",
      phone: "+919876543210",
      plan: "weekly-reset",
      goals: "Reduce stress",
      notes: "Plan label: Weekly Reset",
    },
  },
  {
    formType: "corporate",
    table: "corporate_bookings",
    payload: {
      contactName: "Aanya Iyer",
      workEmail: "aanya@company.example",
      companyName: "Example Company",
      teamSize: "25 to 50",
      goals: "Improve focus and wellbeing.",
    },
  },
  {
    formType: "city_request",
    table: "city_requests",
    payload: {
      name: "Aanya Iyer",
      email: "aanya@example.com",
      phone: "+919876543210",
      city: "Mumbai",
      eventInterest: "Music workshop",
    },
  },
];

Deno.test("accepts valid Turnstile tokens and routes every public form to its existing table", async () => {
  for (const formCase of formCases) {
    const mock = mockRuntime();
    const response = await handlePublicFormRequest(
      makeRequest({
        formType: formCase.formType,
        payload: formCase.payload,
        captchaToken: "valid-one-use-token",
        honeypot: "",
      }),
      mock.dependencies,
    );

    assertEquals(response.status, 200, `${formCase.formType} status`);
    const responseBody = await response.json();
    assertEquals(
      responseBody.ok,
      true,
      `${formCase.formType} success response`,
    );
    assertEquals(
      mock.calls.length,
      3,
      `${formCase.formType} verifies, rate-limits, then inserts`,
    );
    assert(
      mock.calls[0].url.includes("/siteverify"),
      `${formCase.formType} verifies with Cloudflare before database access`,
    );
    assert(
      mock.calls[1].url.endsWith("/rest/v1/rpc/check_public_form_rate_limit"),
      `${formCase.formType} checks rate limits after token verification`,
    );
    assert(
      mock.calls[2].url.endsWith(`/rest/v1/${formCase.table}`),
      `${formCase.formType} writes to ${formCase.table}`,
    );
    const inserted = JSON.parse(String(mock.calls[2].body));
    assert(
      typeof inserted.id === "string",
      `${formCase.formType} receives a server-generated id`,
    );
    assert(
      !("captchaToken" in inserted),
      `${formCase.formType} does not store the CAPTCHA token`,
    );
    assert(
      !("honeypot" in inserted),
      `${formCase.formType} does not store the honeypot`,
    );
  }
});

Deno.test("rejects a missing CAPTCHA token before contacting Cloudflare or Supabase", async () => {
  const mock = mockRuntime();
  const response = await handlePublicFormRequest(
    makeRequest({
      formType: "contact",
      payload: formCases[0].payload,
      honeypot: "",
    }),
    mock.dependencies,
  );
  assertEquals(response.status, 400, "missing token status");
  assertEquals(mock.calls.length, 0, "missing token makes no external calls");
});

Deno.test("rejects invalid, expired, and already-used tokens before any database call", async () => {
  const failures = [
    {
      label: "invalid",
      response: { success: false, "error-codes": ["invalid-input-response"] },
    },
    {
      label: "expired",
      response: { success: false, "error-codes": ["timeout-or-duplicate"] },
    },
    {
      label: "reused",
      response: { success: false, "error-codes": ["timeout-or-duplicate"] },
    },
  ];

  for (const { label, response: turnstile } of failures) {
    const mock = mockRuntime({ turnstile });
    const response = await handlePublicFormRequest(
      makeRequest({
        formType: "contact",
        payload: formCases[0].payload,
        captchaToken: "bad-or-reused-token",
        honeypot: "",
      }),
      mock.dependencies,
    );
    assertEquals(response.status, 400, `${label} token status`);
    assertEquals(
      mock.calls.length,
      1,
      `${label} token stops before database calls`,
    );
    assert(
      mock.calls[0].url.includes("siteverify"),
      "Cloudflare verifies the token",
    );
  }
});

Deno.test("requires an exact Turnstile hostname and action match", async () => {
  const failures = [
    { success: true, hostname: "attacker.example", action: "public_form" },
    { success: true, hostname: "www.udukkumusic.com", action: "other_action" },
    { success: true, hostname: "www.udukkumusic.com" },
  ];

  for (const turnstile of failures) {
    const mock = mockRuntime({ turnstile });
    const response = await handlePublicFormRequest(
      makeRequest({
        formType: "contact",
        payload: formCases[0].payload,
        captchaToken: "token",
        honeypot: "",
      }),
      mock.dependencies,
    );
    assertEquals(response.status, 400, "mismatched hostname or action status");
    assertEquals(
      mock.calls.length,
      1,
      "hostname/action mismatch stops before database calls",
    );
  }
});

Deno.test("discards a filled honeypot without calling Cloudflare or inserting a row", async () => {
  const mock = mockRuntime();
  const response = await handlePublicFormRequest(
    makeRequest({
      formType: "contact",
      payload: formCases[0].payload,
      captchaToken: "token",
      honeypot: "automated-bot-value",
    }),
    mock.dependencies,
  );
  assertEquals(response.status, 200, "honeypot response status");
  assertEquals(
    mock.calls.length,
    0,
    "honeypot is discarded before external calls",
  );
});

Deno.test("rejects a duplicate payload within the dedupe window without inserting it", async () => {
  const mock = mockRuntime({
    rateLimit: [{ allowed: false, is_duplicate: true, remaining: 4 }],
  });
  const response = await handlePublicFormRequest(
    makeRequest({
      formType: "contact",
      payload: formCases[0].payload,
      captchaToken: "valid-token",
      honeypot: "",
    }),
    mock.dependencies,
  );
  assertEquals(response.status, 409, "duplicate status");
  assertEquals(mock.calls.length, 2, "duplicate stops after rate limit");
});

Deno.test("rejects a rate-limited request without inserting it", async () => {
  const mock = mockRuntime({
    rateLimit: [{ allowed: false, is_duplicate: false, remaining: 0 }],
  });
  const response = await handlePublicFormRequest(
    makeRequest({
      formType: "contact",
      payload: formCases[0].payload,
      captchaToken: "valid-token",
      honeypot: "",
    }),
    mock.dependencies,
  );
  assertEquals(response.status, 429, "rate-limit status");
  assertEquals(mock.calls.length, 2, "rate limit stops before insert");
});

Deno.test("rejects invalid form values and unapproved browser origins", async () => {
  const invalidPayloadMock = mockRuntime();
  const invalidPayloadResponse = await handlePublicFormRequest(
    makeRequest({
      formType: "contact",
      payload: { ...formCases[0].payload, email: "not-an-email" },
      captchaToken: "valid-token",
      honeypot: "",
    }),
    invalidPayloadMock.dependencies,
  );
  assertEquals(invalidPayloadResponse.status, 400, "invalid field status");
  assertEquals(
    invalidPayloadMock.calls.length,
    0,
    "invalid fields stop before token verification",
  );

  const originMock = mockRuntime();
  const originResponse = await handlePublicFormRequest(
    makeRequest({
      formType: "contact",
      payload: formCases[0].payload,
      captchaToken: "valid-token",
      honeypot: "",
    }, "https://not-udukkumusic.example"),
    originMock.dependencies,
  );
  assertEquals(originResponse.status, 403, "unapproved origin status");
  assertEquals(
    originMock.calls.length,
    0,
    "unapproved origin makes no external calls",
  );
});

Deno.test("requires an approved Origin and returns the expected preflight headers", async () => {
  const missingOriginMock = mockRuntime();
  const missingOriginRequest = new Request(
    "https://project.supabase.co/functions/v1/submit-public-form",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.42",
      },
      body: JSON.stringify({
        formType: "contact",
        payload: formCases[0].payload,
      }),
    },
  );
  const missingOriginResponse = await handlePublicFormRequest(
    missingOriginRequest,
    missingOriginMock.dependencies,
  );
  assertEquals(missingOriginResponse.status, 403, "missing origin status");
  assertEquals(
    missingOriginMock.calls.length,
    0,
    "missing origin makes no external calls",
  );

  const preflightMock = mockRuntime();
  const preflightRequest = new Request(
    "https://project.supabase.co/functions/v1/submit-public-form",
    {
      method: "OPTIONS",
      headers: {
        Origin: TEST_ORIGIN,
        "Access-Control-Request-Headers":
          "authorization, apikey, content-type, x-client-info, x-udukku-client",
      },
    },
  );
  const preflightResponse = await handlePublicFormRequest(
    preflightRequest,
    preflightMock.dependencies,
  );
  assertEquals(preflightResponse.status, 204, "preflight status");
  assertEquals(
    preflightResponse.headers.get("Access-Control-Allow-Origin"),
    TEST_ORIGIN,
    "preflight allows only the configured website origin",
  );
  assert(
    preflightResponse.headers.get("Access-Control-Allow-Headers")?.includes(
      "x-udukku-client",
    ),
    "preflight allows the existing Supabase client header",
  );
  assertEquals(
    preflightMock.calls.length,
    0,
    "preflight does not call external services",
  );
});

Deno.test("fails closed without the trusted Supabase client-IP header", async () => {
  const mock = mockRuntime();
  const request = new Request(
    "https://project.supabase.co/functions/v1/submit-public-form",
    {
      method: "POST",
      headers: {
        Origin: TEST_ORIGIN,
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.10",
      },
      body: JSON.stringify({
        formType: "contact",
        payload: formCases[0].payload,
        captchaToken: "valid-token",
        honeypot: "",
      }),
    },
  );
  const response = await handlePublicFormRequest(request, mock.dependencies);
  assertEquals(response.status, 503, "missing trusted client-IP status");
  assertEquals(
    mock.calls.length,
    0,
    "request stops before Siteverify and database calls",
  );
});

Deno.test("rejects oversized requests before token verification", async () => {
  const mock = mockRuntime();
  const request = new Request(
    "https://project.supabase.co/functions/v1/submit-public-form",
    {
      method: "POST",
      headers: {
        Origin: TEST_ORIGIN,
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.42",
      },
      body: JSON.stringify({ padding: "x".repeat(20_000) }),
    },
  );
  const response = await handlePublicFormRequest(request, mock.dependencies);
  assertEquals(response.status, 413, "oversized request status");
  assertEquals(
    mock.calls.length,
    0,
    "oversized request makes no external calls",
  );
});
