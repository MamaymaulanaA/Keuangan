'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { MemberAvatar } from '@/components/ui/member-avatar'
import type { Member } from '@/lib/types'
import styles from './transaksi.module.css'

/**
 * Pemilih anggota dengan pencarian.
 *
 * Menggantikan <select> berisi 29 nama. Dropdown bawaan browser tidak bisa
 * dicari — untuk menemukan satu nama harus menggulir seluruh daftar, dan itu
 * memburuk terus seiring anggota bertambah.
 *
 * Nilai yang benar-benar dikirim ke server tetap id-nya, lewat input
 * tersembunyi. Kolom yang diketik hanya alat bantu mencari; ia tidak pernah
 * menjadi nilai yang disimpan, sehingga salah ketik tidak bisa membuat
 * transaksi tersambung ke anggota yang keliru.
 */
export function MemberPicker({
  members,
  name,
  defaultValue,
}: {
  members: Member[]
  name: string
  defaultValue?: string | null
}) {
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const [selectedId, setSelectedId] = useState<string>(defaultValue ?? '')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [highlight, setHighlight] = useState(0)

  const selected = useMemo(
    () => members.find((m) => m.id === selectedId) ?? null,
    [members, selectedId],
  )

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return members
    return members.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (m.phone ?? '').includes(q),
    )
  }, [members, query])

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [])

  function choose(member: Member) {
    setSelectedId(member.id)
    setQuery('')
    setOpen(false)
    inputRef.current?.blur()
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      setHighlight((h) => {
        const next = e.key === 'ArrowDown' ? h + 1 : h - 1
        if (matches.length === 0) return 0
        return (next + matches.length) % matches.length
      })
      return
    }
    if (e.key === 'Enter') {
      // Menahan Enter di sini penting: tanpanya, menekan Enter untuk memilih
      // nama justru mengirimkan seluruh form.
      const pick = matches[highlight]
      if (open && pick) {
        e.preventDefault()
        choose(pick)
      }
    }
  }

  return (
    <div className={styles.picker} ref={rootRef}>
      <input type="hidden" name={name} value={selectedId} />

      {selected && !open ? (
        <button
          type="button"
          className={styles.pickerValue}
          onClick={() => {
            setOpen(true)
            setQuery('')
            setHighlight(0)
            requestAnimationFrame(() => inputRef.current?.focus())
          }}
          aria-haspopup="listbox"
          aria-expanded={false}
        >
          <MemberAvatar seed={selected.code} name={selected.full_name} size={26} />
          <span className={styles.pickerName}>{selected.full_name}</span>
          <span className="text-caption">{selected.code}</span>
          <ChevronDown className={styles.pickerCaret} size={16} />
        </button>
      ) : (
        <div className="input-group">
          <Search className="input-icon" size={16} />
          <input
            ref={inputRef}
            className="input"
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            placeholder="Ketik nama anggota…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setHighlight(0)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
          />
        </div>
      )}

      {open ? (
        <ul className={`${styles.pickerList} scroll-area`} id={listId} role="listbox">
          {matches.length === 0 ? (
            <li className={styles.pickerEmpty}>Tidak ada anggota yang cocok</li>
          ) : (
            matches.map((m, i) => (
              <li key={m.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={m.id === selectedId}
                  className={`${styles.pickerOption} ${i === highlight ? styles.pickerActive : ''}`}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => choose(m)}
                >
                  <MemberAvatar seed={m.code} name={m.full_name} size={26} />
                  <span className={styles.pickerName}>{m.full_name}</span>
                  <span className="text-caption">{m.code}</span>
                  {m.id === selectedId ? <Check size={15} className={styles.pickerCheck} /> : null}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}
