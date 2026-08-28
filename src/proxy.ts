import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  describeEnvProblems,
  publicSupabaseConfig,
  supabaseEnvProblems,
} from '@/lib/supabase/config'
import { hasSessionCookie, resolveUserId } from '@/lib/supabase/claims'

/**
 * Menyegarkan token sesi pada setiap permintaan, dan mengarahkan pengunjung
 * yang belum masuk ke /login.
 *
 * Berkas ini adalah konvensi "proxy" Next.js 16, pengganti middleware.
 *
 * Perannya kenyamanan, bukan pengaman utama. Pengamannya ada di dua tempat
 * lain: setiap halaman memanggil requireProfile(), dan setiap tabel dilindungi
 * Row Level Security.
 *
 * Karena itu berkas ini sengaja TIDAK PERNAH melempar. Kode di sini berjalan
 * sebelum halaman apa pun dirender, sehingga satu error di sini membuat
 * seluruh situs membalas 500 tanpa keterangan — termasuk halaman login, dan
 * termasuk halaman yang seharusnya menjelaskan apa yang salah.
 */
/**
 * Jalur yang tidak mengarahkan tamu ke /login.
 *
 * Dashboard, Transaksi, dan Laporan sengaja terbuka: isinya catatan kas yang
 * memang dimaksudkan untuk dibaca warga. Anggota, Kategori, dan Jejak Audit
 * TIDAK ada di sini, sehingga tetap meminta login seperti sebelumnya.
 */
const PUBLIC_PATHS = [
  // Halaman depan hanya meneruskan ke /dashboard. Tanpa dicantumkan di sini,
  // tamu justru dilempar ke /login sebelum sempat diteruskan.
  // Pencocokannya persis: '/'.startsWith('//') tidak pernah benar, jadi ini
  // membuka halaman depan saja, bukan seluruh situs.
  '/',
  '/login',
  '/auth',
  '/api/health',
  '/api/avatar',
  '/dashboard',
  '/transaksi',
  '/laporan',
]

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Salah konfigurasi dijawab dengan keterangan yang bisa dibaca, bukan 500
  // kosong. Yang disebut hanya nama variabel dan bentuk yang diharapkan —
  // tidak ada satu pun nilainya yang ikut ditampilkan.
  const problems = supabaseEnvProblems()
  if (problems.length > 0) {
    // /api/health tetap diteruskan supaya diagnosisnya bisa dibaca sebagai
    // JSON, bukan hanya sebagai teks di halaman.
    if (pathname === '/api/health') return NextResponse.next({ request })

    return new NextResponse(describeEnvProblems(problems), {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    })
  }

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  const cookies = request.cookies.getAll()

  // Tamu di halaman terbuka tidak perlu disentuhkan ke Supabase sama sekali.
  // Ini jalur tercepat: nol panggilan jaringan sebelum halaman dirender.
  if (isPublic && !hasSessionCookie(cookies)) {
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })

  const { url: supabaseUrl, key: supabaseKey } = publicSupabaseConfig()

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value)
        }
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options)
        }
      },
    },
  })

  let userId: string | null = null
  try {
    userId = await resolveUserId(supabase, cookies)
  } catch {
    // Gangguan jaringan ke Supabase tidak boleh menjatuhkan seluruh situs.
    // Request diteruskan apa adanya; halamannya sendiri yang memanggil
    // requireProfile() dan menampilkan kegagalannya dengan layak.
    return response
  }

  if (!userId && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    // Setelah masuk, pengguna dikembalikan ke halaman yang tadi dituju.
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  if (userId && pathname === '/login') {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    url.search = ''
    return NextResponse.redirect(url)
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'],
}
