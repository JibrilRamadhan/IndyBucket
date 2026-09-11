import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import 'aos/dist/aos.css'
import App from './App.tsx'

function Root() {
  useEffect(() => {
    // Defer AOS init sampai browser idle — tidak blokir main thread saat render awal
    const init = () => {
      import('aos').then(({ default: AOS }) => {
        AOS.init({
          duration: 700,
          easing: 'ease-out',
          once: true,    // animasi cukup sekali — hemat main thread dari scroll listener
          offset: 80,
        });
      });
    };

    if ('requestIdleCallback' in window) {
      requestIdleCallback(init, { timeout: 1000 });
    } else {
      setTimeout(init, 200);
    }
  }, []);

  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
