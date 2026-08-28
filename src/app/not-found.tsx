import Link from 'next/link'

export default function NotFound() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: 'var(--sp-6)',
        textAlign: 'center',
      }}
    >
      <div style={{ maxWidth: '38ch', display: 'grid', gap: 'var(--sp-4)', justifyItems: 'center' }}>
        <h1>Halaman tidak ditemukan</h1>
        <p className="text-caption">
          Alamatnya salah, atau halaman itu memang tidak terbuka untuk akun ini.
        </p>
        <Link className="btn btn-primary" href="/dashboard">
          Kembali ke dashboard
        </Link>
      </div>
    </div>
  )
}
