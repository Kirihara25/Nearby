const supabaseUrl =
  process.env.SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "http://127.0.0.1:54321";

// Standard local Supabase anon key. Override it for a non-default local setup.
const anonKey =
  process.env.SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

const password = "NearbyTest123!";
const users = [
  ["alice@nearby.test", "11111111-1111-4111-8111-111111111111"],
  ["bob@nearby.test", "22222222-2222-4222-8222-222222222222"],
  ["carol@nearby.test", "33333333-3333-4333-8333-333333333333"],
];
const activeEventId = "a1111111-1111-4111-8111-111111111111";

const baseHeaders = {
  apikey: anonKey,
  "content-type": "application/json",
};

async function request(path, init, attempts = 10) {
  let response;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    response = await fetch(`${supabaseUrl}${path}`, init);
    if (![502, 503, 504].includes(response.status) || attempt === attempts) {
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const body = await response.json().catch(() => ({}));
  return { response, body };
}

const sessions = new Map();

for (const [email, expectedId] of users) {
  const { response, body } = await request(
    "/auth/v1/token?grant_type=password",
    {
      method: "POST",
      headers: baseHeaders,
      body: JSON.stringify({ email, password }),
    },
  );

  if (!response.ok || body.user?.id !== expectedId || !body.access_token) {
    throw new Error(
      `${email} login failed: HTTP ${response.status} ${body.error_code ?? body.message ?? "unknown error"}`,
    );
  }

  sessions.set(email, body.access_token);
  console.log(`PASS login ${email} (${expectedId})`);
}

const detail = await request("/rest/v1/rpc/get_event_detail", {
  method: "POST",
  headers: baseHeaders,
  body: JSON.stringify({ p_event_id: activeEventId, p_viewer_id: null }),
});

if (!detail.response.ok || detail.body?.[0]?.data?.id !== activeEventId) {
  throw new Error(`seed event detail failed: HTTP ${detail.response.status}`);
}
console.log(`PASS event detail ${activeEventId}`);

const follow = await request("/rest/v1/rpc/follow_user", {
  method: "POST",
  headers: {
    ...baseHeaders,
    Authorization: `Bearer ${sessions.get("bob@nearby.test")}`,
  },
  body: JSON.stringify({
    p_follower_id: "22222222-2222-4222-8222-222222222222",
    p_following_id: "11111111-1111-4111-8111-111111111111",
  }),
});

if (!follow.response.ok) {
  throw new Error(`seed event creator follow failed: HTTP ${follow.response.status}`);
}
console.log("PASS seed event creator is a valid follow target");
