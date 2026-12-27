const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, beforeEach, test } = require("node:test");

process.env.ADMIN_PASSWORD = "galleryofus-test";
process.env.ADMIN_SESSION_SECRET = "galleryofus-test-secret";
process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_teststore_notarealtoken";
delete process.env.BLOB_DATA_PREFIX;
delete process.env.BLOB_UPLOAD_PREFIX;

const { createRequestHandler } = require("../app-handler");
// The blob client sends its requests through its own undici.
const { MockAgent, setGlobalDispatcher } = require(require.resolve("undici", { paths: [require.resolve("@vercel/blob")] }));

const PHOTO = "/api/blob?path=uploads%2Fa.webp";
const store = new Map([["uploads/a.webp", "photo"]]);
const reads = [];
let broken = false;
let server;
let baseUrl;

before(async () => {
  const agent = new MockAgent();
  agent.disableNetConnect();
  setGlobalDispatcher(agent);

  agent.get(/private\.blob\.vercel-storage\.com$/).intercept({ path: () => true, method: "GET" }).reply(({ path }) => {
    reads.push(path);
    if (broken) return { statusCode: 503, data: "" };
    const content = store.get(decodeURIComponent(path.slice(1).split("?")[0]));
    return content === undefined ? { statusCode: 404, data: "" } : { statusCode: 200, data: content };
  }).persist();
  agent.get(/^https:\/\/vercel\.com$/).intercept({ path: () => true, method: "PUT" }).reply(({ path, body }) => {
    const pathname = new URL(path, "https://vercel.com").searchParams.get("pathname");
    store.set(pathname, String(body));
    return { statusCode: 200, data: { url: `https://teststore.private.blob.vercel-storage.com/${pathname}`, pathname } };
  }).persist();

  server = http.createServer(await createRequestHandler());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  broken = false;
});

after(() => new Promise((resolve) => server.close(resolve)));

// Plain http, because the mock takes over the global fetch as well.
function call(method, pathname, { cookie = "", body } = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request(baseUrl + pathname, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie }
    }, async (response) => {
      let text = "";
      for await (const chunk of response) text += chunk;
      resolve({ status: response.statusCode, headers: response.headers, text });
    });
    request.on("error", reject);
    request.end(body && JSON.stringify(body));
  });
}

function cookieFrom(response) {
  return response.headers["set-cookie"]?.[0].split(";", 1)[0] || "";
}

test("shows no photo while the blob store cannot say whether it is locked", async (t) => {
  t.mock.method(console, "error", () => {});
  broken = true;
  assert.equal((await call("GET", PHOTO)).status, 500);
  assert.equal((await call("GET", "/api/gallery")).status, 500);
});

test("only hands out uploads, never the data next to them", async () => {
  assert.equal((await call("GET", PHOTO)).text, "photo");
  for (const pathname of ["data/gate.json", "data/settings.json", "uploads/../data/gate.json", "/uploads/a.webp", "uploads", ""]) {
    assert.equal((await call("GET", `/api/blob?path=${encodeURIComponent(pathname)}`)).status, 400, pathname);
  }
});

test("locks the photos in the blob store", async () => {
  const admin = cookieFrom(await call("POST", "/api/admin/login", { body: { password: "galleryofus-test" } }));
  const saved = await call("PUT", "/api/admin/gate", { cookie: admin, body: { question: "Kita pesan apa?", answer: "Es Kopi Susu" } });
  assert.deepEqual(JSON.parse(saved.text), { locked: true, question: "Kita pesan apa?" });
  assert.doesNotMatch(store.get("data/gate.json"), /kopi/i);
  // The freshest copy, not the one the blob CDN still remembers.
  assert.ok(reads.filter((path) => path.startsWith("/data/gate.json")).every((path) => path.includes("cache=0")));

  const locked = await call("GET", PHOTO);
  assert.equal(locked.status, 401);
  assert.equal(locked.headers["cache-control"], "no-store");

  const guest = cookieFrom(await call("POST", "/api/gate/open", { body: { answer: "es kopi susu" } }));
  const photo = await call("GET", PHOTO, { cookie: guest });
  assert.equal(photo.headers["cache-control"], "private, max-age=3600");
  assert.equal(photo.text, "photo");

  assert.equal((await call("DELETE", "/api/admin/gate", { cookie: admin })).status, 200);
  assert.equal((await call("GET", PHOTO)).status, 200);
});
