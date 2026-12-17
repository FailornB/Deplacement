-- ============================================================
--  Trajets — migration « horaires aller / retour »
--  À coller dans Supabase > SQL Editor > Run
-- ============================================================

alter table public.events
  add column if not exists out_dep time,  -- aller  : heure de départ
  add column if not exists out_arr time,  -- aller  : heure d'arrivée
  add column if not exists ret_dep time,  -- retour : heure de départ
  add column if not exists ret_arr time;  -- retour : heure d'arrivée

comment on column public.events.out_dep is 'Aller : heure de départ (le jour de start_date)';
comment on column public.events.out_arr is 'Aller : heure d''arrivée. Si < out_dep, l''arrivée est le lendemain (train de nuit)';
comment on column public.events.ret_dep is 'Retour : heure de départ (le jour de end_date)';
comment on column public.events.ret_arr is 'Retour : heure d''arrivée. Si < ret_dep, l''arrivée est le lendemain';


-- ============================================================
-- À deux — extension agenda (conserve les événements existants)
-- À exécuter AVANT le déploiement. Sauvegarder la table events
-- et vérifier les politiques RLS qui doivent rester privées.
-- ============================================================
alter table public.events
  add column if not exists start_time time,
  add column if not exists end_time time,
  add column if not exists location text,
  add column if not exists recurrence text not null default 'none',
  add column if not exists repeat_until date;

-- Compatibilité avec les installations dont la colonne type
-- est un enum PostgreSQL ou un texte avec une contrainte CHECK.
do $$
declare
  type_oid oid;
  kind char;
  type_name text;
  type_att smallint;
  v text;
  c record;
begin
  select a.atttypid, a.attnum, t.typtype, format('%I.%I', n.nspname, t.typname)
    into type_oid, type_att, kind, type_name
  from pg_attribute a join pg_type t on t.oid=a.atttypid
  join pg_namespace n on n.oid=t.typnamespace
  where a.attrelid='public.events'::regclass and a.attname='type' and not a.attisdropped;

  if kind='e' then
    foreach v in array array['bureau','conge','rtt','repos','anniversaire','rendezvous','soiree','famille','echeance'] loop
      execute format('alter type %s add value if not exists %L',type_name,v);
    end loop;
  end if;

  -- Remplace uniquement les CHECK portant exclusivement sur type.
  -- Les contraintes multicolonnes restent intactes.
  for c in select conname from pg_constraint
    where conrelid='public.events'::regclass and contype='c' and conkey=array[type_att]::smallint[]
  loop
    execute format('alter table public.events drop constraint %I',c.conname);
  end loop;
end $$;

alter table public.events add constraint events_type_allowed
  check (type::text in ('visite','train','avion','voiture','tt','reunion','autre','bureau','conge','rtt','repos','anniversaire','rendezvous','soiree','famille','echeance')) not valid;

alter table public.events drop constraint if exists events_recurrence_allowed;
alter table public.events add constraint events_recurrence_allowed
  check (recurrence in ('none','weekly','yearly')) not valid;

alter table public.events drop constraint if exists events_repeat_until_valid;
alter table public.events add constraint events_repeat_until_valid
  check (repeat_until is null or repeat_until >= start_date) not valid;

-- Aucune modification des comptes, grants ou règles RLS.
notify pgrst, 'reload schema';
