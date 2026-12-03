var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.mjs
var tokenEndpoint = "https://oauth2.googleapis.com/token";
var firebaseAudience = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
var encoder = new TextEncoder();
var credentialsCache = /* @__PURE__ */ new WeakMap();
function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
__name(base64Url, "base64Url");
function keyFromPem(pem) {
  const bytes = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, "")), (character) => character.charCodeAt(0));
  return crypto.subtle.importKey("pkcs8", bytes, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
}
__name(keyFromPem, "keyFromPem");
async function sign(key, claims) {
  const header = base64Url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const body = base64Url(encoder.encode(JSON.stringify(claims)));
  const input = header + "." + body;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(input));
  return input + "." + base64Url(new Uint8Array(signature));
}
__name(sign, "sign");
function credentials(env) {
  let cached = credentialsCache.get(env);
  if (!cached) {
    const service = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    if (service.project_id !== env.FIREBASE_PROJECT_ID || !service.client_email || !service.private_key) {
      throw new Error("Firebase service account project mismatch");
    }
    cached = { email: service.client_email, key: keyFromPem(service.private_key) };
    credentialsCache.set(env, cached);
  }
  return cached;
}
__name(credentials, "credentials");
async function accessToken(service) {
  const iat = Math.floor(Date.now() / 1e3);
  if (service.access && service.expires > iat + 60) return service.access;
  const assertion = await sign(await service.key, {
    iss: service.email,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: tokenEndpoint,
    iat,
    exp: iat + 3600
  });
  const response = await fetch(tokenEndpoint, { method: "POST", body: new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion
  }) });
  if (!response.ok) throw new Error("Google service authentication failed");
  const result = await response.json();
  service.access = result.access_token;
  service.expires = iat + Number(result.expires_in);
  return service.access;
}
__name(accessToken, "accessToken");
function equality(fieldPath, stringValue) {
  return { fieldFilter: { field: { fieldPath }, op: "EQUAL", value: { stringValue } } };
}
__name(equality, "equality");
async function accountFor(input, env, service) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const response = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents:runQuery`, {
    method: "POST",
    headers: { Authorization: "Bearer " + await accessToken(service), "Content-Type": "application/json" },
    body: JSON.stringify({ structuredQuery: {
      select: { fields: [{ fieldPath: "id" }, { fieldPath: "email" }] },
      from: [{ collectionId: "accounts" }],
      where: { compositeFilter: { op: "AND", filters: [equality("school", input.school), equality("schoolId", input.schoolId), equality("role", input.role)] } },
      limit: 2
    } })
  });
  if (!response.ok) throw new Error("Account query failed");
  const documents = (await response.json()).filter((row) => row.document).map((row) => row.document.fields);
  if (documents.length !== 1) return null;
  const { id, email } = documents[0];
  return id?.stringValue && email?.stringValue ? { uid: id.stringValue, email: email.stringValue } : null;
}
__name(accountFor, "accountFor");
var worker_default = {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = { "Cache-Control": "no-store", Vary: "Origin" };
    const respond = /* @__PURE__ */ __name((status, body) => Response.json(body, { status, headers }), "respond");
    if (!origin || !env.ALLOWED_ORIGINS?.split(",").map((value) => value.trim()).includes(origin)) {
      return respond(403, { error: "request_denied" });
    }
    Object.assign(headers, { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" });
    if (new URL(request.url).pathname !== "/school-login") return respond(404, { error: "not_found" });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return respond(405, { error: "method_not_allowed" });
    try {
      const address = request.headers.get("CF-Connecting-IP") || "unknown";
      if (!(await env.LOGIN_LIMIT.limit({ key: address })).success) return respond(429, { error: "too_many_requests" });
      if (Number(request.headers.get("Content-Length")) > 12e3) return respond(400, { error: "invalid_request" });
      const raw = await request.text();
      if (raw.length > 12e3) return respond(400, { error: "invalid_request" });
      let input;
      try {
        input = JSON.parse(raw);
      } catch {
        return respond(400, { error: "invalid_request" });
      }
      const school = typeof input?.school === "string" ? input.school.trim() : "";
      const schoolId = typeof input?.schoolId === "string" ? input.schoolId.trim() : "";
      const { role, password } = input ?? {};
      if (!school || school.length > 80 || !/^[A-Za-z0-9-]{3,32}$/.test(schoolId) || !["student", "professor"].includes(role) || typeof password !== "string" || password.length < 6 || password.length > 4096) {
        return respond(400, { error: "invalid_request" });
      }
      const service = credentials(env);
      const account = await accountFor({ school, schoolId, role }, env, service);
      if (!account) return respond(401, { error: "invalid_credentials" });
      const identity = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: account.email, password, returnSecureToken: true })
      });
      if (!identity.ok) {
        const code = (await identity.json()).error?.message;
        if (identity.status === 429 || code === "TOO_MANY_ATTEMPTS_TRY_LATER") return respond(429, { error: "too_many_requests" });
        return respond(401, { error: "invalid_credentials" });
      }
      if ((await identity.json()).localId !== account.uid) return respond(401, { error: "invalid_credentials" });
      const iat = Math.floor(Date.now() / 1e3);
      const token = await sign(await service.key, {
        iss: service.email,
        sub: service.email,
        aud: firebaseAudience,
        iat,
        exp: iat + 300,
        uid: account.uid
      });
      return respond(200, { token });
    } catch {
      return respond(503, { error: "service_unavailable" });
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
