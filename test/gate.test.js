const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

process.env.ADMIN_PASSWORD = "galleryofus-test";
process.env.ADMIN_SESSION_SECRET = "galleryofus-test-secret";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "gallery-gate-test-"));

const GATE_FILE = path.join(process.env.DATA_DIR, "gate.json");
const QUESTION = "Kita pesan apa waktu pertama ketemu?";
const { createRequestHandler } = require("../app-handler");
const { createThrottle, normalizeAnswer } = require("../gate");

let server;
let baseUrl;
let adminCookie;

before(async () => {
  server = http.createServer(await createRequestHandler({ serveStaticFiles: true }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
});

function call(method, url, { cookie = "", body } = {}) {
  return fetch(baseUrl + url, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: body && JSON.stringify(body)
  });
}

function cookieFrom(response) {
  return response.headers.get("set-cookie")?.split(";", 1)[0] || "";
}

const openGate = (answer) => call("POST", "/api/gate/open", { body: { answer } });
const saveGate = (body) => call("PUT", "/api/admin/gate", { cookie: adminCookie, body });
const galleryStatus = async (cookie) => (await call("GET", "/api/gallery", { cookie })).status;

test("shows nothing while the gate cannot be read", async (t) => {
  t.mock.method(console, "error", () => {});
  fs.writeFileSync(GATE_FILE, "{ broken");
  assert.equal(await galleryStatus(), 500);
  fs.rmSync(GATE_FILE);
  assert.equal(await galleryStatus(), 200);
});

test("does not accept the admin entry cookie as an admin session", async () => {
  const entry = cookieFrom(await call("POST", "/api/admin/shortcut"));
  const forged = entry.replace("admin_entry=", "session=");

  const session = await call("GET", "/api/admin/session", { cookie: forged });
  assert.deepEqual(await session.json(), { authenticated: false });
  assert.equal((await call("PUT", "/api/admin/settings", { cookie: forged, body: {} })).status, 401);
  assert.equal((await call("GET", "/api/admin/gate", { cookie: forged })).status, 401);
});

test("locks every photo and story until the question is answered", async () => {
  adminCookie = cookieFrom(await call("POST", "/api/admin/login", { body: { password: "galleryofus-test" } }));
  assert.deepEqual(await (await call("GET", "/api/admin/gate", { cookie: adminCookie })).json(), { locked: false, question: "" });
  assert.equal(await galleryStatus(), 200);

  assert.equal((await saveGate({ question: QUESTION, answer: "Es!" })).status, 400);
  assert.equal((await saveGate({ question: " ", answer: "Es Kopi Susu" })).status, 400);
  assert.equal(await galleryStatus(), 200);

  const saved = await saveGate({ question: QUESTION, answer: "Es Kopi Susu" });
  assert.deepEqual(await saved.json(), { locked: true, question: QUESTION });
  assert.doesNotMatch(fs.readFileSync(GATE_FILE, "utf8"), /kopi/i);

  for (const url of ["/api/gallery", "/api/site-config", "/uploads/seed-heart.svg", "/uploads/../uploads/seed-heart.svg", "/%75ploads/seed-heart.svg"]) {
    const locked = await call("GET", url);
    assert.equal(locked.status, 401, url);
    assert.deepEqual(await locked.json(), { error: "Amplopnya masih tertutup.", locked: true, question: QUESTION }, url);
  }

  const wrong = await openGate("teh manis");
  assert.equal(wrong.status, 401);
  assert.equal(cookieFrom(wrong), "");
  assert.equal((await openGate()).status, 401);

  const opened = await openGate("es kopi-susu!");
  assert.equal(opened.status, 200);
  assert.match(opened.headers.get("set-cookie"), /HttpOnly/);
  const guest = cookieFrom(opened);
  assert.equal(await galleryStatus(guest), 200);
  const upload = await call("GET", "/uploads/seed-heart.svg", { cookie: guest });
  assert.equal(upload.status, 200);
  assert.match(upload.headers.get("cache-control"), /private/);

  // A guest may look, but is not an admin.
  const forged = guest.replace("guest=", "session=");
  assert.deepEqual(await (await call("GET", "/api/admin/session", { cookie: forged })).json(), { authenticated: false });
  assert.equal(await galleryStatus(adminCookie), 200);

  // Rewording the question keeps guests in; a new answer asks everyone again.
  assert.equal((await saveGate({ question: "Kita pesan apa?", answer: "" })).status, 200);
  assert.equal(await galleryStatus(guest), 200);
  assert.equal((await saveGate({ question: QUESTION, answer: "Matcha Latte" })).status, 200);
  assert.equal(await galleryStatus(guest), 401);

  assert.equal((await call("DELETE", "/api/admin/gate", { cookie: adminCookie })).status, 200);
  assert.equal(await galleryStatus(), 200);
});

test("stops guessing after a few tries", async () => {
  await saveGate({ question: QUESTION, answer: "Es Kopi Susu" });
  const statuses = await Promise.all(Array.from({ length: 12 }, (_, index) => openGate(`tebakan ${index}`).then((response) => response.status)));
  assert.equal(statuses.filter((status) => status === 401).length, 8);
  assert.equal(statuses.filter((status) => status === 429).length, 4);
  const blocked = await openGate("Es Kopi Susu");
  assert.equal(blocked.status, 429);
  assert.match((await blocked.json()).error, /Coba lagi 10 menit lagi/);

  const logins = [];
  for (let index = 0; index < 9; index += 1) logins.push((await call("POST", "/api/admin/login", { body: { password: "salah" } })).status);
  assert.deepEqual(logins, [...Array(8).fill(401), 429]);
});

test("counts tries per visitor and starts over after the wait", () => {
  const throttle = createThrottle({ limit: 2, windowMs: 1000, maxKeys: 2 });
  assert.deepEqual([throttle.take("a", 0), throttle.take("a", 100), throttle.take("a", 400)], [0, 0, 600]);
  assert.equal(throttle.take("b", 400), 0);
  assert.equal(throttle.take("a", 1000), 0);
  throttle.clear("a");
  assert.deepEqual([throttle.take("a", 1001), throttle.take("a", 1001)], [0, 0]);
});

test("ignores capitals, spaces and punctuation in the answer", () => {
  assert.equal(normalizeAnswer(" 11-01-2025 "), "11012025");
  assert.equal(normalizeAnswer("Café Kita!"), normalizeAnswer("cafe kita"));
  assert.equal(normalizeAnswer(undefined), "");
});
