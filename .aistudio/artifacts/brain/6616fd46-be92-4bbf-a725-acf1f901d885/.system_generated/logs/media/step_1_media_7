/* sw_mori.js — fa funzionare il sito offline. Va nella stessa cartella di index.html.
   Se aggiungi canzoni o foto nelle cartelle, scrivile in site-config.js (offlineAssets)
   e cambia il numero qui sotto (v2 -> v3). */
const CACHE = "mori-offline-v3";

self.window = self; // site-config.js scrive in window.SITE
try {
  importScripts("site-config.js");
} catch (e) {}

const FILES = [
  ...new Set([
    "./",
    "index.html",
    "assets/foto/icona-sito.gif",
    "manifest_mori.json",
    "assets/foto/icon-192.png",
    "style_mori.css",
    "readme/readme_mori.css",
    "extras/extras.css",
    "assets/foto/cover1.gif",
    "tamagochi/pou_mori.html",
    "games/index.html",
    "config.js",
    "site-config.js",
    "extras/extras.js",
    "readme/readme.js",
    "diario-foto.js",
    "app_mori.js",
    "style-prefs.js",
    "suonerie_mori.js",
    "meme/daily-meme.html",
    ...((self.SITE && self.SITE.offlineAssets) || []),
  ]),
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // uno alla volta: se un file manca, gli altri vengono salvati lo stesso
      for (const url of FILES) {
        try {
          const res = await fetch(url, { cache: "reload" });
          if (res.status === 200) await cache.put(url, res);
        } catch (err) {}
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith("mori-offline-") && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

// controllo: quali file non sono stati salvati?
self.addEventListener("message", (e) => {
  if (e.data !== "check" || !e.ports[0]) return;
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const missing = [];
      for (const url of FILES) if (!(await cache.match(url))) missing.push(url);
      e.ports[0].postMessage(missing);
    })(),
  );
});

async function fromCache(req) {
  const cache = await caches.open(CACHE);
  return (
    (await cache.match(req.url)) ||
    (await cache.match(req.url, { ignoreSearch: true })) ||
    (await caches.match(req.url, { ignoreSearch: true }))
  );
}

async function save(req, res) {
  if (res.status === 200 || res.type === "opaque") (await caches.open(CACHE)).put(req.url, res.clone()).catch(() => {});
  return res;
}

// iPhone/iPad chiedono gli mp3 "a pezzi": ritagliamo il pezzo dal file salvato
async function slice(req, res) {
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  if (!range || res.status !== 200) return res;
  const blob = await res.blob();
  let start = range[1] ? Number(range[1]) : blob.size - Number(range[2]);
  let end = range[1] && range[2] ? Number(range[2]) : blob.size - 1;
  start = Math.max(0, start);
  end = Math.min(end, blob.size - 1);
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${blob.size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || !req.url.startsWith("http")) return;
  const url = new URL(req.url);
  const local = url.origin === location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!local && !font) return; // mappe, link esterni ecc. serve internet

  const media = font || /\.(mp3|m4a|wav|ogg|mp4|jpe?g|png|gif|webp|svg|woff2?)$/i.test(url.pathname);

  e.respondWith(
    (async () => {
      if (media) {
        // foto e musica: prima la copia salvata
        const hit = await fromCache(req);
        if (hit) return slice(req, hit);
        if (req.headers.has("range")) return fetch(req);
        return save(req, await fetch(req));
      }
      try {
        // pagine e codice: prima internet, così vedi gli aggiornamenti
        return await save(req, await fetch(req));
      } catch (err) {
        let hit = await fromCache(req);
        if (!hit && req.destination === "document") hit = await fromCache(new Request("index.html"));
        if (!hit) return Response.error();
        return hit.redirected ? new Response(hit.body, { headers: hit.headers }) : hit;
      }
    })(),
  );
});
