-- ===========================================================================
-- Kas Pemuda JL Gede — schema awal
--
-- Diturunkan langsung dari workbook warisan Google Apps Script
-- "Keuangan PemudaJL Gede.xlsx" (sheet Users, Anggota, Pemasukan,
-- Pengeluaran). Tidak ada tabel, kolom, atau kategori yang ditambahkan atas
-- dasar dugaan: setiap kolom di bawah punya pasangannya di workbook.
--
-- Yang sengaja TIDAK dibuat:
--  * Tidak ada tabel saldo awal. Workbook tidak menyimpan saldo pembuka,
--    sehingga saldo kas murni = total pemasukan - total pengeluaran.
--  * Tidak ada kolom status transaksi. Workbook tidak punya konsep transaksi
--    yang menunggu verifikasi.
--
-- Model penulisan data:
--  Tabel TIDAK punya policy INSERT/UPDATE/DELETE sama sekali. Satu-satunya
--  jalan menulis adalah RPC SECURITY DEFINER di bagian 6, yang memeriksa
--  peran pemanggil lalu mencatat audit dalam transaksi yang sama. Kunci
--  publishable di browser karena itu tidak bisa menulis apa pun secara
--  langsung, bahkan bila kode frontend disalahgunakan.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. Tipe
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.tx_type as enum ('pemasukan', 'pengeluaran');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.member_status as enum ('Aktif', 'Nonaktif');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.app_role as enum ('admin', 'anggota');
exception when duplicate_object then null; end $$;


-- ---------------------------------------------------------------------------
-- 2. Utilitas
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $fn$
begin
  new.updated_at := now();
  return new;
end;
$fn$;


-- ---------------------------------------------------------------------------
-- 3. Tabel
-- ---------------------------------------------------------------------------

-- Sheet "Users": Username, Password, Role, NamaLengkap.
-- Password TIDAK disalin ke sini. Kredensial ditangani Supabase Auth
-- (auth.users, hash bcrypt); tabel ini hanya memetakan akun ke peran.
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null,
  full_name   text not null,
  role        public.app_role not null default 'anggota',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists profiles_username_key on public.profiles (lower(username));

-- Sheet "Anggota" kolom Jabatan. Lima nilai berbeda, dinormalisasi agar
-- urutan struktural (Ketua di atas) tidak bergantung urutan abjad.
create table if not exists public.positions (
  id         smallint generated always as identity primary key,
  name       text not null,
  sort_order smallint not null default 100
);
create unique index if not exists positions_name_key on public.positions (lower(name));

-- Sheet "Anggota": ID_Anggota, Nama_Lengkap, No_HP, Jabatan, Status,
-- Tanggal_Bergabung.
create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  code        text not null,
  full_name   text not null,
  phone       text,
  position_id smallint not null references public.positions (id),
  status      public.member_status not null default 'Aktif',
  joined_on   date not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists members_code_key on public.members (code);
-- Nama adalah kunci sambung ke sheet Pemasukan (kolom Nama_Anggota berisi
-- nama, bukan ID), jadi keunikannya ditegakkan di sini.
create unique index if not exists members_full_name_key on public.members (lower(full_name));

-- Kolom Kategori pada sheet Pemasukan dan Pengeluaran.
create table if not exists public.categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  type       public.tx_type not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists categories_name_type_key
  on public.categories (lower(name), type);

