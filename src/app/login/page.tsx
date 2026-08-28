import type { Metadata } from 'next'
import { BookLock, ReceiptText, Wallet } from 'lucide-react'
import { LoginForm } from './login-form'
import styles from './login.module.css'

export const metadata: Metadata = { title: 'Masuk' }

const HIGHLIGHTS = [
  { icon: Wallet, text: 'Saldo kas dihitung dari transaksi nyata' },
  { icon: ReceiptText, text: 'Pemasukan dan pengeluaran dalam satu catatan' },
  { icon: BookLock, text: 'Setiap perubahan tercatat di jejak audit' },
]

function BrandMark() {
  return (
    <span className={styles.brandMark}>
      <Wallet size={22} strokeWidth={2.2} color="#fff" />
    </span>
  )
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams

  return (
    <div className={styles.auth}>
      <aside className={styles.aside}>
        <div className={styles.intro}>
          <div className={styles.brand}>
            <BrandMark />
            <span className={styles.brandText}>
              <strong>Kas Pemuda</strong>
              <small>JL Gede</small>
            </span>
          </div>

          <div className={styles.pitch}>
            <h2>Catatan kas yang angkanya bisa dipertanggungjawabkan.</h2>
            <ul className={styles.points}>
              {HIGHLIGHTS.map((h) => (
                <li key={h.text}>
                  <span className={styles.pointIcon}>
                    <h.icon size={16} />
                  </span>
                  {h.text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className={styles.asideFoot}>© {new Date().getFullYear()} Pemuda JL Gede</p>
      </aside>

      <main className={styles.main}>
        <div className={styles.card}>
          <div className={styles.mobileBrand}>
            <BrandMark />
            <span className={styles.brandText}>
              <strong>Kas Pemuda</strong>
              <small>JL Gede</small>
            </span>
          </div>

          <div className={styles.head}>
            <h1>Masuk</h1>
            <p className="text-caption">
              Gunakan username dan password yang sama dengan sistem sebelumnya.
            </p>
          </div>

          <LoginForm next={next} />

          <p className={styles.foot}>Hubungi bendahara bila lupa password.</p>
        </div>
      </main>
    </div>
  )
}
