
-- Enable RLS on all public tables
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_events ENABLE ROW LEVEL SECURITY;

-- Permissive policies (room-code session model has no Supabase Auth)
DROP POLICY IF EXISTS "open access rooms" ON public.rooms;
CREATE POLICY "open access rooms" ON public.rooms FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "open access participants" ON public.participants;
CREATE POLICY "open access participants" ON public.participants FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "open access predictions" ON public.predictions;
CREATE POLICY "open access predictions" ON public.predictions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "open access game_events" ON public.game_events;
CREATE POLICY "open access game_events" ON public.game_events FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Hide sensitive columns from API SELECT via column-level grants
REVOKE SELECT ON public.rooms FROM anon, authenticated;
GRANT SELECT (id, code, opponent, match_date, status, score_brazil, score_opponent, created_at) ON public.rooms TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.rooms TO anon, authenticated;

REVOKE SELECT ON public.participants FROM anon, authenticated;
GRANT SELECT (id, room_id, display_name, is_admin, created_at) ON public.participants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.participants TO anon, authenticated;

-- Server-side admin password verification (avoids exposing admin_password)
CREATE OR REPLACE FUNCTION public.verify_room_admin(_room_id uuid, _password text, _participant_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE ok boolean;
BEGIN
  SELECT admin_password = _password INTO ok FROM public.rooms WHERE id = _room_id;
  IF ok THEN
    UPDATE public.participants SET is_admin = true WHERE id = _participant_id AND room_id = _room_id;
    RETURN true;
  END IF;
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_room_admin(uuid, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_room_admin(uuid, text, uuid) TO anon, authenticated;
