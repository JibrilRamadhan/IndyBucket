import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

import { pages, pageHead, productPath, siteOrigin, type CatalogItem } from './src/lib/seo'

async function catalog(api: string): Promise<CatalogItem[]> {
  const response = await fetch(api + '/products', { signal: AbortSignal.timeout(90000) })
  if (!response.ok) throw new Error('Catalog HTTP ' + response.status)
  const { products } = await response.json() as { products: CatalogItem[] }
  if (!Array.isArray(products) || products.some(p => !Number.isSafeInteger(p.id) || !p.name)) {
    throw new Error('Invalid catalog response')
  }
  return products.map(p => ({ ...p, images: Array.isArray(p.images) ? p.images : [] }))
}

function publicPages(api: string): Plugin {
  const marker = '<meta name="page-seo" />'
  function sitemap(products: CatalogItem[]) {
    const paths = [...pages.keys(), ...products.map(productPath)]
    const urls = paths.map(path => '  <url><loc>' + siteOrigin + path + '</loc></url>')
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
    ].join('\n')
  }

  return {
    name: 'indy-public-pages',
    configureServer(server) {
      server.middlewares.use('/sitemap.xml', async (_, response) => {
        try {
          const products = await catalog(api)
          response.setHeader('Content-Type', 'application/xml; charset=utf-8')
          response.end(sitemap(products))
        } catch {
          response.statusCode = 503
          response.end('Catalog unavailable')
        }
      })
    },
    transformIndexHtml(html, ctx) {
      if (!ctx.server) return html
      const path = (ctx.originalUrl ?? ctx.path).split('?')[0]
      return html.replace(marker, pageHead(path))
    },
    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset' || typeof index.source !== 'string' || !index.source.includes(marker)) {
          throw new Error('Missing SEO placeholder in index.html')
        }
        const template = index.source
        index.source = template.replace(marker, pageHead('/'))
        for (const path of [...pages.keys(), '/fallback']) {
          if (path === '/') continue
          this.emitFile({
            type: 'asset',
            fileName: path.slice(1) + '.html',
            source: template.replace(marker, pageHead(path)),
          })
        }
        const products = await catalog(api).catch(error => {
          // Never publish an incomplete sitemap if Render is unavailable.
          if (process.env.VERCEL || !['localhost', '127.0.0.1'].includes(new URL(api).hostname)) throw error
          this.warn('Local API offline. Skipping product HTML for this local build.')
          return []
        })
        for (const product of products) {
          const path = productPath(product)
          this.emitFile({
            type: 'asset',
            fileName: path.slice(1) + '.html',
            source: template.replace(marker, () => pageHead(path, product)),
          })
        }
        // A newly added product can be opened before the next static build.
        this.emitFile({ type: 'asset', fileName: 'product-shell.html', source: template.replace(marker, '') })
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(products) })
      },
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), publicPages(loadEnv(mode, process.cwd()).VITE_API_URL ?? 'http://localhost:8000/api')],
  optimizeDeps: {
    include: ['tslib']
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('motion/react') || id.includes('motion/dist')) return 'motion';
          if (id.includes('@splidejs'))     return 'splide';
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('react-router-dom')) return 'router';
          if (id.includes('@supabase'))    return 'supabase';
        }
      }
    }
  }
}))

