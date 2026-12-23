-- Voices with an accent are no longer chosen for anybody. Where it is not known whose language is whose, voices are found again.
UPDATE "natural_voices" SET "casts" = coalesce((
	SELECT jsonb_object_agg(l.key, coalesce((
		SELECT jsonb_object_agg(r.key, r.value) FROM jsonb_each(l.value) r WHERE r.value->>'language' = l.key
	), '{}'::jsonb))
	FROM jsonb_each("casts") l
	WHERE NOT EXISTS (SELECT 1 FROM jsonb_each(l.value) r WHERE r.value->'language' IS NULL)
), '{}'::jsonb);
