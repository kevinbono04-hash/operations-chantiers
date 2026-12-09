-- =============================================================================
-- Privilèges écrits noir sur blanc (D-043).
--
-- Les nouveaux projets Supabase en ligne n'accordent plus de droits par défaut sur les
-- tables créées par les migrations, contrairement à la base locale. Sans cette migration,
-- un utilisateur connecté ne peut rien lire en ligne. On accorde donc explicitement ce que
-- la base locale accordait déjà ; la RLS (20261209000008_droits.sql) reste la vraie
-- protection, ligne par ligne.
--   - anon (non connecté) : rien (déjà retiré en 000008) ;
--   - authenticated : lecture, ajout, modification ; jamais de suppression (archivage logique) ;
--   - service_role : tout (clé secrète, côté serveur uniquement).
-- =============================================================================

grant usage on schema public to authenticated, service_role;

grant select, insert, update on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges for role postgres in schema public grant select, insert, update on tables to authenticated;
alter default privileges for role postgres in schema public grant all on tables to service_role;
alter default privileges for role postgres in schema public grant usage, select on sequences to authenticated, service_role;

-- Les vues calculées restent en lecture seule (comme en 000009 et 000011).
revoke insert, update, delete, truncate on public.operations_vue, public.leads_vue, public.chantiers_vue, public.lots_vue from authenticated;
grant select on public.operations_vue, public.leads_vue, public.chantiers_vue, public.lots_vue to authenticated;
