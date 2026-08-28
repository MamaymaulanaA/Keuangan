import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { publicSupabaseConfig } from '@/lib/supabase/config'

/**
 * Menyegarkan token sesi pada setiap permintaan, dan menutup seluruh halaman
 * aplikasi dari pengunjung yang belum masuk.
 *
 * Berkas ini adalah konvensi "proxy" Next.js 16, pengganti middleware.
 *
 * Perannya kenyamanan — mengarahkan ke /login lebih awal — bukan pengaman
 * utama. Pengamannya ada di dua tempat lain: setiap halaman memanggil
 * requireProfile(), dan setiap tabel dilindungi Row Level Security.
 */
const PUBLIC_PATHS = ['/login', '/auth']

export async function proxy(request: NextRequest) {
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

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    // Setelah masuk, pengguna dikembalikan ke halaman yang tadi dituju.
    url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  if (user && pathname === '/login') {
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
