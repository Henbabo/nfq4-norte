/* Lista única dos arquivos que o aplicativo precisa para abrir sem internet.
   Lida pela página e pelo service worker (sw.js).
   AO PUBLICAR UMA ATUALIZAÇÃO: aumente NFQ4_VERSAO. */
self.NFQ4_VERSAO = '1.0.0';

/* Fotos das embalagens (recortadas do catálogo FQ4), pasta img/produtos. */
self.NFQ4_FOTOS = {
  'p-diesel-1-l': 'img/produtos/diesel-1-l.jpg',
  'p-diesel-100-ml': 'img/produtos/diesel-100-ml.jpg',
  'p-diesel-20-l': 'img/produtos/diesel-20-l.jpg',
  'p-diesel-200-ml': 'img/produtos/diesel-200-ml.jpg',
  'p-diesel-5-l': 'img/produtos/diesel-5-l.jpg',
  'p-dose-unica-40-ml': 'img/produtos/dose-unica-40-ml.jpg',
  'p-dpf-diesel-500-ml': 'img/produtos/dpf-diesel-500-ml.jpg',
  'p-dpf-flex-250-ml': 'img/produtos/dpf-flex-250-ml.jpg',
  'p-flex-1-l': 'img/produtos/flex-1-l.jpg',
  'p-flex-100-ml': 'img/produtos/flex-100-ml.jpg',
  'p-flex-20-l': 'img/produtos/flex-20-l.jpg',
  'p-flex-200-ml': 'img/produtos/flex-200-ml.jpg',
  'p-flex-5-l': 'img/produtos/flex-5-l.jpg',
  'p-moto-40-ml': 'img/produtos/moto-40-ml.jpg',
  'p-nautica-1-l': 'img/produtos/nautica-1-l.jpg',
  'p-nautica-100-ml': 'img/produtos/nautica-100-ml.jpg',
  'p-nautica-200-ml': 'img/produtos/nautica-200-ml.jpg'
};

self.NFQ4_ARQUIVOS = [
  'index.html',
  'css/app.css',
  'js/arquivos.js',
  'js/core.js',
  'js/app.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'img/sem-foto.svg',
  'img/logo.png'
];
Object.keys(self.NFQ4_FOTOS).forEach(function (k) { self.NFQ4_ARQUIVOS.push(self.NFQ4_FOTOS[k]); });
