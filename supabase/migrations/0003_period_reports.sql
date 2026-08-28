-- ===========================================================================
-- Agregasi laporan berdasarkan PERIODE, bukan tanggal setor.
--
-- Fungsi ringkasan yang sudah ada menyaring memakai occurred_on — tanggal uang
-- diterima. Itu benar untuk dashboard, yang menjawab "berapa yang masuk bulan
-- ini". Tetapi laporan bulanan menjawab pertanyaan lain: "iuran bulan Juli
-- terkumpul berapa". Iuran Juli yang dibayar pada 14 Juni adalah iuran Juli,
-- dan dengan penyaringan lama ia hilang dari laporan Juli lalu muncul di Juni.
--
-- Workbook lama sudah memisahkan keduanya lewat kolom Tanggal dan Periode.
-- Fungsi di berkas ini memakai Periode, sehingga laporannya sejalan dengan
-- cara pengurus kas membacanya.
-- ===========================================================================

create or replace function public.finance_summary_period(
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
    and (p_from is null or period_month >= date_trunc('month', p_from)::date)
    and (p_to   is null or period_month <= date_trunc('month', p_to)::date);
$fn$;


create or replace function public.category_breakdown_period(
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
    and (p_from is null or t.period_month >= date_trunc('month', p_from)::date)
    and (p_to   is null or t.period_month <= date_trunc('month', p_to)::date)
  group by c.id, c.name, c.type
  order by coalesce(sum(t.amount), 0) desc;
$fn$;


-- Rekap iuran per anggota untuk periode tertentu.
--
-- Anggota yang belum menyetor tetap muncul dengan total 0 — justru merekalah
-- yang paling perlu terbaca di laporan. Kolom months_paid menyebut bulan mana
-- saja yang sudah tertutup, sehingga pengurus tidak perlu membuka daftar
-- transaksi untuk tahu sisa tunggakannya.
create or replace function public.member_contributions_period(
  p_from date default null,
  p_to   date default null
)
returns table (
  member_id     uuid,
  member_code   text,
  member_name   text,
  -- Bukan "position": itu kata terpesan PostgreSQL (fungsi position(x in y)),
  -- dan memakainya sebagai nama kolom membuat seluruh definisi gagal diparse.
  position_name text,
  status        public.member_status,
  total         numeric,
  tx_count      bigint,
  months_paid   text[],
  last_paid     date
)
language sql
stable
as $fn$
  select
    m.id, m.code, m.full_name, p.name, m.status,
    coalesce(sum(t.amount), 0),
    count(t.id),
    coalesce(
      array_agg(to_char(t.period_month, 'YYYY-MM') order by t.period_month)
        filter (where t.id is not null),
      '{}'
    ),
    max(t.occurred_on)
  from public.members m
  join public.positions p on p.id = m.position_id
  left join public.transactions t
    on t.member_id = m.id
   and t.type = 'pemasukan'
   and t.archived_at is null
   and (p_from is null or t.period_month >= date_trunc('month', p_from)::date)
   and (p_to   is null or t.period_month <= date_trunc('month', p_to)::date)
  group by m.id, m.code, m.full_name, p.name, m.status, p.sort_order
  order by coalesce(sum(t.amount), 0) desc, m.full_name;
$fn$;


-- Bulan-bulan yang benar-benar ada isinya, untuk mengisi pilihan periode.
create or replace function public.available_months()
returns table (month text)
language sql
stable
as $fn$
  select distinct to_char(period_month, 'YYYY-MM')
  from public.transactions
  where archived_at is null
  order by 1 desc;
$fn$;


grant execute on function public.finance_summary_period(date, date)        to authenticated;
grant execute on function public.category_breakdown_period(date, date)     to authenticated;
grant execute on function public.member_contributions_period(date, date)   to authenticated;
grant execute on function public.available_months()                        to authenticated;
