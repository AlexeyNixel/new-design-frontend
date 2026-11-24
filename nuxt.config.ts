import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';

// Публичный адрес сайта — для sitemap, robots.txt и canonical
// Кеш для медиа из CMS (30 дней) и для файлов public/ без хеша в имени (7 дней)
const MEDIA_CACHE = 'public, max-age=2592000';
const STATIC_CACHE = 'public, max-age=604800, stale-while-revalidate=86400';

// S3-хранилище Silo — бакеты `site` (файлы старого сайта) и `dev` (загрузки CMS)
const STORAGE_HOST = 'https://s3.infomania.ru';

// Правила кеша для файлов в корне public/ (картинки, иконки, манифест).
// Маски вида '/*.png' роутер Nitro не поддерживает — перечисляем файлы явно.
const publicFileCacheRules = Object.fromEntries(
  readdirSync('public', { withFileTypes: true })
    .filter(entry => entry.isFile() && !entry.name.endsWith('.txt'))
    .map(entry => [
      `/${entry.name}`,
      { headers: { 'cache-control': STATIC_CACHE } },
    ]),
);

const SITE_URL = process.env.NUXT_PUBLIC_SITE_URL || 'https://infomania.ru';

export default defineNuxtConfig({
  modules: ['@nuxt/ui', 'nuxt-swiper', 'dayjs-nuxt', '@nuxtjs/sitemap'],
  devtools: { enabled: true },
  app: {
    head: {
      htmlAttrs: {
        lang: 'ru',
      },
      meta: [{ name: 'theme-color', content: '#157486' }],
      link: [
        // Иконки: .ico — для старых браузеров и ботов, SVG — для современных вкладок
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
        {
          rel: 'preload',
          as: 'font',
          href: '/fonts/Montserrat-Regular.woff2',
          crossorigin: 'anonymous',
          type: 'font/woff2',
        },
        {
          rel: 'preconnect',
          href: STORAGE_HOST,
        },
      ],
      script: [
        // Виджет онлайн-чата Jivo — подключается на всех страницах
        {
          src: '//code.jivo.ru/widget/yWouUDfRrz',
          tagPosition: 'bodyClose',
        },
        // Яндекс.Метрика (счётчик 29661290): Вебвизор, карта кликов, точный отказ,
        // ssr:true — чтобы переходы между страницами (client-side навигация Nuxt) тоже считались визитами
        {
          innerHTML: `
            (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
            m[i].l=1*new Date();
            for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
            k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
            (window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");

            ym(29661290, "init", {
              ssr: true,
              webvisor: true,
              clickmap: true,
              accurateTrackBounce: true,
              trackLinks: true
            });
          `,
        },
        // Счётчик culturaltracking.ru (pixelId 3163)
        // {
        //   'async': 'true',
        //   'src': 'https://culturaltracking.ru/static/js/spxl.js?pixelId=3163',
        //   'data-pixel-id': 3163,
        // },
        // Umami (self-hosted, metric.infomania.ru)
        {
          'defer': true,
          'src': 'https://metric.infomania.ru/script.js',
          'data-website-id': 'a6fa42c2-7c25-48a9-ace6-53fead54dabf',
          // считать только прод, без localhost
          'data-domains': 'infomania.ru',
        },
      ],
      noscript: [
        {
          innerHTML:
            '<div><img src="https://mc.yandex.ru/watch/29661290" style="position:absolute; left:-9999px;" alt="" /></div>',
        },
      ],
    },
  },
  // Остальные CSS подключаются внутри main.css (см. комментарий там)
  css: ['~/assets/css/main.css'],
  site: {
    url: SITE_URL,
    name: 'НОМБ — Новосибирская областная молодёжная библиотека',
  },
  ui: {
    colorMode: false,
    fonts: false,
  },
  icon: {
    // Наборы иконок (@iconify-json/*) лежат в зависимостях и отдаются с нашего же
    // сервера через /api/_nuxt_icon — снаружи (api.iconify.design) в рантайме не ходим.
    serverBundle: {
      // Не вшивать 37 МБ icons.json в Nitro-бандл: при такой сборке Rollup
      // разворачивает все коллекции разом и падает по памяти в Docker
      // ("Reached heap limit"). JSON остаётся внешним файлом и грузится по требованию.
      externalizeIconsJson: true,
    },
  },
  runtimeConfig: {
    public: {
      apiBaseUrl: process.env.NUXT_PUBLIC_API_BASE,
      siteUrl: SITE_URL,
    },
  },
  compatibilityDate: '2025-07-15',
  nitro: {
    // Заранее сжатые .gz/.br-версии статики (_nuxt, public) — Nitro отдаёт их по Accept-Encoding
    compressPublicAssets: { gzip: true, brotli: true },

    // Файлы pdf.js для мобильного просмотра PDF (app/components/common/PdfViewer.vue):
    // декодеры сканов (wasm), кодировки и стандартные шрифты
    publicAssets: ['wasm', 'cmaps', 'standard_fonts', 'iccs'].map(dir => ({
      dir: resolve(`node_modules/pdfjs-dist/${dir}`),
      baseURL: `/pdfjs/${dir}`,
      maxAge: 604800,
    })),

    // Проксирование медиа работает и в dev, и в production.
    // devProxy с ключом '/site' не используем: он матчит по префиксу и перехватывает /sitemap.xml
    routeRules: {
      // Медиа из CMS: имена файлов уникальны (uuid/timestamp), содержимое не меняется —
      // хранилище не отдаёт Cache-Control, поэтому выставляем сами
      '/site/**': {
        proxy: `${STORAGE_HOST}/site/**`,
        headers: { 'cache-control': MEDIA_CACHE },
      },
      // Картинки игр и комиксов (`/dev/images/...`) — в production vite.server.proxy не работает
      '/dev/**': {
        proxy: `${STORAGE_HOST}/dev/**`,
        headers: { 'cache-control': MEDIA_CACHE },
      },
      '/media/**': {
        proxy: `${STORAGE_HOST}/site/**`,
        headers: { 'cache-control': MEDIA_CACHE },
      },
      // Файлы из public/ без хеша в имени — кешируем, но не навсегда
      '/fonts/**': { headers: { 'cache-control': STATIC_CACHE } },
      ...publicFileCacheRules,
      // Старый раздел /entry переименован в /post — постоянный редирект (передаёт вес ссылок)
      '/entry': { redirect: { to: '/post', statusCode: 301 } },
      '/entry/**': { redirect: { to: '/post/**', statusCode: 301 } },
    },
  },

  vite: {
    plugins: [tailwindcss()],
    server: {
      proxy: {
        '/site/': {
          target: STORAGE_HOST,
          changeOrigin: true,
        },
        '/dev': {
          target: `${STORAGE_HOST}/`,
          changeOrigin: true,
        },
        '/media': {
          target: `${STORAGE_HOST}/site`,
          changeOrigin: true,
        },
      },
    },
  },

  dayjs: {
    locales: ['ru'],
    defaultLocale: 'ru',
  },
  sitemap: {
    // Динамические URL (посты, книги, игры, комиксы, страницы) — server/api/__sitemap__/urls.ts
    sources: ['/api/__sitemap__/urls'],
    // /document — пустая заглушка без контента
    exclude: ['/test', '/document'],
  },
});
