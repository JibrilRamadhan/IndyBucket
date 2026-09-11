import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import HeroSlider from '../components/HeroSlider';
import type { SiteProduct } from '../hooks/useSiteProducts';
import ProductModal from '../components/ProductModal';

// Lazy load semua section bawah — hanya HeroSlider yang immediate load
const Discover    = lazy(() => import('../components/Discover'));
const FreshBlooms = lazy(() => import('../components/FreshBlooms'));
const BestSellers = lazy(() => import('../components/BestSellers'));
const CTA         = lazy(() => import('../components/CTA'));

// Skeleton placeholder untuk section bawah saat lazy load
function SectionSkeleton({ minHeight = '60vh' }: { minHeight?: string }) {
  return <div className="w-full bg-surface-container-low animate-pulse" style={{ minHeight }} />;
}

// Wrapper yang render children hanya saat mendekati viewport
function LazySection({ children, minHeight = '60vh' }: { children: React.ReactNode; minHeight?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      // 400px rootMargin — mulai load 400px sebelum masuk viewport (cukup waktu prefetch)
      // tapi tidak mempengaruhi LCP (LCP diukur saat FMP, bukan saat section jarak jauh load)
      { rootMargin: '400px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref}>
      {visible
        ? <Suspense fallback={<SectionSkeleton minHeight={minHeight} />}>{children}</Suspense>
        : <SectionSkeleton minHeight={minHeight} />
      }
    </div>
  );
}

export default function Home() {
  const [selectedProduct, setSelectedProduct] = useState<SiteProduct | null>(null);

  return (
    <>
      {/* Hero — always eager, tidak lazy */}
      <HeroSlider />

      {/* Section bawah — lazy load saat mendekati viewport */}
      <LazySection>
        <Discover onSelectProduct={setSelectedProduct} />
      </LazySection>
      <LazySection>
        <FreshBlooms onSelectProduct={setSelectedProduct} />
      </LazySection>
      <LazySection>
        <BestSellers onSelectProduct={setSelectedProduct} />
      </LazySection>
      <LazySection>
        <CTA />
      </LazySection>

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </>
  );
}
