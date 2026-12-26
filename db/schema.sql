-- SunuPhoto (kadre-photo) : structure de la base de données PostgreSQL.
-- Relevée sur la base de production le 26 décembre 2026.
-- Ce fichier ne contient aucune donnée client, aucun mot de passe et aucune clé.
--
-- Pour réinstaller sur une base VIDE (Supabase ou autre) :
--   1. Exécuter ce fichier avec un compte administrateur.
--      Si le schéma « kadre » existe déjà, le script s'arrête sans rien modifier.
--   2. Donner un mot de passe au rôle utilisé par le site :
--        alter role kadre_web password '...';   -- ne jamais l'écrire dans ce fichier
--   3. Mettre l'adresse de connexion dans la variable DATABASE_URL sur Vercel.
--   4. Lire le code d'installation, puis créer le compte admin sur /admin/setup :
--        select setup_code from kadre.secrets;
--   5. Ajouter les écoles dans l'espace admin.

begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create schema kadre;

-- ---------- Tables ----------

-- Compte administrateur unique (mot de passe haché avec bcrypt)
create table kadre.admin (
  id            integer     not null default 1,
  password_hash text        not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint admin_pkey primary key (id),
  constraint admin_id_check check (id = 1)
);

-- Clés internes, générées automatiquement à l'installation
create table kadre.secrets (
  id             integer not null default 1,
  session_secret text    not null default encode(extensions.gen_random_bytes(32), 'hex'),
  ip_salt        text    not null default encode(extensions.gen_random_bytes(16), 'hex'),
  setup_code     text    not null default (upper(encode(extensions.gen_random_bytes(4), 'hex')) || '-' || upper(encode(extensions.gen_random_bytes(4), 'hex'))),
  constraint secrets_pkey primary key (id),
  constraint secrets_id_check check (id = 1)
);

-- Réglages du site. Seuls wave_*, contact_phone et les colonnes suivantes servent encore ;
-- le reste date d'avant la table des écoles.
create table kadre.settings (
  id                 integer     not null default 1,
  school_name        text        not null default 'Mon école',
  price_fcfa         integer     not null default 500,
  wave_number        text        not null default '',
  wave_name          text        not null default '',
  classes            text[]      not null default '{}',
  copies_per_student integer     not null default 1,
  accepting          boolean     not null default true,
  message            text        not null default '',
  updated_at         timestamptz not null default now(),
  wave_link          text        not null default '',
  offers             jsonb       not null default '[{"price": 500, "copies": 2}, {"price": 1000, "copies": 4}]',
  contact_phone      text        not null default '',
  notify_email       text        not null default '', -- e-mail de l'admin, jamais public
  admin_seen_at      timestamptz,                     -- dernière visite de l'admin
  notified_at        timestamptz,                     -- dernier e-mail « nouvelle photo »
  express            jsonb       not null default '{"enabled": false, "price": 0, "copies": 4, "delay": "", "pickup": "", "zones": []}',
  constraint settings_pkey primary key (id),
  constraint settings_id_check check (id = 1),
  constraint settings_price_fcfa_check check (price_fcfa >= 0),
  constraint settings_copies_per_student_check check (copies_per_student >= 1 and copies_per_student <= 30)
);

-- Images : photos d'identité et captures de reçus
create table kadre.files (
  id         uuid        not null default gen_random_uuid(),
  mime       text        not null,
  bytes      bytea       not null,
  width      integer,
  height     integer,
  created_at timestamptz not null default now(),
  constraint files_pkey primary key (id)
);

-- Écoles partenaires : un lien par école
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

-- Versements reçus des écoles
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
-- Demandes des élèves
create table kadre.submissions (
  id            uuid        not null default gen_random_uuid(),
  ref           text        not null,
  first_name    text        not null,
  last_name     text        not null,
  class_name    text        not null,
  phone         text        not null,
  wave_txn      text,        -- vide si l'école encaisse ou pour une commande directe
  wave_txn_norm text,        -- vide si l'école encaisse
  amount_fcfa   integer     not null,
  photo_id      uuid        not null,
  receipt_id    uuid,        -- vide si l'école encaisse
  face_detected boolean     not null default false,
  status        text        not null default 'pending',
  reject_reason text,
  ip_hash       text,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz,
  printed_at    timestamptz,
  copies        integer     not null default 1,
  school_id     uuid,
  kind             text      not null default 'school', -- express : photo urgente d'un particulier
  delivery_zone    text,     -- photo urgente : quartier, vide si retrait
  delivery_address text,
  constraint submissions_pkey primary key (id),
  constraint submissions_ref_key unique (ref),
  constraint submissions_wave_txn_norm_key unique (wave_txn_norm),
  constraint submissions_photo_id_fkey foreign key (photo_id) references kadre.files (id),
  constraint submissions_school_id_fkey foreign key (school_id) references kadre.schools (id),
  constraint submissions_receipt_id_fkey foreign key (receipt_id) references kadre.files (id),
  constraint submissions_status_check check (status in ('pending', 'approved', 'rejected', 'printed', 'delivered')),
  constraint submissions_kind_check check (kind in ('school', 'express')),
  constraint submissions_copies_chk check (copies >= 1 and copies <= 30)
);

-- Compteur anti-abus (envois, connexions, recherches)
create table kadre.rate_events (
  id         bigserial   not null,
  kind       text        not null,
  key        text        not null,
  created_at timestamptz not null default now(),
  constraint rate_events_pkey primary key (id)
);

-- ---------- Index ----------

create index submissions_created_at_idx on kadre.submissions (created_at desc);
create index submissions_status_class_name_last_name_idx on kadre.submissions (status, class_name, last_name);
create index submissions_school_id_idx on kadre.submissions (school_id);
create index school_payments_school_id_idx on kadre.school_payments (school_id, created_at desc);
create index rate_events_kind_key_created_at_idx on kadre.rate_events (kind, key, created_at desc);

-- ---------- Sécurité ----------
-- RLS activé sans aucune règle : seuls les rôles du site, qui le contournent, ont accès.

alter table kadre.admin       enable row level security;
alter table kadre.secrets     enable row level security;
alter table kadre.settings    enable row level security;
alter table kadre.files       enable row level security;
alter table kadre.submissions enable row level security;
alter table kadre.rate_events enable row level security;
alter table kadre.schools     enable row level security;
alter table kadre.school_payments enable row level security;

-- Rôles présents en production, créés ici sans mot de passe (connexion par mot de passe impossible tant qu'il n'est pas défini)
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'kadre_app') then
    create role kadre_app login noinherit bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'kadre_web') then
    create role kadre_web login bypassrls;
  end if;
end
$$;
alter role kadre_app set search_path = kadre;
alter role kadre_web set search_path = kadre;

grant usage on schema kadre to kadre_app, kadre_web;
grant select, insert, update, delete
  on kadre.admin, kadre.settings, kadre.files, kadre.submissions, kadre.rate_events,
     kadre.schools, kadre.school_payments
  to kadre_app, kadre_web;
grant select on kadre.secrets to kadre_app, kadre_web;
grant select, usage on sequence kadre.rate_events_id_seq to kadre_app, kadre_web;

-- ---------- Lignes de départ indispensables au site ----------

insert into kadre.settings (id) values (1);
insert into kadre.secrets (id) values (1);

commit;
