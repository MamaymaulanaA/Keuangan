-- ===========================================================================
-- Perbaikan kolom last_paid pada rekap anggota per periode.
--
-- Sebelumnya last_paid diambil dari max(occurred_on) pada join yang sudah
-- tersaring periode. Akibatnya, di bagian "belum menyetor" pada laporan Juli,
-- SEMUA orang tertulis "Belum pernah" — termasuk yang rajin membayar di bulan
-- lain. Laporan yang menyatakan seorang anggota tidak pernah menyetor padahal
-- ia sudah membayar berbulan-bulan adalah kesalahan yang bisa merusak nama
-- orang, bukan sekadar tampilan yang keliru.
--
-- Sekarang last_paid dihitung dari seluruh riwayat anggota itu, lepas dari
-- periode laporannya — sehingga kolom itu menjawab pertanyaan yang sebenarnya
-- diajukan pembaca: "terakhir dia bayar kapan?"
-- ===========================================================================

create or replace function public.member_contributions_period(
  p_from date default null,
  p_to   date default null
)
returns table (
  member_id     uuid,
  member_code   text,
  member_name   text,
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
    -- Sengaja di luar join yang tersaring periode.
    (
      select max(t2.occurred_on)
      from public.transactions t2
      where t2.member_id = m.id
        and t2.type = 'pemasukan'
        and t2.archived_at is null
    )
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

grant execute on function public.member_contributions_period(date, date) to authenticated;
