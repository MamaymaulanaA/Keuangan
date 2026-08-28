-- ===========================================================================
-- Daftar tahun yang benar-benar ada isinya, untuk mengisi dropdown filter.
--
-- Sebelumnya halaman Transaksi dan Laporan mengambil kolom period_month
-- SELURUH transaksi lalu mencari nilai uniknya di JavaScript. Untuk 68 baris
-- itu tidak terasa, tetapi biayanya tumbuh seiring jumlah transaksi — padahal
-- yang dibutuhkan hanya beberapa angka tahun.
-- ===========================================================================

create or replace function public.available_years()
returns table (year text)
language sql
stable
as $fn$
  select distinct to_char(period_month, 'YYYY')
  from public.transactions
  where archived_at is null
  order by 1 desc;
$fn$;

grant execute on function public.available_years() to authenticated;
