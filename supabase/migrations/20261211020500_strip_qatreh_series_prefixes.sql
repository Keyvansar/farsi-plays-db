-- Strip Qatreh catalog series prefixes ("دیوار چهارم _ ", "جامانده _ ") using POSIX character classes
UPDATE public.farsi_editions
SET title_fa = btrim(regexp_replace(title_fa, '^(دیوار چهارم|جامانده)[[:space:]]*[_-][[:space:]]*', '')),
    collection_title = CASE
      WHEN collection_title IS NOT NULL THEN btrim(regexp_replace(collection_title, '^(دیوار چهارم|جامانده)[[:space:]]*[_-][[:space:]]*', ''))
      ELSE NULL
    END
WHERE title_fa LIKE 'دیوار چهارم%' OR title_fa LIKE 'جامانده%';

UPDATE public.books
SET title_fa = btrim(regexp_replace(title_fa, '^(دیوار چهارم|جامانده)[[:space:]]*[_-][[:space:]]*', ''))
WHERE title_fa LIKE 'دیوار چهارم%' OR title_fa LIKE 'جامانده%';
