# Kas Pemuda JL Gede

Pencatatan pemasukan dan pengeluaran kas, menggantikan sistem lama berbasis
Google Apps Script dan Google Sheets.

Seluruh angka di aplikasi ini berasal dari isi database. Tidak ada nilai
contoh, saldo tetap, maupun data karangan di mana pun — termasuk pada grafik.
Bila sebuah bagian tampil kosong, memang belum ada datanya.

## Teknologi

| Bagian | Pilihan | Alasan |
| --- | --- | --- |
| Framework | Next.js 16 (App Router) + React 19 | Server Component membuat wewenang diperiksa di server, bukan di browser. Target deploy Vercel. |
| Bahasa | TypeScript (strict, `noUncheckedIndexedAccess`) | |
| Database | Supabase (PostgreSQL 17) | Row Level Security dan RPC memindahkan aturan keamanan ke database. |
| Gaya | CSS asli + CSS Modules | Meneruskan design token Apeiron Portal apa adanya. |
| Ikon | lucide-react | Sama dengan aplikasi rujukan. |
| Grafik | HTML + CSS buatan sendiri | Tinggi batang mengikuti wadah sementara ukuran huruf tetap, sehingga terbaca di layar kecil. |

## Menjalankan secara lokal

```bash
npm install
cp .env.example .env.local   # lalu isi nilainya
npm run dev
```

## Environment variable

| Nama | Dipakai di | Boleh terekspos ke browser |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | server | ya, aman bila terekspos |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | server | ya, aman bila terekspos — aksesnya tunduk RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | server saja | **tidak** |
| `SUPABASE_DB_URL` | script migrasi lokal | **tidak** — tidak perlu di Vercel |
| `EXCEL_PATH` | script import lokal | tidak perlu di Vercel |

`.env.local` tidak pernah ikut commit. Untuk produksi, tiga variabel pertama
didaftarkan sebagai Environment Variables di Vercel.

`SUPABASE_SERVICE_ROLE_KEY` membypass Row Level Security. Ia hanya diimpor
lewat `src/lib/supabase/admin.ts`, yang ditandai `server-only` — mengimpornya
dari komponen klien membuat build gagal, bukan diam-diam mengirimnya ke
browser.

Awalan `NEXT_PUBLIC_` dipertahankan agar nama variabelnya tidak perlu diganti
di Vercel, tetapi saat ini **tidak ada satu pun kredensial Supabase yang sampai
ke browser**. Seluruh akses database terjadi di Server Component dan Server
Action; tidak ada komponen klien yang memanggil Supabase. Diperiksa dengan
memindai HTML dan sepuluh chunk JavaScript halaman login di produksi: nol
kemunculan untuk service role, password database, maupun publishable key.

## Perintah

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Uji parsing uang, tanggal, dan format |
| `npm run db:migrate` | Menjalankan `supabase/migrations/*.sql` |
| `npm run db:seed-users` | Membuat akun login dari sheet `Users` |
| `npm run db:check-excel` | Meringkas workbook lama tanpa menyentuh database |
| `npm run db:import` | Memindahkan isi workbook ke Supabase (idempotent) |
| `npm run db:reconcile` | Membandingkan workbook dengan Supabase |

Urutan penyiapan dari nol:

```bash
npm run db:migrate && npm run db:seed-users && npm run db:import && npm run db:reconcile
```

## Bentuk data

Diturunkan dari workbook `Keuangan PemudaJL Gede.xlsx` — sheet `Users`,
`Anggota`, `Pemasukan`, dan `Pengeluaran`. Tidak ada tabel atau kolom yang
dibuat atas dasar dugaan.

- `profiles` — pemetaan akun ke peran. Password ditangani Supabase Auth, tidak
  pernah disalin ke tabel aplikasi.
- `positions` — nilai kolom Jabatan, dinormalisasi agar Ketua bisa tampil di
  atas tanpa bergantung urutan abjad.
- `members` — sheet Anggota.
- `categories` — kolom Kategori, dipisah menurut jenis transaksi.
- `transactions` — sheet Pemasukan dan Pengeluaran disatukan. Keduanya punya
  kolom yang sama kecuali `Nama_Anggota`, yang hanya ada pada Pemasukan;
  karena itu `member_id` wajib untuk pemasukan dan kosong untuk pengeluaran.
- `audit_logs` — jejak setiap perubahan, lengkap dengan isi sebelum dan
  sesudah. Tidak pernah menyimpan password atau token.