-- Sheet "Pemasukan" dan "Pengeluaran" disatukan. Keduanya punya kolom yang
-- sama persis kecuali Nama_Anggota, yang hanya ada pada Pemasukan — karena
-- itu member_id boleh null untuk pengeluaran dan wajib untuk pemasukan.
create table if not exists public.transactions (
  id               uuid primary key default gen_random_uuid(),
  code             text not null,
  type             public.tx_type not null,
  occurred_on      date not null,
  period_month     date not null,
  member_id        uuid references public.members (id) on delete restrict,
  category_id      uuid not null references public.categories (id) on delete restrict,
  note             text,
  -- numeric, bukan floating point: rupiah tidak boleh kehilangan presisi.
  amount           numeric(14, 2) not null,
  -- Kolom Dicatat_Oleh dari workbook, disimpan apa adanya sebagai jejak
  -- historis. Untuk baris baru diisi nama profil pencatat.
  recorded_by_name text not null,
  recorded_by      uuid references public.profiles (id) on delete set null,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint transactions_amount_positive check (amount > 0),
  constraint transactions_member_matches_type check (
    (type = 'pemasukan' and member_id is not null)
    or (type = 'pengeluaran')
  ),
  constraint transactions_period_is_month_start check (
    period_month = date_trunc('month', period_month)::date
  )
);
create unique index if not exists transactions_code_key on public.transactions (code);
create index if not exists transactions_occurred_on_idx on public.transactions (occurred_on desc);
create index if not exists transactions_period_idx      on public.transactions (period_month);
create index if not exists transactions_type_idx        on public.transactions (type);
create index if not exists transactions_member_idx      on public.transactions (member_id);
create index if not exists transactions_category_idx    on public.transactions (category_id);
create index if not exists transactions_archived_idx    on public.transactions (archived_at);

