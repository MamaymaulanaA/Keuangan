'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  ChevronDown,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  ScrollText,
  Tags,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { signOut } from '@/app/login/actions'
import { MemberAvatar } from '@/components/ui/member-avatar'
import type { Profile } from '@/lib/types'
import styles from './shell.module.css'

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
  { href: '/transaksi', label: 'Transaksi', icon: ReceiptText, adminOnly: false },
  { href: '/anggota', label: 'Anggota', icon: Users, adminOnly: false },
  { href: '/kategori', label: 'Kategori', icon: Tags, adminOnly: false },
  { href: '/laporan', label: 'Laporan', icon: FileBarChart, adminOnly: false },
  { href: '/audit', label: 'Jejak Audit', icon: ScrollText, adminOnly: true },
] as const

export function AppShell({
  profile,
  children,
}: {
  profile: Profile
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const [navOpen, setNavOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.body.style.overflow = navOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [navOpen])

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        setNavOpen(false)
      }
    }
    document.addEventListener('mousedown', onOutside)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('keydown', onEsc)
    }
  }, [])

  const menu = NAV.filter((item) => !item.adminOnly || profile.role === 'admin')
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  return (
    <div className={styles.shell}>
      {navOpen ? (
        <div className={styles.overlay} onClick={() => setNavOpen(false)} aria-hidden />
      ) : null}

      <aside className={`${styles.sidebar} ${navOpen ? styles.sidebarOpen : ''} no-print`}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>
            <Wallet size={17} strokeWidth={2} />
          </span>
          <span className={styles.brandText}>
            <strong>Kas Pemuda</strong>
            <small>JL Gede</small>
          </span>
          <button
            className={styles.close}
            type="button"
            aria-label="Tutup menu"
            onClick={() => setNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav className={`${styles.nav} scroll-area`} aria-label="Navigasi utama">
          <p className={styles.navLabel}>Menu</p>
          <ul className={styles.navGroup}>
            {menu.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`${styles.navItem} ${isActive(item.href) ? styles.navItemActive : ''}`}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  // Drawer ditutup di sini, bukan lewat efek yang mengamati
                  // pathname: menutupnya adalah akibat langsung dari klik.
                  onClick={() => setNavOpen(false)}
                >
                  <item.icon size={17} strokeWidth={1.9} />
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.sidebarFoot}>
          <form action={signOut}>
            <button className={`${styles.navItem} ${styles.navItemDanger}`} type="submit">
              <LogOut size={17} strokeWidth={1.9} />
              <span>Keluar</span>
            </button>
          </form>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={`${styles.topbar} no-print`}>
          <button
            className={styles.burger}
            type="button"
            aria-label="Buka menu"
            onClick={() => setNavOpen((v) => !v)}
          >
            <Menu size={20} />
          </button>

          <div className={styles.topbarActions}>
            <div className={styles.userMenu} ref={menuRef}>
              <button
                className={styles.userTrigger}
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="true"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <MemberAvatar seed={profile.username} name={profile.full_name} size={28} />
                <span className={styles.userMeta}>
                  <span className={styles.userName}>{profile.full_name}</span>
                  <span className={styles.userRole}>
                    {profile.role === 'admin' ? 'Administrator' : 'Anggota'}
                  </span>
                </span>
                <ChevronDown
                  className={`${styles.caret} ${menuOpen ? styles.caretOpen : ''}`}
                  size={16}
                />
              </button>

              {menuOpen ? (
                <div className={styles.userPanel}>
                  <div className={styles.userPanelHead}>
                    <MemberAvatar seed={profile.username} name={profile.full_name} size={32} />
                    <span className={styles.userPanelId}>
                      <strong>{profile.full_name}</strong>
                      <small>@{profile.username}</small>
                    </span>
                  </div>

                  <hr className="divider" />

                  <form action={signOut}>
                    <button
                      className={`${styles.userAction} ${styles.userActionDanger}`}
                      type="submit"
                    >
                      <LogOut size={17} />
                      Keluar
                    </button>
                  </form>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <div className={styles.scroll}>
          <main className={styles.content}>{children}</main>
          <footer className={`${styles.footer} no-print`}>
            © {new Date().getFullYear()} Pemuda JL Gede · Waktu ditampilkan dalam WIB
          </footer>
        </div>
      </div>
    </div>
  )
}
