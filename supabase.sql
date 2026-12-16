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

-- PostgREST met son cache de schéma à jour
notify pgrst, 'reload schema';
