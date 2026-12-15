import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { formatRupiah, useSiteProducts } from '../hooks/useSiteProducts';

const whatsapp = 'https://wa.me/6281554107944';
const bouquetTypes = ['Buket bunga', 'Buket barang', 'Buket sayuran', 'Buket jajan', 'Buket Custom'];
const preparationDays = 2;
const minimumBudget = 1;
const budgetNumberFormatter = new Intl.NumberFormat('id-ID');
const receptionMethods = ['Ambil sendiri', 'Kurir pihak ketiga', 'Pengantaran Indy Buket'];
const fieldClass = 'w-full min-w-0 rounded-xl border-outline-variant bg-surface text-on-surface focus:border-primary focus:ring-primary';
const primaryButton = 'inline-flex items-center justify-center rounded-full bg-primary-container px-6 py-3 text-sm font-semibold text-surface-white hover:bg-primary-container/90';
const secondaryButton = 'inline-flex items-center justify-center rounded-full border border-primary-container px-6 py-3 text-sm font-semibold text-primary-container hover:bg-primary-container/5';
const dateFormatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const jakartaDateFormatter = new Intl.DateTimeFormat('en', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Asia/Jakarta',
});

function earliestOrderDate() {
  const parts = Object.fromEntries(jakartaDateFormatter.formatToParts().map(({ type, value }) => [type, value]));
  const earliest = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + preparationDays));
  return earliest.toISOString().slice(0, 10);
}

function formatBudgetInput(input: HTMLInputElement) {
  input.setCustomValidity('');

  const rawDigits = input.value.replace(/\D/g, '');
  const digits = rawDigits.replace(/^0+(?=\d)/, '');
  const formatted = digits ? budgetNumberFormatter.format(BigInt(digits)) : '';
  if (input.value === formatted) return;

  const beforeCaret = input.value.slice(0, input.selectionStart ?? input.value.length);
  let remainingDigits = beforeCaret.replace(/\D/g, '').length - (rawDigits.length - digits.length);
  let caret = 0;
  while (remainingDigits > 0 && caret < formatted.length) {
    if (formatted[caret] !== '.') remainingDigits--;
    caret++;
  }

  input.value = formatted;
  input.setSelectionRange(caret, caret);
}

