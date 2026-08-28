-- ===========================================================================
-- Akses baca untuk pengunjung tanpa login (peran `anon`).
--
-- Halaman Dashboard, Transaksi, dan Laporan dibuka untuk umum. Yang diberikan
-- di sini HANYA hak baca, dan hanya atas hal yang memang ditampilkan ketiga
-- halaman itu.
--
-- Yang sengaja TIDAK diberikan:
--   * profiles   — daftar akun dan perannya bukan urusan publik.
--   * audit_logs — riwayat siapa mengubah apa hanya untuk admin.
--   * members.phone dan members.joined_on — nomor telepon anggota adalah data
--     pribadi, dan tidak satu pun halaman publik menampilkannya. Hak bacanya
--     diberikan per kolom, bukan per tabel, supaya nomor itu tetap tertutup
--     walaupun seseorang memanggil API-nya langsung di luar aplikasi.
--   * seluruh RPC tulis — anon tidak pernah diberi EXECUTE atasnya, dan
--     assert_admin() di dalamnya tetap menolak walau seseorang mencoba.
--
-- Tabel tetap tidak punya policy INSERT/UPDATE/DELETE sama sekali, untuk peran
-- mana pun. Jadi publik bukan hanya kehilangan tombol di layar: ia memang
-- tidak punya jalan untuk menulis.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Policy SELECT untuk anon
-- ---------------------------------------------------------------------------
drop policy if exists transactions_select_public on public.transactions;
create policy transactions_select_public on public.transactions
  for select to anon using (true);

drop policy if exists categories_select_public on public.categories;
create policy categories_select_public on public.categories
  for select to anon using (true);

drop policy if exists positions_select_public on public.positions;
create policy positions_select_public on public.positions
  for select to anon using (true);

-- Anggota boleh dibaca publik karena nama penyetor memang tampil di daftar
-- transaksi dan rekap laporan. Kolom mana saja yang boleh dibaca dibatasi di
-- bagian 2 — policy hanya mengatur BARIS mana, bukan kolom mana.
drop policy if exists members_select_public on public.members;
create policy members_select_public on public.members
  for select to anon using (true);


-- ---------------------------------------------------------------------------
-- 2. Hak akses kolom
-- ---------------------------------------------------------------------------
grant select on public.transactions to anon;
grant select on public.categories   to anon;
grant select on public.positions    to anon;

-- Hanya kolom yang benar-benar dipakai halaman publik. Menyebutkan kolomnya
-- satu per satu berarti kolom baru yang ditambahkan kelak tidak ikut terbuka
-- dengan sendirinya.
grant select (id, code, full_name, status, position_id) on public.members to anon;


-- ---------------------------------------------------------------------------
-- 3. RPC baca yang dipakai ketiga halaman publik
-- ---------------------------------------------------------------------------
grant execute on function public.finance_summary(date, date)      to anon;
grant execute on function public.monthly_series(date, date)       to anon;
grant execute on function public.category_breakdown(date, date)   to anon;
grant execute on function public.member_contributions(date, date) to anon;
grant execute on function public.available_years()                to anon;
grant execute on function public.transactions_summary(text, public.tx_type, uuid, uuid, text, text, boolean) to anon;

grant execute on function public.finance_summary_period(date, date)      to anon;
grant execute on function public.category_breakdown_period(date, date)   to anon;
grant execute on function public.member_contributions_period(date, date) to anon;
grant execute on function public.available_months()                      to anon;


-- ---------------------------------------------------------------------------
-- 4. Penegasan: yang tertutup harus tetap tertutup
--
-- Ditulis eksplisit, bukan mengandalkan bawaan. Bawaan bisa berubah, dan yang
-- dijaga di sini adalah daftar akun serta jejak audit.
-- ---------------------------------------------------------------------------
revoke all on public.profiles   from anon;
revoke all on public.audit_logs from anon;

revoke execute on function public.create_transaction(public.tx_type, date, date, uuid, numeric, uuid, text) from anon;
revoke execute on function public.update_transaction(uuid, public.tx_type, date, date, uuid, numeric, uuid, text) from anon;
revoke execute on function public.set_transaction_archived(uuid, boolean) from anon;
revoke execute on function public.delete_transaction(uuid)                from anon;
revoke execute on function public.create_member(text, smallint, public.member_status, date, text)       from anon;
revoke execute on function public.update_member(uuid, text, smallint, public.member_status, date, text) from anon;
revoke execute on function public.delete_member(uuid)                                                   from anon;
revoke execute on function public.create_category(text, public.tx_type) from anon;
revoke execute on function public.update_category(uuid, text, boolean)  from anon;
revoke execute on function public.delete_category(uuid)                 from anon;
