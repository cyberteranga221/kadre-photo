-- SunuPhoto : un lien par école, et le suivi de ce que chaque partenaire doit.
-- Compatible avec l'ancienne version du site : à appliquer AVANT la mise en ligne.
begin;

create table kadre.schools (
  id             uuid        not null default gen_random_uuid(),
  slug           text        not null, -- adresse du lien : /slug
  name           text        not null,
  copies         integer     not null default 2,     -- photos par élève
  price_fcfa     integer     not null default 500,   -- par élève : payé par l'école, ou par l'élève si Wave
  online_payment boolean     not null default false, -- true : l'élève paie par Wave sur le site
  accepting      boolean     not null default true,
  message        text        not null default '',
  created_at     timestamptz not null default now(),
  constraint schools_pkey primary key (id),
  constraint schools_slug_key unique (slug),
  constraint schools_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  constraint schools_copies_check check (copies >= 1 and copies <= 30),
  constraint schools_price_check check (price_fcfa >= 0)
);

create table kadre.school_payments (
  id          uuid        not null default gen_random_uuid(),
  school_id   uuid        not null,
  amount_fcfa integer     not null,
  note        text        not null default '',
  created_at  timestamptz not null default now(),
  constraint school_payments_pkey primary key (id),
  constraint school_payments_school_id_fkey foreign key (school_id) references kadre.schools (id),
  constraint school_payments_amount_check check (amount_fcfa > 0)
);
create index school_payments_school_id_idx on kadre.school_payments (school_id, created_at desc);

alter table kadre.schools         enable row level security;
alter table kadre.school_payments enable row level security;
grant select, insert, update, delete on kadre.schools, kadre.school_payments to kadre_app, kadre_web;

alter table kadre.settings add column contact_phone text not null default '';

alter table kadre.submissions add column school_id uuid;
alter table kadre.submissions add constraint submissions_school_id_fkey foreign key (school_id) references kadre.schools (id);
alter table kadre.submissions alter column wave_txn drop not null;
alter table kadre.submissions alter column wave_txn_norm drop not null;
alter table kadre.submissions alter column receipt_id drop not null;
create index submissions_school_id_idx on kadre.submissions (school_id);

-- L'établissement réglé jusqu'ici devient la première école, avec les demandes existantes.
with s as (
  insert into kadre.schools (slug, name)
  select trim(both '-' from left(regexp_replace(
           translate(lower(school_name), 'àâäáãéèêëíìîïóòôöõúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
           '[^a-z0-9]+', '-', 'g'), 60)), school_name
  from kadre.settings where id = 1
  returning id
)
update kadre.submissions set school_id = s.id from s;

commit;