-- Jejak audit. Menyimpan baris utuh sebelum dan sesudah; tidak pernah
-- menyimpan password, token, atau kunci.
create table if not exists public.audit_logs (
  id         bigint generated always as identity primary key,
  actor_id   uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  action     text not null,
  entity     text not null,
  entity_id  uuid,
  before     jsonb,
  after      jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_entity_idx  on public.audit_logs (entity, entity_id);

-- Trigger updated_at
drop trigger if exists profiles_touch     on public.profiles;
drop trigger if exists members_touch      on public.members;
drop trigger if exists categories_touch   on public.categories;
drop trigger if exists transactions_touch on public.transactions;

create trigger profiles_touch     before update on public.profiles     for each row execute function public.touch_updated_at();
create trigger members_touch      before update on public.members      for each row execute function public.touch_updated_at();
create trigger categories_touch   before update on public.categories   for each row execute function public.touch_updated_at();
create trigger transactions_touch before update on public.transactions for each row execute function public.touch_updated_at();


-- ---------------------------------------------------------------------------
-- 4. Peran pemanggil
--
-- SECURITY DEFINER supaya pembacaan profiles di dalamnya tidak ikut dievaluasi
-- oleh policy profiles — tanpa itu policy yang memanggil fungsi ini akan
-- memanggil dirinya sendiri tanpa henti.
-- ---------------------------------------------------------------------------
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $fn$
  select role from public.profiles where id = auth.uid();
$fn$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(
    (select role = 'admin' from public.profiles where id = auth.uid()),
    false
  );
$fn$;


-- ---------------------------------------------------------------------------
-- 5. Row Level Security
--
-- Hanya policy SELECT yang diberikan. Tidak adanya policy tulis membuat
-- INSERT/UPDATE/DELETE langsung dari kunci publishable selalu ditolak.
-- ---------------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.positions    enable row level security;
alter table public.members      enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;
alter table public.audit_logs   enable row level security;

drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- Kas ini milik bersama: setiap anggota yang sudah masuk boleh melihat
-- seluruh anggota, kategori, dan transaksi.
drop policy if exists positions_select_authenticated on public.positions;
create policy positions_select_authenticated on public.positions
  for select to authenticated using (true);

drop policy if exists members_select_authenticated on public.members;
create policy members_select_authenticated on public.members
  for select to authenticated using (true);

drop policy if exists categories_select_authenticated on public.categories;
create policy categories_select_authenticated on public.categories
  for select to authenticated using (true);

drop policy if exists transactions_select_authenticated on public.transactions;
create policy transactions_select_authenticated on public.transactions
  for select to authenticated using (true);

-- Jejak audit hanya untuk admin.
drop policy if exists audit_logs_select_admin on public.audit_logs;
create policy audit_logs_select_admin on public.audit_logs
  for select to authenticated using (public.is_admin());


-- ---------------------------------------------------------------------------
-- 6. Penulisan data — RPC beraudit
-- ---------------------------------------------------------------------------

-- Pencatat audit. Sengaja SECURITY DEFINER dan hak EXECUTE-nya dicabut dari
-- anon/authenticated di bagian 8, sehingga hanya RPC di berkas ini yang bisa
-- menulis ke audit_logs. Kalau fungsi ini boleh dipanggil siapa saja, jejak
-- audit bisa dipalsukan dan kehilangan seluruh gunanya.
create or replace function public.write_audit(
  p_action    text,
  p_entity    text,
  p_entity_id uuid,
  p_before    jsonb,
  p_after     jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_actor_id   uuid := auth.uid();
  v_actor_name text;
begin
  select full_name into v_actor_name from public.profiles where id = v_actor_id;

  insert into public.audit_logs (actor_id, actor_name, action, entity, entity_id, before, after)
  values (v_actor_id, coalesce(v_actor_name, 'sistem'), p_action, p_entity, p_entity_id, p_before, p_after);
end;
$fn$;

-- Pemeriksaan wewenang tunggal untuk seluruh RPC tulis.
create or replace function public.assert_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_id uuid := auth.uid();
begin
  if v_id is null then
    raise exception 'Sesi tidak ditemukan. Silakan masuk kembali.'
      using errcode = '28000';
  end if;

  if not coalesce((select role = 'admin' from public.profiles where id = v_id), false) then
    raise exception 'Hanya admin yang boleh mengubah data keuangan.'
      using errcode = '42501';
  end if;

  return v_id;
end;
$fn$;

-- Nomor urut berikutnya untuk sebuah awalan kode. Advisory lock menahan dua
-- penyimpanan bersamaan agar tidak memperebutkan nomor yang sama; lock-nya
-- dilepas otomatis saat transaksi selesai.
create or replace function public.next_code(p_prefix text, p_entity text)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_next int;
begin
  perform pg_advisory_xact_lock(hashtext(p_entity || ':' || p_prefix));

  if p_entity = 'transactions' then
    select coalesce(max(substring(code from '[0-9]+$')::int), 0) + 1
      into v_next
      from public.transactions
     where code like p_prefix || '-%';
  elsif p_entity = 'members' then
    select coalesce(max(substring(code from '[0-9]+$')::int), 0) + 1
      into v_next
      from public.members
     where code like p_prefix || '-%';
  else
    raise exception 'Entitas kode tidak dikenal: %', p_entity;
  end if;

  return p_prefix || '-' || lpad(v_next::text, 4, '0');
end;
$fn$;


create or replace function public.create_transaction(
  p_type         public.tx_type,
  p_occurred_on  date,
  p_period_month date,
  p_category_id  uuid,
  p_amount       numeric,
  p_member_id    uuid default null,
  p_note         text default null
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_actor uuid := public.assert_admin();
  v_name  text;
  v_row   public.transactions;
begin
  select full_name into v_name from public.profiles where id = v_actor;

  insert into public.transactions (
    code, type, occurred_on, period_month, member_id, category_id,
    note, amount, recorded_by_name, recorded_by
  )
  values (
    public.next_code(case when p_type = 'pemasukan' then 'IN' else 'OUT' end, 'transactions'),
    p_type,
    p_occurred_on,
    date_trunc('month', p_period_month)::date,
    case when p_type = 'pemasukan' then p_member_id else null end,
    p_category_id,
    nullif(btrim(coalesce(p_note, '')), ''),
    p_amount,
    v_name,
    v_actor
  )
  returning * into v_row;

  perform public.write_audit('create', 'transactions', v_row.id, null, to_jsonb(v_row));
  return v_row;
end;
$fn$;


create or replace function public.update_transaction(
  p_id           uuid,
  p_type         public.tx_type,
  p_occurred_on  date,
  p_period_month date,
  p_category_id  uuid,
  p_amount       numeric,
  p_member_id    uuid default null,
  p_note         text default null
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_before public.transactions;
  v_row    public.transactions;
begin
  perform public.assert_admin();

  select * into v_before from public.transactions where id = p_id;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'P0002';
  end if;

  update public.transactions
     set type         = p_type,
         occurred_on  = p_occurred_on,
         period_month = date_trunc('month', p_period_month)::date,
         member_id    = case when p_type = 'pemasukan' then p_member_id else null end,
         category_id  = p_category_id,
         note         = nullif(btrim(coalesce(p_note, '')), ''),
         amount       = p_amount
   where id = p_id
  returning * into v_row;

  perform public.write_audit('update', 'transactions', p_id, to_jsonb(v_before), to_jsonb(v_row));
  return v_row;
end;
$fn$;


-- Arsip, bukan hapus. Untuk catatan keuangan, menyembunyikan baris dari
-- laporan sambil menyimpan riwayatnya lebih bisa dipertanggungjawabkan
-- daripada menghilangkannya.
create or replace function public.set_transaction_archived(
  p_id       uuid,
  p_archived boolean
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_before public.transactions;
  v_row    public.transactions;
begin
  perform public.assert_admin();

  select * into v_before from public.transactions where id = p_id;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'P0002';
  end if;

  update public.transactions
     set archived_at = case when p_archived then now() else null end
   where id = p_id
  returning * into v_row;

  perform public.write_audit(
    case when p_archived then 'archive' else 'restore' end,
    'transactions', p_id, to_jsonb(v_before), to_jsonb(v_row)
  );
  return v_row;
end;
$fn$;


create or replace function public.delete_transaction(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_before public.transactions;
begin
  perform public.assert_admin();

  select * into v_before from public.transactions where id = p_id;
  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'P0002';
  end if;

  delete from public.transactions where id = p_id;

  -- entity_id sengaja null: barisnya sudah tidak ada, dan foreign key apa pun
  -- ke id yang hilang hanya akan menyulitkan. Isinya tetap utuh di kolom before.
  perform public.write_audit('delete', 'transactions', null, to_jsonb(v_before), null);
end;
$fn$;


create or replace function public.create_member(
  p_full_name   text,
  p_position_id smallint,
  p_status      public.member_status,
  p_joined_on   date,
  p_phone       text default null
)
returns public.members
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_row public.members;
begin
  perform public.assert_admin();

  insert into public.members (code, full_name, phone, position_id, status, joined_on)
  values (
    public.next_code('AGT', 'members'),
    btrim(p_full_name),
    nullif(btrim(coalesce(p_phone, '')), ''),
    p_position_id,
    p_status,
    p_joined_on
  )
  returning * into v_row;

  perform public.write_audit('create', 'members', v_row.id, null, to_jsonb(v_row));
  return v_row;
end;
$fn$;


create or replace function public.update_member(
  p_id          uuid,
  p_full_name   text,
  p_position_id smallint,
  p_status      public.member_status,
  p_joined_on   date,
  p_phone       text default null
)
returns public.members
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_before public.members;
  v_row    public.members;
begin
  perform public.assert_admin();

  select * into v_before from public.members where id = p_id;
  if not found then
    raise exception 'Anggota tidak ditemukan.' using errcode = 'P0002';
  end if;

  update public.members
     set full_name   = btrim(p_full_name),
         phone       = nullif(btrim(coalesce(p_phone, '')), ''),
         position_id = p_position_id,
         status      = p_status,
         joined_on   = p_joined_on
   where id = p_id
  returning * into v_row;

  perform public.write_audit('update', 'members', p_id, to_jsonb(v_before), to_jsonb(v_row));
  return v_row;
end;
$fn$;


create or replace function public.delete_member(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_before public.members;
  v_count  int;
begin
  perform public.assert_admin();

  select * into v_before from public.members where id = p_id;
  if not found then
    raise exception 'Anggota tidak ditemukan.' using errcode = 'P0002';
  end if;

  select count(*) into v_count from public.transactions where member_id = p_id;
  if v_count > 0 then
    raise exception 'Anggota % masih memiliki % transaksi. Ubah statusnya menjadi Nonaktif alih-alih menghapus.',
      v_before.full_name, v_count using errcode = '23503';
  end if;

  delete from public.members where id = p_id;
  perform public.write_audit('delete', 'members', null, to_jsonb(v_before), null);
end;
$fn$;


create or replace function public.create_category(
  p_name text,
  p_type public.tx_type
)
returns public.categories
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_row public.categories;
begin
  perform public.assert_admin();

  insert into public.categories (name, type)
  values (btrim(p_name), p_type)
  returning * into v_row;

  perform public.write_audit('create', 'categories', v_row.id, null, to_jsonb(v_row));
  return v_row;
end;
$fn$;


create or replace function public.update_category(
  p_id        uuid,
  p_name      text,
  p_is_active boolean
)
returns public.categories
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_before public.categories;
  v_row    public.categories;
begin
  perform public.assert_admin();

  select * into v_before from public.categories where id = p_id;
  if not found then
    raise exception 'Kategori tidak ditemukan.' using errcode = 'P0002';
  end if;

  update public.categories
     set name = btrim(p_name), is_active = p_is_active
   where id = p_id
  returning * into v_row;

  perform public.write_audit('update', 'categories', p_id, to_jsonb(v_before), to_jsonb(v_row));
  return v_row;
end;
$fn$;


create or replace function public.delete_category(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_before public.categories;
  v_count  int;
begin
  perform public.assert_admin();

  select * into v_before from public.categories where id = p_id;
  if not found then
    raise exception 'Kategori tidak ditemukan.' using errcode = 'P0002';
  end if;

  select count(*) into v_count from public.transactions where category_id = p_id;
  if v_count > 0 then
    raise exception 'Kategori % masih dipakai % transaksi. Nonaktifkan alih-alih menghapus.',
      v_before.name, v_count using errcode = '23503';
  end if;

  delete from public.categories where id = p_id;
  perform public.write_audit('delete', 'categories', null, to_jsonb(v_before), null);
end;
$fn$;


-- ---------------------------------------------------------------------------
-- 7. Agregasi
--
-- Seluruh angka ringkasan dihitung di sini, bukan di JavaScript: numeric
-- Postgres menjumlah rupiah tanpa kehilangan presisi, dan tidak ada satu pun
-- nilai dashboard yang bisa melenceng dari isi tabel.
--
-- SECURITY INVOKER (bawaan) supaya policy SELECT tetap berlaku.
-- Transaksi yang diarsipkan selalu dikeluarkan dari seluruh perhitungan.
-- ---------------------------------------------------------------------------
create or replace function public.finance_summary(
  p_from date default null,
  p_to   date default null
)
returns table (
  total_income  numeric,
  total_expense numeric,
  balance       numeric,
  tx_count      bigint
)
language sql
stable
as $fn$
  select
    coalesce(sum(amount) filter (where type = 'pemasukan'), 0),
    coalesce(sum(amount) filter (where type = 'pengeluaran'), 0),
    coalesce(sum(amount) filter (where type = 'pemasukan'), 0)
      - coalesce(sum(amount) filter (where type = 'pengeluaran'), 0),
    count(*)
  from public.transactions
  where archived_at is null
    and (p_from is null or occurred_on >= p_from)
    and (p_to   is null or occurred_on <= p_to);
$fn$;


create or replace function public.monthly_series(
  p_from date default null,
  p_to   date default null
)
returns table (
  month   date,
  income  numeric,
  expense numeric
)
language sql
stable
as $fn$
  select
    period_month,
    coalesce(sum(amount) filter (where type = 'pemasukan'), 0),
    coalesce(sum(amount) filter (where type = 'pengeluaran'), 0)
  from public.transactions
  where archived_at is null
    and (p_from is null or period_month >= date_trunc('month', p_from)::date)
    and (p_to   is null or period_month <= date_trunc('month', p_to)::date)
  group by period_month
  order by period_month;
$fn$;


create or replace function public.category_breakdown(
  p_from date default null,
  p_to   date default null
)
returns table (
  category_id   uuid,
  category_name text,
  category_type public.tx_type,
  total         numeric,
  tx_count      bigint
)
language sql
stable
as $fn$
  select c.id, c.name, c.type, coalesce(sum(t.amount), 0), count(t.id)
  from public.transactions t
  join public.categories c on c.id = t.category_id
  where t.archived_at is null
    and (p_from is null or t.occurred_on >= p_from)
    and (p_to   is null or t.occurred_on <= p_to)
  group by c.id, c.name, c.type
  order by coalesce(sum(t.amount), 0) desc;
$fn$;


-- Rekap iuran per anggota. Anggota yang belum pernah menyetor tetap muncul
-- dengan total 0 — justru merekalah yang paling perlu terlihat.
create or replace function public.member_contributions(
  p_from date default null,
  p_to   date default null
)
returns table (
  member_id   uuid,
  member_code text,
  member_name text,
  status      public.member_status,
  total       numeric,
  tx_count    bigint,
  last_paid   date
)
language sql
stable
as $fn$
  select
    m.id, m.code, m.full_name, m.status,
    coalesce(sum(t.amount), 0),
    count(t.id),
    max(t.occurred_on)
  from public.members m
  left join public.transactions t
    on t.member_id = m.id
   and t.type = 'pemasukan'
   and t.archived_at is null
   and (p_from is null or t.occurred_on >= p_from)
   and (p_to   is null or t.occurred_on <= p_to)
  group by m.id, m.code, m.full_name, m.status
  order by coalesce(sum(t.amount), 0) desc, m.full_name;
$fn$;


-- Ringkasan untuk daftar transaksi yang sedang disaring.
--
-- Parameternya sengaja dibuat cermin dari filter di halaman Transaksi, supaya
-- angka "total pemasukan" yang tampil di atas tabel benar-benar total seluruh
-- hasil saringan — bukan hanya baris yang kebetulan muat di halaman ini.
create or replace function public.transactions_summary(
  p_q                text default null,
  p_type             public.tx_type default null,
  p_category_id      uuid default null,
  p_member_id        uuid default null,
  p_year             text default null,
  p_month            text default null,
  p_include_archived boolean default false
)
returns table (
  total_income  numeric,
  total_expense numeric,
  balance       numeric,
  tx_count      bigint
)
language sql
stable
as $fn$
  select
    coalesce(sum(t.amount) filter (where t.type = 'pemasukan'), 0),
    coalesce(sum(t.amount) filter (where t.type = 'pengeluaran'), 0),
    coalesce(sum(t.amount) filter (where t.type = 'pemasukan'), 0)
      - coalesce(sum(t.amount) filter (where t.type = 'pengeluaran'), 0),
    count(*)
  from public.transactions t
  left join public.members m on m.id = t.member_id
  where (p_include_archived or t.archived_at is null)
    and (p_type        is null or t.type = p_type)
    and (p_category_id is null or t.category_id = p_category_id)
    and (p_member_id   is null or t.member_id = p_member_id)
    and (
      p_year is null
      or (
        p_month is null
        and t.period_month between (p_year || '-01-01')::date and (p_year || '-12-01')::date
      )
      or (
        p_month is not null
        and t.period_month = (p_year || '-' || lpad(p_month, 2, '0') || '-01')::date
      )
    )
    and (
      p_q is null
      or p_q = ''
      or t.code ilike '%' || p_q || '%'
      or t.note ilike '%' || p_q || '%'
      or m.full_name ilike '%' || p_q || '%'
    );
$fn$;


-- ---------------------------------------------------------------------------
-- 8. Hak akses
-- ---------------------------------------------------------------------------
revoke execute on function public.write_audit(text, text, uuid, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.next_code(text, text)                        from public, anon, authenticated;
revoke execute on function public.assert_admin()                               from public, anon, authenticated;

grant execute on function public.is_admin()          to authenticated;
grant execute on function public.current_app_role()  to authenticated;

grant execute on function public.create_transaction(public.tx_type, date, date, uuid, numeric, uuid, text) to authenticated;
grant execute on function public.update_transaction(uuid, public.tx_type, date, date, uuid, numeric, uuid, text) to authenticated;
grant execute on function public.set_transaction_archived(uuid, boolean) to authenticated;
grant execute on function public.delete_transaction(uuid)                to authenticated;

grant execute on function public.create_member(text, smallint, public.member_status, date, text)       to authenticated;
grant execute on function public.update_member(uuid, text, smallint, public.member_status, date, text) to authenticated;
grant execute on function public.delete_member(uuid)                                                   to authenticated;

grant execute on function public.create_category(text, public.tx_type) to authenticated;
grant execute on function public.update_category(uuid, text, boolean)  to authenticated;
grant execute on function public.delete_category(uuid)                 to authenticated;

grant execute on function public.finance_summary(date, date)      to authenticated;
grant execute on function public.transactions_summary(text, public.tx_type, uuid, uuid, text, text, boolean) to authenticated;
grant execute on function public.monthly_series(date, date)       to authenticated;
grant execute on function public.category_breakdown(date, date)   to authenticated;
grant execute on function public.member_contributions(date, date) to authenticated;
