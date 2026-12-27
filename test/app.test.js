const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

process.env.ADMIN_PASSWORD = "galleryofus-test";
process.env.ADMIN_SESSION_SECRET = "galleryofus-test-secret";
process.env.SPOTIFY_CLIENT_ID = "spotify-test-client";
process.env.SPOTIFY_CLIENT_SECRET = "spotify-test-secret";
process.env.OPENAI_API_KEY = "openai-test-key";
process.env.OPENAI_VISION_MODEL = "gpt-test-vision";
process.env.OPENAI_REASONING_EFFORT = "medium";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "gallery-test-"));

const { createRequestHandler, testUtils } = require("../app-handler");

let server;
let baseUrl;
let lastOpenAIRequest;

async function spotifyFetch(input, options = {}) {
  const url = String(input);
  if (url === "https://accounts.spotify.com/api/token") {
    return new Response(JSON.stringify({ access_token: "spotify-test-token", expires_in: 3600 }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  if (url.startsWith("https://api.spotify.com/v1/search?")) {
    return new Response(JSON.stringify({
      tracks: {
        items: [
          {
            id: "4uLU6hMCjMI75M1A2tKUQC",
            name: "Our Test Song",
            artists: [{ name: "Test Artist" }],
            album: {
              name: "Test Album",
              images: [{ url: "https://i.scdn.co/image/test" }]
            },
            duration_ms: 201000
          }
        ]
      }
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  if (url === "https://api.openai.com/v1/responses") {
    lastOpenAIRequest = JSON.parse(options.body);
    return new Response(JSON.stringify({
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: "Hari kecil yang sederhana ini terasa hangat karena dijalani bersama. Senyum yang tertangkap membuat momen ini layak disimpan lebih lama."
            }
          ]
        }
      ]
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  }

  throw new Error(`Unexpected external request: ${url}`);
}

before(async () => {
  const handler = await createRequestHandler({ serveStaticFiles: true, fetchImpl: spotifyFetch });
  server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

function cookieFrom(response) {
  return response.headers.get("set-cookie")?.split(";", 1)[0] || "";
}

test("keeps multiple moments inside one chapter when media is appended", () => {
  const existingMedia = [
    { type: "image", filename: "chapter-cover.jpg", url: "/uploads/chapter-cover.jpg" },
    { type: "image", filename: "chapter-second.jpg", url: "/uploads/chapter-second.jpg" }
  ];
  const newMedia = [
    { type: "image", filename: "chapter-third.jpg", url: "/uploads/chapter-third.jpg" }
  ];

  assert.deepEqual(
    testUtils.mergeMemoryMedia(existingMedia, newMedia, "append"),
    [...existingMedia, ...newMedia]
  );
  assert.deepEqual(
    testUtils.mergeMemoryMedia(existingMedia, newMedia, "replace"),
    newMedia
  );
  assert.throws(
    () => testUtils.mergeMemoryMedia(Array.from({ length: 24 }, (_, index) => ({ filename: `${index}.jpg` })), newMedia),
    /Maksimal 24 momen/
  );
});

test("accepts only real calendar days as a memory date", () => {
  assert.equal(testUtils.normalizeMemoryDate(" 2024-02-29 "), "2024-02-29");
  assert.equal(testUtils.normalizeMemoryDate(""), "");
  assert.equal(testUtils.normalizeMemoryDate(undefined), "");
  for (const invalid of ["2025-02-29", "2026-13-01", "19/06/2026", "0002-01-01", "2026-06-19T00:00:00Z"]) {
    assert.throws(() => testUtils.normalizeMemoryDate(invalid), /Tanggal momen tidak valid/, invalid);
  }
});

test("orders the timeline by memory date and falls back to the upload day", async () => {
  const { sortByMemoryDay, getMemoryDay } = await import("../src/lib/timeline.js");
  const entries = [
    { id: "uploaded-only", createdAt: "2026-03-10T08:00:00.000Z" },
    { id: "same-day-later-upload", memoryDate: "2025-01-05", createdAt: "2026-09-22T13:00:00.000Z" },
    { id: "same-day-earlier-upload", memoryDate: "2025-01-05", createdAt: "2026-09-22T12:00:00.000Z" },
    { id: "oldest-memory-newest-upload", memoryDate: "2024-12-31", createdAt: "2026-09-23T12:00:00.000Z" }
  ];

  assert.deepEqual(sortByMemoryDay(entries).map((entry) => entry.id), [
    "oldest-memory-newest-upload",
    "same-day-earlier-upload",
    "same-day-later-upload",
    "uploaded-only"
  ]);
  assert.equal(getMemoryDay(entries[1]).getDate(), 5);
});

test("describes the time between two memories", async () => {
  const { describeElapsed, threadSlack } = await import("../src/lib/timeline.js");
  const from = new Date(2025, 0, 31);
  const elapsed = (year, month, day) => describeElapsed(from, new Date(year, month - 1, day));

  assert.equal(elapsed(2025, 1, 31), "");
  assert.equal(elapsed(2025, 2, 1), "besoknya");
  assert.equal(elapsed(2025, 2, 6), "6 hari kemudian");
  assert.equal(elapsed(2025, 2, 7), "seminggu kemudian");
  assert.equal(elapsed(2025, 2, 28), "4 minggu kemudian");
  assert.equal(elapsed(2025, 3, 31), "2 bulan kemudian");
  assert.equal(elapsed(2026, 1, 31), "setahun kemudian");
  assert.equal(elapsed(2026, 3, 31), "1 tahun 2 bulan kemudian");
  assert.equal(elapsed(2027, 2, 1), "2 tahun kemudian");
  assert.ok(threadSlack(7) < threadSlack(30) && threadSlack(30) < threadSlack(365));
});

test("hangs the thread through every stop without doubling back", async () => {
  const { buildThread } = await import("../src/lib/thread-path.js");
  const readPoints = (path) => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((match) => [Number(match[1]), Number(match[2])]);
  const spool = { x: 700, y: 80, bottom: 200, reach: 900 };
  const layouts = {
    // The second photo hangs beside the first one.
    beside: [spool, { x: 700, y: 300, bottom: 900, reach: 200 }, { x: 300, y: 650, bottom: 1250, reach: 200 }],
    // A long time apart: other column, but already just below the first photo.
    besideLate: [spool, { x: 700, y: 300, bottom: 900, reach: 200 }, { x: 300, y: 910, bottom: 1510, reach: 200 }],
    // Phones: every photo hangs below the previous one.
    stacked: [spool, { x: 210, y: 300, bottom: 800, reach: 160 }, { x: 180, y: 950, bottom: 1450, reach: 160 }]
  };

  for (const [name, stops] of Object.entries(layouts)) {
    const { path, knots } = buildThread(stops);
    const points = readPoints(path);
    stops.forEach((stop) => assert.ok(points.some(([x, y]) => x === stop.x && y === stop.y), `${name}: ${stop.x},${stop.y}`));
    points.slice(1).forEach(([, y], index) => assert.ok(y >= points[index][1], `${name}: ${y} after ${points[index][1]}`));
    knots.forEach((knot, index) => assert.ok(knot.y > stops[index].y && knot.y < stops[index + 1].y, name));
  }

  // In another column the label clears the first photo and stays well above the second.
  for (const name of ["beside", "besideLate"]) {
    const knot = buildThread(layouts[name]).knots[1];
    assert.ok(knot.x < 500 && layouts[name][2].y - knot.y > 60, `${name}: ${knot.x},${knot.y}`);
  }
  // Stacked, the thread leaves from under the photo and the label sits mid-gap.
  assert.ok(readPoints(buildThread(layouts.stacked).path).some(([x, y]) => x === 210 && y === 800));
  assert.equal(buildThread(layouts.stacked).knots[1].x, 195);
  assert.deepEqual(buildThread([]), { path: "", knots: [] });
});

test("serves the public app and JSON data", async () => {
  const [home, gallery, config] = await Promise.all([
    fetch(`${baseUrl}/`),
    fetch(`${baseUrl}/api/gallery`),
    fetch(`${baseUrl}/api/site-config`)
  ]);

  assert.equal(home.status, 200);
  assert.match(await home.text(), /Gallery of Us/);
  assert.equal(gallery.status, 200);
  assert.ok(Array.isArray(await gallery.json()));
  assert.equal(config.status, 200);
  assert.equal(typeof (await config.json()).musicTitle, "string");
});

test("serves the logo and icons that the pages point to", async () => {
  const html = await (await fetch(`${baseUrl}/`)).text();

  for (const [file, type] of [["/logo.svg", "image/svg+xml"], ["/favicon.svg", "image/svg+xml"], ["/apple-touch-icon.png", "image/png"]]) {
    assert.ok(html.includes(`href="${file}"`), file);
    const response = await fetch(baseUrl + file);
    assert.equal(response.status, 200, file);
    assert.match(response.headers.get("content-type"), new RegExp(type.replace("+", "\\+")));
  }
});

test("gives the dark admin panel its own logo and theme before the first paint", async () => {
  const entry = cookieFrom(await fetch(`${baseUrl}/api/admin/shortcut`, { method: "POST" }));
  const html = await (await fetch(`${baseUrl}/admin.html`, { headers: { Cookie: entry } })).text();
  assert.ok(html.indexOf("applyAdminTheme(") > 0 && html.indexOf("applyAdminTheme(") < html.indexOf("<body"));

  const logo = await fetch(`${baseUrl}/logo-dark.svg`);
  assert.equal(logo.status, 200);
  assert.match(logo.headers.get("content-type"), /image\/svg\+xml/);
});

test("keeps admin files behind the shortcut cookie", async () => {
  const directAdmin = await fetch(`${baseUrl}/admin.html`);
  assert.equal(directAdmin.status, 404);

  const directVercelRewrite = await fetch(`${baseUrl}/api/index?__gallery_page=admin`);
  assert.equal(directVercelRewrite.status, 404);

  const shortcut = await fetch(`${baseUrl}/api/admin/shortcut`, { method: "POST" });
  const entryCookie = cookieFrom(shortcut);
  assert.ok(entryCookie.startsWith("admin_entry="));

  const protectedAdmin = await fetch(`${baseUrl}/admin.html`, {
    headers: { Cookie: entryCookie }
  });
  assert.equal(protectedAdmin.status, 200);
  assert.match(await protectedAdmin.text(), /membuka arsip pribadi/);

  const protectedVercelRewrite = await fetch(`${baseUrl}/api/index?__gallery_page=admin`, {
    headers: { Cookie: entryCookie }
  });
  assert.equal(protectedVercelRewrite.status, 200);
  assert.match(await protectedVercelRewrite.text(), /membuka arsip pribadi/);
});

test("creates an admin session and rejects unsupported music links", async () => {
  const login = await fetch(`${baseUrl}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "galleryofus-test" })
  });
  const sessionCookie = cookieFrom(login);
  assert.equal(login.status, 200);
  assert.ok(sessionCookie.startsWith("session="));

  const session = await fetch(`${baseUrl}/api/admin/session`, {
    headers: { Cookie: sessionCookie }
  });
  assert.deepEqual(await session.json(), { authenticated: true });

  const spotifySearch = await fetch(`${baseUrl}/api/admin/spotify/search?q=our%20song`, {
    headers: { Cookie: sessionCookie }
  });
  assert.equal(spotifySearch.status, 200);
  assert.deepEqual((await spotifySearch.json()).tracks[0], {
    id: "4uLU6hMCjMI75M1A2tKUQC",
    uri: "spotify:track:4uLU6hMCjMI75M1A2tKUQC",
    url: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
    name: "Our Test Song",
    artist: "Test Artist",
    album: "Test Album",
    imageUrl: "https://i.scdn.co/image/test",
    durationMs: 201000
  });

  const invalidSpotify = await fetch(`${baseUrl}/api/admin/settings`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie
    },
    body: JSON.stringify({
      musicSource: "spotify",
      spotifyTrack: {
        id: "not-a-track-id",
        name: "Invalid",
        artist: "Invalid"
      }
    })
  });
  assert.equal(invalidSpotify.status, 400);
  assert.match((await invalidSpotify.json()).error, /Pilih lagu/);

  const invalidMusic = await fetch(`${baseUrl}/api/admin/settings`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie
    },
    body: JSON.stringify({
      musicTitle: "Test",
      musicUrl: "https://www.youtube.com/watch?v=test",
      replaceMusicUrl: true
    })
  });
  assert.equal(invalidMusic.status, 400);
  assert.match((await invalidMusic.json()).error, /direct audio file/);

  const invalidMedia = await fetch(`${baseUrl}/api/admin/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie
    },
    body: JSON.stringify({
      title: "Invalid file",
      files: [
        {
          originalName: "notes.txt",
          mimeType: "text/plain",
          fileData: "data:text/plain;base64,dGVzdA=="
        }
      ]
    })
  });
  assert.equal(invalidMedia.status, 400);
  assert.match((await invalidMedia.json()).error, /belum didukung/);

  const invalidDate = await fetch(`${baseUrl}/api/admin/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie
    },
    body: JSON.stringify({
      title: "Invalid date",
      memoryDate: "2026-02-30",
      files: [{ originalName: "a.png", mimeType: "image/png", fileData: "data:image/png;base64,dGVzdA==" }]
    })
  });
  assert.equal(invalidDate.status, 400);
  assert.match((await invalidDate.json()).error, /Tanggal momen tidak valid/);

  const aiDescription = await fetch(`${baseUrl}/api/admin/ai/description`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie
    },
    body: JSON.stringify({
      title: "Sore pertama kita",
      image: {
        originalName: "memory.png",
        mimeType: "image/png",
        fileData: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
      }
    })
  });
  assert.equal(aiDescription.status, 200);
  assert.deepEqual(await aiDescription.json(), {
    description: "Hari kecil yang sederhana ini terasa hangat karena dijalani bersama. Senyum yang tertangkap membuat momen ini layak disimpan lebih lama.",
    model: "gpt-test-vision"
  });
  assert.equal(lastOpenAIRequest.model, "gpt-test-vision");
  assert.equal(lastOpenAIRequest.reasoning.effort, "medium");
  assert.equal(lastOpenAIRequest.store, false);
  assert.match(lastOpenAIRequest.input[0].content[0].text, /Sore pertama kita/);
  assert.match(lastOpenAIRequest.input[0].content[1].image_url, /^data:image\/png;base64,/);

  const invalidAiImage = await fetch(`${baseUrl}/api/admin/ai/description`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: sessionCookie
    },
    body: JSON.stringify({
      title: "SVG memory",
      image: {
        mimeType: "image/svg+xml",
        fileData: "data:image/svg+xml;base64,PHN2Zy8+"
      }
    })
  });
  assert.equal(invalidAiImage.status, 400);
  assert.match((await invalidAiImage.json()).error, /belum didukung/);
});

test("returns 404 for missing static assets", async () => {
  const response = await fetch(`${baseUrl}/uploads/does-not-exist.jpg`);
  assert.equal(response.status, 404);
});
