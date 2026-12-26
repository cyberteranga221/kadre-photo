-- Photo urgente (particuliers) et notifications par e-mail.
-- Compatible avec la version précédente du site : à appliquer AVANT la mise en ligne.
alter table kadre.settings add column notify_email  text not null default '';
alter table kadre.settings add column admin_seen_at timestamptz;
alter table kadre.settings add column notified_at   timestamptz;
alter table kadre.settings add column express jsonb not null
  default '{"enabled": false, "price": 0, "copies": 4, "delay": "", "pickup": "", "zones": []}';

alter table kadre.submissions add column kind             text not null default 'school';
alter table kadre.submissions add column delivery_zone    text;
alter table kadre.submissions add column delivery_address text;
alter table kadre.submissions add constraint submissions_kind_check check (kind in ('school', 'express'));
alter table kadre.submissions drop constraint submissions_status_check;
alter table kadre.submissions add constraint submissions_status_check
  check (status in ('pending', 'approved', 'rejected', 'printed', 'delivered'));
