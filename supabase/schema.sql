-- Fast Tournament · online seyirci oylaması için Supabase şeması
--
-- Kurulum: Supabase'de yeni bir proje açın → SQL Editor → bu dosyanın tamamını yapıştırıp çalıştırın.
-- ÖNCE en alttaki iki değeri (GİZLİ_ANAHTAR ve JÜRİ_KODU) kendi rastgele değerlerinizle değiştirin.
--
-- Güvenlik modeli:
--  - Tablolara doğrudan erişim kapalıdır (RLS açık, hiç politika yok). Her şey aşağıdaki fonksiyonlarla olur.
--  - Seyirci sayfası yalnızca açık oylamayı okur ve oy verir (eleme_current, eleme_my_vote, eleme_vote).
--  - Oylama açma/kapatma, sonuç okuma ve sıfırlama gizli anahtar ister (yalnızca sahne bilgisayarında,
--    data/.oylama.json içinde durur). Jüri oyu jüri kodu ister.
--  - Her cihaz her oylamada bir oy verir; oylama açıkken oyunu değiştirebilir.
--
-- EN · Supabase schema for Fast Tournament online audience voting
-- Setup: create a Supabase project → SQL Editor → paste and run this whole file.
-- FIRST replace the two values at the bottom (GİZLİ_ANAHTAR = secret key, JÜRİ_KODU = jury code)
-- with your own random values. The unchanged placeholders are always rejected.
-- Security model: tables are not directly accessible (RLS on, no policies); everything goes through
-- the functions below. The audience page can only read the open poll and vote. Opening/closing polls,
-- reading results and resetting require the secret key (kept only in data/.oylama.json on the stage
-- computer). Jury votes require the jury code. One vote per device per poll, changeable while open.

create table if not exists eleme_config (
  k text primary key,
  v text not null
);

create table if not exists eleme_polls (
  id text primary key,
  title text not null default '',
  options jsonb not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  opened_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists eleme_votes (
  poll_id text not null references eleme_polls(id) on delete cascade,
  voter text not null,
  option text not null,
  is_jury boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (poll_id, voter)
);

alter table eleme_config enable row level security;
alter table eleme_polls enable row level security;
alter table eleme_votes enable row level security;

-- ---------- Yardımcı: gizli anahtar kontrolü ----------
create or replace function eleme_check(p_secret text) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Değiştirilmemiş örnek anahtar hiçbir zaman kabul edilmez
  if p_secret is null or p_secret = 'GİZLİ_ANAHTAR' or length(p_secret) < 12
     or not exists (select 1 from eleme_config where k = 'secret' and v = p_secret) then
    raise exception 'yetkisiz';
  end if;
end $$;

-- ---------- Sahne (gizli anahtarla) ----------
create or replace function eleme_open_poll(p_secret text, p_id text, p_title text, p_options jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform eleme_check(p_secret);
  update eleme_polls set status = 'closed', updated_at = now() where status = 'open' and id <> p_id;
  insert into eleme_polls (id, title, options, status, opened_at, updated_at)
  values (p_id, coalesce(p_title, ''), p_options, 'open', now(), now())
  on conflict (id) do update set title = excluded.title, options = excluded.options,
    status = 'open', opened_at = case when eleme_polls.status = 'open' then eleme_polls.opened_at else now() end,
    updated_at = now();
  -- Rakipler değiştiyse (sonuç değişikliği) artık geçersiz oyları sil
  delete from eleme_votes v where v.poll_id = p_id
    and not exists (select 1 from jsonb_array_elements(p_options) o where o->>'id' = v.option);
end $$;

create or replace function eleme_close_polls(p_secret text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform eleme_check(p_secret);
  update eleme_polls set status = 'closed', updated_at = now() where status = 'open';
end $$;

create or replace function eleme_results(p_secret text, p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  perform eleme_check(p_secret);
  select jsonb_build_object(
    'id', p.id, 'status', p.status,
    'audience', coalesce((select jsonb_object_agg(option, c) from (select option, count(*) c from eleme_votes where poll_id = p.id and not is_jury group by option) s), '{}'::jsonb),
    'jury', coalesce((select jsonb_object_agg(option, c) from (select option, count(*) c from eleme_votes where poll_id = p.id and is_jury group by option) s), '{}'::jsonb)
  ) into r from eleme_polls p where p.id = p_id;
  return r;
end $$;

create or replace function eleme_reset(p_secret text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform eleme_check(p_secret);
  delete from eleme_polls where true;
end $$;

-- ---------- Seyirci sayfası (herkese açık) ----------
create or replace function eleme_current() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'title', title, 'options', options)
  from eleme_polls where status = 'open' order by opened_at desc limit 1
$$;

create or replace function eleme_my_vote(p_poll text, p_voter text) returns text
language sql stable security definer set search_path = public as $$
  select option from eleme_votes where poll_id = p_poll and voter = p_voter
$$;

create or replace function eleme_vote(p_poll text, p_voter text, p_option text, p_jury text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare j boolean := false;
begin
  if p_voter is null or length(p_voter) < 8 or length(p_voter) > 64 then raise exception 'gecersiz'; end if;
  if not exists (select 1 from eleme_polls where id = p_poll and status = 'open') then
    return jsonb_build_object('ok', false, 'error', 'kapali');
  end if;
  if not exists (select 1 from eleme_polls p, jsonb_array_elements(p.options) o where p.id = p_poll and o->>'id' = p_option) then
    return jsonb_build_object('ok', false, 'error', 'secenek');
  end if;
  if p_jury is not null and p_jury <> '' then
    if p_jury = 'JÜRİ_KODU' or not exists (select 1 from eleme_config where k = 'jury' and v = p_jury) then
      return jsonb_build_object('ok', false, 'error', 'juri');
    end if;
    j := true;
  end if;
  insert into eleme_votes (poll_id, voter, option, is_jury) values (p_poll, p_voter, p_option, j)
  on conflict (poll_id, voter) do update set option = excluded.option, is_jury = excluded.is_jury, created_at = now();
  return jsonb_build_object('ok', true, 'jury', j);
end $$;

-- ---------- Yetkiler ----------
revoke all on function eleme_check(text) from public, anon, authenticated;
grant execute on function eleme_open_poll(text, text, text, jsonb) to anon, authenticated;
grant execute on function eleme_close_polls(text) to anon, authenticated;
grant execute on function eleme_results(text, text) to anon, authenticated;
grant execute on function eleme_reset(text) to anon, authenticated;
grant execute on function eleme_current() to anon, authenticated;
grant execute on function eleme_my_vote(text, text) to anon, authenticated;
grant execute on function eleme_vote(text, text, text, text) to anon, authenticated;

-- ---------- Anahtarlar: BUNLARI DEĞİŞTİRİN ----------
-- Gizli anahtar: uzun ve rastgele olsun (en az 12, tercihen 32+ karakter). Örnek değer kabul edilmez.
-- Jüri kodu: jüri üyelerine verilecek bağlantıda kullanılır (…/?juri=KOD).
-- EN: CHANGE THESE. Secret key: long and random (at least 12, ideally 32+ characters).
--     Jury code: used in the link you give to jury members (…/?juri=CODE).
insert into eleme_config (k, v) values
  ('secret', 'GİZLİ_ANAHTAR'),
  ('jury', 'JÜRİ_KODU')
on conflict (k) do update set v = excluded.v;