export default function CustomOrder() {
  const [searchParams] = useSearchParams();
  const { products, loading: loadingReferences } = useSiteProducts();
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [summary, setSummary] = useState<[label: string, value: string][] | null>(null);
  const bouquetType = useRef<HTMLSelectElement>(null);
  const selectedReferenceId = referenceId ?? searchParams.get('referensi');
  const selectedReference = products.find((product) => String(product.id) === selectedReferenceId);

  const reviewOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const readField = (name: string) => String(fields.get(name) ?? '').trim();
    const budgetInput = form.elements.namedItem('budget') as HTMLInputElement;
    const budget = Number(readField('budget').replace(/\./g, ''));
    const dateInput = form.elements.namedItem('neededBy') as HTMLInputElement;
    const neededBy = dateInput.valueAsDate;

    if (!Number.isSafeInteger(budget)) {
      budgetInput.setCustomValidity('Anggaran melebihi jumlah yang bisa diproses.');
    } else if (budget < minimumBudget) {
      budgetInput.setCustomValidity(`Masukkan anggaran minimal ${formatRupiah(minimumBudget)}.`);
    }
    if (!budgetInput.reportValidity()) return;

    dateInput.min = earliestOrderDate();
    if (!dateInput.reportValidity() || !neededBy) return;

    const details: [string, string][] = [
      ['Jenis buket', readField('type')],
      ['Anggaran', formatRupiah(budget)],
      ['Tanggal dibutuhkan', dateFormatter.format(neededBy)],
      ['Metode penerimaan', readField('reception')],
      ['Referensi buket', selectedReference?.name ?? ''],
      ['Catatan', readField('notes')],
    ];

    setSummary(details.filter(([, value]) => value));
  };

  const editOrder = () => {
    setSummary(null);
    requestAnimationFrame(() => bouquetType.current?.focus());
  };

  const message = [
    'Halo Indy Buket! Saya ingin konsultasi untuk memesan buket custom.',
    '',
    ...(summary ?? []).map(([label, value]) => `${label}: ${value}`),
    '',
    'Boleh konfirmasi ketersediaan, harga, dan DP-nya?',
  ].join('\n');

  return (
    <section className="mx-auto w-full max-w-3xl px-gutter py-12 md:py-16">
      <header className="mb-8 text-center">
        <h1 className="font-display-lg text-3xl text-primary md:text-display-lg">Pesan Buket Custom</h1>
        <p className="mx-auto mt-4 max-w-xl text-on-surface-variant">
          Isi permintaan Anda, cek ringkasannya, lalu konsultasikan detail dan harga via WhatsApp.
        </p>
      </header>

      <div className="rounded-3xl border border-outline-variant/40 bg-surface-white p-5 shadow-sm sm:p-8">
        <form hidden={summary !== null} onSubmit={reviewOrder}>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="grid min-w-0 gap-2 text-sm font-semibold text-on-surface">
              Jenis buket
              <select className={fieldClass} ref={bouquetType} name="type" defaultValue="" required>
                <option value="" disabled>Pilih jenis buket</option>
                {bouquetTypes.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <div className="grid gap-2">
              <label className="text-sm font-semibold text-on-surface" htmlFor="order-budget">Anggaran (Rp)</label>
              <input
                id="order-budget"
                className={fieldClass}
                name="budget"
                type="text"
                inputMode="numeric"
                pattern="[0-9]+(?:\.[0-9]{3})*"
                aria-describedby="budget-minimum"
                onInput={(event) => formatBudgetInput(event.currentTarget)}
                required
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <label className="text-sm font-semibold text-on-surface" htmlFor="needed-by">Tanggal dibutuhkan</label>
              <input
                id="needed-by"
                className={fieldClass}
                name="neededBy"
                type="date"
                min={earliestOrderDate()}
                aria-describedby="order-lead-time"
                required
              />
              <p id="order-lead-time" className="text-sm text-on-surface-variant">
                Pilih tanggal minimal {preparationDays} hari dari hari ini.
              </p>
            </div>
            <label className="grid gap-2 text-sm font-semibold text-on-surface">
              Metode penerimaan
              <select className={fieldClass} name="reception" defaultValue="" required>
                <option value="" disabled>Pilih metode</option>
                {receptionMethods.map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-2 text-sm font-semibold text-on-surface sm:col-span-2">
              Referensi buket (opsional)
              <select
                className={fieldClass}
                name="reference"
                value={selectedReference ? String(selectedReference.id) : ''}
                onChange={(event) => setReferenceId(event.currentTarget.value)}
                disabled={products.length === 0}
              >
                <option value="">{loadingReferences ? 'Memuat koleksi…' : 'Tanpa referensi'}</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>{product.name}</option>
                ))}
              </select>
              {!loadingReferences && products.length === 0 && (
                <span className="font-normal text-on-surface-variant">Koleksi belum tersedia. Anda tetap bisa melanjutkan.</span>
              )}
            </label>
            <label className="grid gap-2 text-sm font-semibold text-on-surface sm:col-span-2">
              Catatan permintaan (opsional)
              <textarea
                className={fieldClass}
                name="notes"
                rows={4}
                maxLength={500}
                placeholder="Contoh: tema warna, isi buket, atau tulisan kartu ucapan"
              />
            </label>
          </div>
          <div className="mt-6 flex flex-col items-stretch justify-end gap-3 sm:flex-row">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={secondaryButton}>Chat Langsung</a>
            <button className={primaryButton} type="submit">Lihat Ringkasan</button>
          </div>
        </form>

        {summary && (
          <>
            <h2
              className="scroll-mt-28 font-headline-md text-2xl text-primary"
              tabIndex={-1}
              ref={(heading) => heading?.focus()}
            >
              Ringkasan Permintaan
            </h2>
            <dl className="mt-5 divide-y divide-outline-variant/40">
              {summary.map(([label, value]) => (
                <div key={label} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                  <dt className="text-sm font-semibold text-on-surface">{label}</dt>
                  <dd className="whitespace-pre-wrap break-words text-sm text-on-surface-variant">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-sm text-on-surface-variant">
              Anggaran ini jadi acuan. Harga final dikonfirmasi lewat WhatsApp setelah detail buket disepakati.
            </p>
            <p className="mt-2 text-sm text-on-surface-variant">
              Setelah WhatsApp terbuka, kirim pesan yang sudah disiapkan untuk meminta konfirmasi.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:justify-end sm:flex-row">
              <button className={secondaryButton} type="button" onClick={editOrder}>Ubah Permintaan</button>
              <a
                className={primaryButton}
                href={`${whatsapp}?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Lanjut ke WhatsApp
              </a>
            </div>
          </>
        )}
      </div>

      <p className="mt-5 rounded-2xl bg-secondary-container/50 p-4 text-sm leading-relaxed text-on-surface-variant">
        Buket mulai dibuat setelah DP diterima via transfer bank atau QRIS. Jadwal ambil sendiri, kurir pihak ketiga,
        atau pengantaran Indy Buket di sekitar Surabaya beserta biayanya dikonfirmasi lewat WhatsApp.
      </p>
    </section>
  );
}
