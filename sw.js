// Guarda la app en el celu para que abra aunque no haya internet.
// Muestra la copia guardada al instante y, si hay internet, la actualiza en segundo plano
// (los cambios que publiques se ven la siguiente vez que se abra la app).
const CACHE = 'tilda-v3';
const ARCHIVOS = ['./index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  // Solo archivos de la propia app. Lo que va a la planilla (Google) pasa directo.
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  // La app preguntando "¿hay versión nueva?": va directo a internet, sin guardar nada.
  if (url.searchParams.has('buscar-version')) return;
  // Cualquier apertura de la app (con o sin ?l=…) usa la misma página guardada.
  const clave = req.mode === 'navigate' ? new Request('./index.html') : req;

  e.respondWith(caches.open(CACHE).then(async cache => {
    const guardada = await cache.match(clave, { ignoreSearch: true });
    // 'no-cache': siempre le pregunta a GitHub si hay algo nuevo (si no cambió, es una consulta mínima).
    const deRed = fetch(req.mode === 'navigate' ? req.url : req, { cache: 'no-cache' })
      .then(res => { if (res.ok) cache.put(clave, res.clone()); return res; })
      .catch(() => null);
    if (guardada) { e.waitUntil(deRed); return guardada; }
    return (await deRed) || new Response('Sin conexión y la app todavía no se había guardado en este celu.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }));
});
