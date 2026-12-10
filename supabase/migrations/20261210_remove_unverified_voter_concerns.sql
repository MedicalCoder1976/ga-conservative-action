-- Remove the unsupported concern batch inserted without source records or citations.
-- Genuine user-submitted records use source_type = 'community_feedback' and are retained.
delete from public.voter_concerns
where created_at = '2026-11-13T20:54:45.235873+00:00'::timestamptz
  and source_type in ('polling', 'volunteer_report', 'admin_entry');