Yang sengaja **tidak** dibuat: tabel saldo awal (workbook tidak punya saldo
pembuka, jadi `saldo = pemasukan − pengeluaran`) dan kolom status transaksi
(sistem lama tidak mengenal transaksi yang menunggu verifikasi).

Nominal disimpan sebagai `numeric(14,2)`, bukan floating point, dan seluruh
penjumlahan dikerjakan Postgres. JavaScript hanya memformat hasil akhirnya.

## Model keamanan

Tiga lapis, dan yang paling dalam tidak bergantung pada kode aplikasi:

1. **Proxy** (`src/proxy.ts`) mengarahkan tamu ke `/login`. Ini kenyamanan.
2. **Server Component** memanggil `requireProfile()` / `requireAdmin()` pada
   setiap render. Menyembunyikan menu tidak pernah dianggap cukup.
3. **PostgreSQL** — tabel hanya punya policy `SELECT`. Tidak ada satu pun
   policy tulis, sehingga kunci publishable di browser tidak bisa menulis apa
   pun secara langsung. Perubahan data hanya mungkin lewat RPC `SECURITY
   DEFINER` yang memeriksa peran pemanggil lalu mencatat audit dalam transaksi
   database yang sama.

Artinya, meskipun seluruh kode frontend disalahgunakan, seorang anggota biasa
tetap tidak bisa mengubah catatan keuangan.

## Deploy ke Vercel

1. Import repository ini di Vercel.
2. Isi Environment Variables (lihat tabel di bawah), pastikan environment
   **Production** tercentang.
3. Deploy. Migrasi dan import dijalankan dari mesin lokal, bukan saat build.

### Environment Variables di Vercel

Hanya tiga, dan tipenya sengaja dibedakan:

| Key | Type | Alasan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Config | Ikut tertanam di bundel browser, jadi memang tidak rahasia. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Config | Sama — dan seluruh aksesnya dibatasi Row Level Security. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | Membypass RLS. Hanya ini yang benar-benar rahasia. |

Menandai yang `NEXT_PUBLIC_` sebagai Secret tidak menambah keamanan apa pun —
nilainya tetap terkirim ke browser — tetapi membuatnya tidak bisa dibaca lagi
di dashboard saat suatu hari perlu dicocokkan.

`SUPABASE_DB_URL` dan `EXCEL_PATH` **jangan** dimasukkan. Keduanya hanya
dipakai script di mesin lokal, dan `SUPABASE_DB_URL` memuat password database.

Setelah menyimpan, **Redeploy**. Variabel berawalan `NEXT_PUBLIC_` ditanam ke
dalam hasil build, sehingga menambahkannya tanpa build ulang tidak mengubah
apa pun.

### Memastikan konfigurasinya benar

Buka `https://<domain>/api/health`. Endpoint itu melaporkan ada/tidaknya tiap
variabel dan hasil panggilan nyata ke Supabase — tanpa pernah menampilkan
nilainya:

```json
{"ok":true,"env":{"NEXT_PUBLIC_SUPABASE_URL":{"ok":true,"detail":"terisi dan bentuknya benar"}},
 "supabase":{"ok":true,"detail":"HTTP 200"}}
```

Kalau konfigurasinya belum benar, seluruh halaman membalas 503 berisi nama
variabel yang bermasalah — bukan "Internal Server Error" tanpa keterangan.

`vercel.json` mengunci Framework Preset ke `nextjs`. Tanpa itu, project yang
presetnya terlanjur ter-set "Other" akan mencari folder `public/` dan gagal
dengan *No Output Directory named "public" found*.

Kalau error itu tetap muncul, berarti ada override di dashboard yang menang
atas berkas ini: Project Settings > Build & Development Settings > matikan
override pada **Output Directory**, lalu Redeploy.

Jangan membuat folder `public/` kosong untuk menghilangkan error itu. Errornya
memang hilang, tetapi yang ter-deploy jadi situs statis kosong — seluruh
halaman dan server action-nya tidak ikut.

## Login

Username dan password mengikuti sheet `Users` sistem lama. Supabase Auth
memerlukan email, sehingga username dipetakan ke alamat internal secara
deterministik di `src/lib/auth-email.ts`; yang diketik pengguna tetap
username.

Password bawaan dari sistem lama sangat lemah dan sebaiknya segera diganti
lewat Supabase Dashboard → Authentication → Users.
