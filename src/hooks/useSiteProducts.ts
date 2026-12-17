/**
 * useSiteProducts – shared hook untuk mengambil produk dari API.
 * Mendukung filter ?section=discover|fresh|bestseller untuk
 * komponen home page.
 */
import { useEffect, useState } from 'react';

export interface ProductImage {
  id: number;
  url: string;
  is_primary: boolean;
}

export interface SiteProduct {
  id: number;
  name: string;
  description: string | null;
  features: string[];
  price: string;
  stock_status: 'available' | 'out_of_stock';
  label: 'none' | 'best_seller' | 'new';
  home_section: 'discover' | 'fresh' | 'bestseller' | null;
  images: ProductImage[];
  created_at?: string;
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api';

/** Semua produk (untuk Collections page) */
export function useSiteProducts() {
  const [products, setProducts] = useState<SiteProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/products`)
      .then(r => {
        if (!r.ok) throw new Error('Catalog unavailable');
        return r.json();
      })
      .then(d => {
        const list = (d.products ?? []).map((p: SiteProduct) => ({
          ...p,
          images: Array.isArray(p.images) ? p.images : [],
        }));
        setProducts(list);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  return { products, loading, failed };
}

// ─── Shared in-memory + localStorage SWR cache ────────────────────────────────
const CACHE_KEY = 'home_products_v1';
const CACHE_TTL = 5 * 60 * 1000; // 5 menit

let homeCache: SiteProduct[] | null = null;
let homeCachePromise: Promise<SiteProduct[]> | null = null;

function readLocalCache(): SiteProduct[] | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL) return null; // expired
    return data as SiteProduct[];
  } catch {
    return null;
  }
}

function writeLocalCache(data: SiteProduct[]): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
  } catch {
    // localStorage mungkin penuh, abaikan
  }
}

/**
 * Paksa invalidasi semua cache produk (in-memory + localStorage).
 * Panggil ini setelah admin tambah / edit / hapus produk,
 * supaya halaman koleksi & home langsung fresh tanpa nunggu TTL.
 */
export function invalidateProductsCache(): void {
  homeCache = null;
  homeCachePromise = null;
  try { localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
}

function fetchHomeProducts(): Promise<SiteProduct[]> {
  if (homeCache) return Promise.resolve(homeCache);
  if (homeCachePromise) return homeCachePromise;
  // Selalu pakai cache:'no-store' agar browser tidak cache ulang setelah invalidasi
  homeCachePromise = fetch(`${API_BASE}/products`, { cache: 'no-store' })
    .then(r => r.json())
    .then(d => {
      // Normalisasi: pastikan setiap produk punya images sebagai array
      homeCache = (d.products ?? []).map((p: SiteProduct) => ({
        ...p,
        images: Array.isArray(p.images) ? p.images : [],
      }));
      writeLocalCache(homeCache!);
      return homeCache!;
    })
    .catch(() => {
      homeCachePromise = null; // reset agar bisa retry
      return [] as SiteProduct[];
    });
  return homeCachePromise;
}

/** Produk untuk section tertentu di home page — SWR: stale dari localStorage, revalidate di background */
export function useSectionProducts(section: 'discover' | 'fresh' | 'bestseller') {
  // Init dari localStorage supaya render pertama bisa langsung pakai data
  const cached = readLocalCache();
  const initial = cached ? cached.filter(p => p.home_section === section) : [];

  const [products, setProducts] = useState<SiteProduct[]>(initial);
  const [loading, setLoading] = useState(initial.length === 0);

  useEffect(() => {
    let cancelled = false;

    // Kalau sudah ada data dari localStorage, langsung set loading=false
    if (initial.length > 0) setLoading(false);

    // Tetap fetch di background untuk revalidate
    fetchHomeProducts().then(all => {
      if (cancelled) return;
      const filtered = all.filter(p => p.home_section === section);
      setProducts(filtered);
      setLoading(false);
    });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);

  return { products, loading };
}


/** Get the image URL (removed transformation query params that break standard Supabase free tier endpoints) */
export function transformImageUrl(url: string | null | undefined, _width = 500): string | null {
  if (!url) return null;
  // Supabase free tier / standard public URLs don't support ?width=500 unless using /render/image/ endpoint
  // We return the raw URL to ensure the image loads correctly.
  return url;
}

export function primaryImage(product: SiteProduct, _width = 500): string | null {
  const p = product.images.find(i => i.is_primary) ?? product.images[0];
  return transformImageUrl(p?.url, _width);
}

export function formatRupiah(price: string | number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(price));
}
