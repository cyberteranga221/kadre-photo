-- Permet les demandes déjà payées en espèces (sans reçu ni transaction Wave).
-- Compatible avec l'ancienne version du site : à appliquer avant la mise en ligne.
begin;
alter table kadre.settings add column online_payment boolean not null default true;
alter table kadre.submissions alter column wave_txn drop not null;
alter table kadre.submissions alter column wave_txn_norm drop not null;
alter table kadre.submissions alter column receipt_id drop not null;
commit;
