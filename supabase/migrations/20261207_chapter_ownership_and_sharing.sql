-- ==============================================================================
-- Perfect Time 🌷 — Scalable Multi-Chapter Ownership & Cross-Chapter Sharing
-- Migration: 20261207_chapter_ownership_and_sharing.sql
-- Safe to run on top of 20261104_unified_sync_schema.sql & strict RLS.
-- NOTE: Backfills all existing Garden items into Chapter 1 ('birthday-2026')
--       without discarding or duplicating any record.
-- ==============================================================================

-- 1. Dynamic Chapters Table (supports Chapter 1, Chapter 2, Chapter 3..N unbounded)
CREATE TABLE IF NOT EXISTS public.chapters (
  id TEXT PRIMARY KEY,
  chapter_number INT NOT NULL CHECK (chapter_number >= 1),
  title TEXT NOT NULL,
  short_label TEXT NOT NULL,
  subtitle TEXT DEFAULT '' NOT NULL,
  occasion_label TEXT DEFAULT 'Moment' NOT NULL,
  event_date_label TEXT DEFAULT '' NOT NULL,
  environment_type TEXT DEFAULT 'night-garden' NOT NULL,
  accent_theme TEXT DEFAULT 'rose' NOT NULL,
  layout_mode TEXT DEFAULT 'curated-sections' NOT NULL,
  requires_manual_unlock BOOLEAN DEFAULT true NOT NULL,
  is_unlocked BOOLEAN DEFAULT false NOT NULL,
  config JSONB DEFAULT '{}'::jsonb NOT NULL,
  created_by TEXT REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Seed Chapter 1 & Chapter 2 safely
INSERT INTO public.chapters (
  id, chapter_number, title, short_label, subtitle, occasion_label,
  event_date_label, environment_type, accent_theme, layout_mode,
  requires_manual_unlock, is_unlocked
)
VALUES
  (
    'birthday-2026', 1, 'Birthday Sanctuary', '🎂 Birthday Sanctuary',
    'Celebrating your birthday, our favorite moments, and memories built together.',
    'Birthday Edition', 'Birthday Chapter', 'night-garden', 'rose', 'birthday-story',
    false, true
  ),
  (
    'december-linkup-2026', 2, 'Moonlit Shoreline', '🌙 Chapter 2',
    'A calm coastal sanctuary opened by hand whenever a real moment brings us together.',
    'Moonlit Shoreline', 'Chapter 2', 'moonlit-shoreline-3d', 'shoreline', 'shoreline-sanctuary',
    true, false
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Backfill Chapter Ownership Column Across Content Tables
-- All pre-existing content belongs cleanly to Chapter 1 ('birthday-2026').
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.notes SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.notes ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.notes ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.petal_notes
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.petal_notes SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.petal_notes ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.petal_notes ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.garden_memories
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.garden_memories SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.garden_memories ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.garden_memories ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.songs
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.songs SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.songs ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.songs ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.recommendations
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.recommendations SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.recommendations ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.recommendations ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.hangout_suggestions
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.hangout_suggestions SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.hangout_suggestions ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.hangout_suggestions ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.mood_entries
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.mood_entries SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.mood_entries ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.mood_entries ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.time_capsules
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE RESTRICT;
UPDATE public.time_capsules SET chapter_id = 'birthday-2026' WHERE chapter_id IS NULL;
ALTER TABLE public.time_capsules ALTER COLUMN chapter_id SET DEFAULT 'birthday-2026';
ALTER TABLE public.time_capsules ALTER COLUMN chapter_id SET NOT NULL;

ALTER TABLE public.question_responses
  ADD COLUMN IF NOT EXISTS chapter_id TEXT REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE SET NULL;

-- 3. Non-Duplicating Cross-Chapter Share References
CREATE TABLE IF NOT EXISTS public.chapter_shared_items (
  id TEXT PRIMARY KEY,
  chapter_id TEXT NOT NULL REFERENCES public.chapters(id) ON UPDATE CASCADE ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (
    entity_type IN ('memory', 'note', 'petal', 'song', 'recommendation', 'hangout', 'mood', 'capsule')
  ),
  entity_id TEXT NOT NULL,
  shared_by TEXT NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT uq_chapter_shared_item UNIQUE (chapter_id, entity_type, entity_id)
);

-- 4. Indexes for Fast Chapter-Scoped Queries
CREATE INDEX IF NOT EXISTS idx_chapters_number ON public.chapters (chapter_number);
CREATE INDEX IF NOT EXISTS idx_notes_chapter_created ON public.notes (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_petal_notes_chapter_created ON public.petal_notes (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_memories_chapter_created ON public.garden_memories (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_songs_chapter_created ON public.songs (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recommendations_chapter_created ON public.recommendations (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hangouts_chapter_created ON public.hangout_suggestions (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_moods_chapter_created ON public.mood_entries (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_capsules_chapter_created ON public.time_capsules (chapter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_items_chapter ON public.chapter_shared_items (chapter_id, entity_type);
CREATE INDEX IF NOT EXISTS idx_shared_items_entity ON public.chapter_shared_items (entity_type, entity_id);

-- 5. Preserve Strict Garden Member RLS Policies
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapter_shared_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chapters_member_select" ON public.chapters;
CREATE POLICY "chapters_member_select"
  ON public.chapters FOR SELECT
  TO authenticated
  USING (public.is_garden_member(auth.uid()));

DROP POLICY IF EXISTS "chapters_member_write" ON public.chapters;
CREATE POLICY "chapters_member_write"
  ON public.chapters FOR ALL
  TO authenticated
  USING (public.is_garden_member(auth.uid()))
  WITH CHECK (public.is_garden_member(auth.uid()));

DROP POLICY IF EXISTS "chapter_shared_items_member_all" ON public.chapter_shared_items;
CREATE POLICY "chapter_shared_items_member_all"
  ON public.chapter_shared_items FOR ALL
  TO authenticated
  USING (public.is_garden_member(auth.uid()))
  WITH CHECK (public.is_garden_member(auth.uid()) AND shared_by = auth.uid()::text);

-- ==============================================================================
-- ROLLBACK REFERENCE (Run manually ONLY if reverting chapter schema changes):
--   DROP TABLE IF EXISTS public.chapter_shared_items;
--   ALTER TABLE public.question_responses DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.time_capsules DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.mood_entries DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.hangout_suggestions DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.recommendations DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.songs DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.garden_memories DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.petal_notes DROP COLUMN IF EXISTS chapter_id;
--   ALTER TABLE public.notes DROP COLUMN IF EXISTS chapter_id;
--   DROP TABLE IF EXISTS public.chapters;
-- ==============================================================================

