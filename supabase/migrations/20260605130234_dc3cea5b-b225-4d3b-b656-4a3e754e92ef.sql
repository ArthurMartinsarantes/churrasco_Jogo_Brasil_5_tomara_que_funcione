-- Lock down Realtime broadcast/presence channel subscriptions.
-- postgres_changes subscriptions are not affected (they honor source-table RLS).
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "deny broadcast and presence" ON realtime.messages;
CREATE POLICY "deny broadcast and presence"
  ON realtime.messages
  AS RESTRICTIVE
  FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

-- Defense in depth: ensure non-admins can never insert/update/delete user_roles.
-- RLS already denies writes without an explicit policy, but make this explicit.
DROP POLICY IF EXISTS "deny self role escalation" ON public.user_roles;
CREATE POLICY "deny self role escalation"
  ON public.user_roles
  AS RESTRICTIVE
  FOR ALL
  TO authenticated, anon
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));