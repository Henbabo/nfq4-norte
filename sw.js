/* NFQ4 Norte — service worker: guarda as telas, scripts, estilos, ícones e fotos
   para o aplicativo abrir sem internet. Não guarda dados de vendas (eles ficam no
   armazenamento do navegador e nunca são apagados por este arquivo). */
importScripts('js/arquivos.js');

var CACHE = 'nfq4-app-' + self.NFQ4_VERSAO;
var TIPOS = { png: 'image/', jpg: 'image/', jpeg: 'image/', webp: 'image/' };

function abs(u) { return new URL(u, self.location.href).href; }

/* Baixa um arquivo e recusa respostas que não sejam o próprio arquivo
   (página de login, erro, redirecionamento para outro endereço etc.). */
function baixarUm(u) {
  var url = abs(u);
  return fetch(url, { cache: 'reload', credentials: 'same-origin' }).then(function (res) {
    if (!res.ok) throw new Error('status ' + res.status + ' em ' + u);
    var esperado = new URL(url);
    var final = new URL(res.url || url);
    if (final.origin !== esperado.origin) throw new Error('redirecionado para outro endereço: ' + u);
    if (res.redirected) {
      var dir = esperado.pathname.replace(/index\.html$/, '');
      if (final.pathname !== esperado.pathname && final.pathname !== dir) throw new Error('redirecionado: ' + u);
    }
    var ext = (esperado.pathname.split('.').pop() || '').toLowerCase();
    var ct = (res.headers.get('content-type') || '').toLowerCase();
    // Uma página HTML no lugar de script/estilo/imagem indica login ou erro: não guardar.
    var ehHtml = ct.indexOf('text/html') > -1;
    if (ext === 'html' ? (ct && !ehHtml) : ehHtml) throw new Error('conteúdo inesperado em ' + u + ' (' + ct + ')');
    if (TIPOS[ext] === 'image/' && ct && ct.indexOf('image/') === -1 && ct.indexOf('octet-stream') === -1) throw new Error('não é imagem: ' + u);
    return res.blob().then(function (b) {
      return new Response(b, { status: 200, headers: { 'content-type': ct || 'application/octet-stream' } });
    });
  });
}

function prepararTudo() {
  return caches.open(CACHE).then(function (cache) {
    var falhas = [];
    return Promise.all(self.NFQ4_ARQUIVOS.map(function (u) {
      return baixarUm(u).then(function (r) { return cache.put(abs(u), r); })
        .catch(function (e) { falhas.push(u + ' — ' + e.message); });
    })).then(function () { return falhas; });
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(prepararTudo().then(function (falhas) {
    if (falhas.length) throw new Error('Arquivos não preparados: ' + falhas.join('; '));
    // Primeira instalação: ativa já. Atualizações esperam o usuário escolher o momento.
    if (!self.registration.active) return self.skipWaiting();
  }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (nomes) {
    return Promise.all(nomes.filter(function (n) { return n.indexOf('nfq4-app-') === 0 && n !== CACHE; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (event) {
  var d = event.data || {};
  if (d.tipo === 'pular-espera') self.skipWaiting();
  if (d.tipo === 'preparar') {
    event.waitUntil(prepararTudo().then(function (falhas) {
      if (event.source) event.source.postMessage({ tipo: 'preparado', versao: self.NFQ4_VERSAO, falhas: falhas });
    }));
  }
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return;

  if (req.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(abs('index.html')).then(function (r) {
        if (r) return r;
        return fetch(req).catch(function () {
          return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
            '<body style="font-family:sans-serif;padding:24px"><h2>Sem internet</h2><p>O NFQ4 Norte ainda não foi preparado para uso sem internet neste aparelho. Conecte-se e abra o aplicativo uma vez.</p></body>',
            { headers: { 'content-type': 'text/html; charset=utf-8' } });
        });
      });
    }));
    return;
  }

  event.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (r) { return r || fetch(req); });
  }));
});
