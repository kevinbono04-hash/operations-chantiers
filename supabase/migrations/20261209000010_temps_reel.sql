-- =============================================================================
-- 10. Temps réel (Supabase Realtime) : les écrans se mettent à jour sans recharger
-- =============================================================================
-- Realtime applique la RLS de chaque table : chacun ne reçoit que ce qu'il a le droit de voir.
alter publication supabase_realtime add table
  public.depenses,
  public.medias,
  public.problemes,
  public.taches,
  public.journal_activite;
