-- ===========================================================================
-- Menutup kolom pribadi anggota dari pengunjung publik.
--
-- Migration sebelumnya memberi hak baca per kolom pada members, dengan anggapan
-- itu membatasi. Ternyata tidak: Supabase sudah memberi SELECT tingkat tabel
-- kepada peran anon sejak project dibuat, sehingga grant per kolom hanya
-- MENAMBAH hak yang sudah ada. Nomor telepon anggota tetap terbaca oleh siapa
-- pun yang memanggil API-nya langsung.
--
-- Hak tingkat tabel karena itu dicabut lebih dulu, baru kolom yang memang
-- ditampilkan halaman publik diberikan satu per satu.
--
-- Sebelum migration 0005 kebocoran ini belum terjadi: tanpa policy SELECT
-- untuk anon, Row Level Security menolak seluruh barisnya. Yang membuka
-- kolomnya adalah policy baru itu, bukan grant bawaan.
-- ===========================================================================

revoke select on public.members from anon;

grant select (id, code, full_name, status, position_id) on public.members to anon;

-- Peran authenticated tidak disentuh: pengurus yang sudah masuk memang perlu
-- melihat nomor telepon dan tanggal bergabung di halaman Anggota.
