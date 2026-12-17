export const siteOrigin = 'https://www.indybuket.my.id'
export const pickupMap = 'https://maps.app.goo.gl/mYHf7J6SfjrgAV6u7'

export const pages = new Map([
  ['/', {
    title: 'Indy Buket | Buket Bunga, Uang & Wisuda Surabaya',
    description: 'Pesan buket custom di Banyu Urip, Sawahan, Surabaya. Pilih bunga satin, uang, atau jajanan. Ambil sesuai janji atau minta pengantaran di sekitar Surabaya.',
  }],
  ['/collections', {
    title: 'Koleksi Buket Uang, Bunga & Wisuda Surabaya | Indy Buket',
    description: 'Lihat contoh buket buatan Indy Buket, dari buket uang model merak sampai boneka wisuda. Pilih satu sebagai referensi untuk pesanan Anda.',
  }],
  ['/about', {
    title: 'Tentang Indy Buket di Sawahan, Surabaya',
    description: 'Kenali studio rumahan Indy Buket di Putat Jaya, Sawahan, Surabaya. Temukan kontak dan titik pengambilan pesanan di Banyu Urip Wetan.',
  }],
  ['/custom-order', {
    title: 'Pesan Buket Custom Surabaya Sesuai Anggaran | Indy Buket',
    description: 'Pilih jenis buket, anggaran, tanggal, dan cara menerima pesanan. Konfirmasi harga lewat WhatsApp. Buket mulai dirangkai setelah DP diterima.',
  }],
])

const image = siteOrigin + '/img/hero-satin.webp'
const florist = {
  '@context': 'https://schema.org',
  '@type': 'Florist',
  '@id': siteOrigin + '/#florist',
  name: 'Indy Buket',
  url: siteOrigin + '/',
  telephone: '+6281554107944',
  description: 'Studio buket custom di Sawahan, Surabaya. Pengambilan pesanan sesuai janji.',
  image,
  hasMap: pickupMap,
  sameAs: ['https://www.instagram.com/indy_buket'],
  areaServed: { '@type': 'City', name: 'Surabaya' },
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Jl. Banyu Urip Wetan VI-A No. 21 007, RT.007/RW.04, Putat Jaya, Kec. Sawahan',
    addressLocality: 'Surabaya',
    addressRegion: 'Jawa Timur',
    postalCode: '60255',
    addressCountry: 'ID',
  },
}

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

export interface CatalogItem {
  id: number
  name: string
  description: string | null
  images: { url: string; is_primary: boolean }[]
}

export function productPath(product: CatalogItem) {
  const slug = product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '')
  return '/collections/' + (slug || 'buket') + '-' + product.id
}

export function pageHead(pathname: string, product?: CatalogItem) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const page = product ? {
    title: product.name + ' | Indy Buket Surabaya',
    description: product.description?.trim().slice(0, 160) || 'Pesan ' + product.name + ' sesuai anggaran di Indy Buket Surabaya.',
  } : pages.get(path)
  if (!page) {
    return '<title data-seo>Indy Buket</title><meta data-seo name="robots" content="noindex" />'
  }

  const title = escapeHtml(page.title)
  const description = escapeHtml(page.description)
  const url = siteOrigin + (product ? productPath(product) : path)
  const photo = product?.images.find(i => i.is_primary) ?? product?.images[0]
  const hasPhoto = photo && /^https:\/\//i.test(photo.url)
  const preview = hasPhoto ? escapeHtml(photo.url) : image
  const alt = hasPhoto && product ? escapeHtml(product.name) : 'Buket mawar satin merah dan merah muda dari Indy Buket'
  return `<title data-seo>${title}</title>
  <meta data-seo name="description" content="${description}" />
  <link data-seo rel="canonical" href="${url}" />
  <meta data-seo property="og:type" content="website" />
  <meta data-seo property="og:locale" content="id_ID" />
  <meta data-seo property="og:site_name" content="Indy Buket" />
  <meta data-seo property="og:url" content="${url}" />
  <meta data-seo property="og:title" content="${title}" />
  <meta data-seo property="og:description" content="${description}" />
  <meta data-seo property="og:image" content="${preview}" />
  <meta data-seo property="og:image:alt" content="${alt}" />
  <meta data-seo name="twitter:card" content="summary_large_image" />
  <meta data-seo name="twitter:title" content="${title}" />
  <meta data-seo name="twitter:description" content="${description}" />
  <meta data-seo name="twitter:image" content="${preview}" />
  ${path === '/' ? `<script data-seo type="application/ld+json">${JSON.stringify(florist)}</script>` : ''}`
}
