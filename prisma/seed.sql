-- Маълумоти санҷишӣ, дар ҳар компютер якхела. Иҷро: npm run db:local
-- Паролҳо: sanjish-2026. Танҳо барои базаи локалӣ, ба базаи интернетӣ намеравад.
-- Агар сатр аллакай бошад, он иваз намешавад.

INSERT INTO "Account" ("id", "username", "email", "passwordHash", "visibility", "birthDate", "createdAt")
SELECT v.id, v.username, v.username || '@example.test',
  '$argon2id$v=19$m=19456,t=2,p=1$1fjyED9kjoyLKf6RLjbqJA$jMd56qdETUqUB8rK/QwRRhwTW2UCqXrRsSMRRsENY9g',
  v.visibility::"Visibility", DATE '2000-01-01', TIMESTAMP '2026-12-24 08:00:00'
FROM (VALUES
  ('demo_ali', 'ali', 'PUBLIC'),
  ('demo_vali', 'vali', 'PUBLIC'),
  ('demo_madina', 'madina', 'PRIVATE')
) AS v (id, username, visibility)
ON CONFLICT DO NOTHING;

INSERT INTO "Profile" ("id", "accountId", "displayName", "bio", "language")
SELECT v.* FROM (VALUES
  ('demo_profile_ali', 'demo_ali', 'Алӣ', 'Профили кушода', 'tg'),
  ('demo_profile_vali', 'demo_vali', 'Валӣ', 'Профили кушода', 'ru'),
  ('demo_profile_madina', 'demo_madina', 'Мадина', 'Профили пӯшида', 'en')
) AS v (id, account, name, bio, language)
JOIN "Account" a ON a."id" = v.account
ON CONFLICT DO NOTHING;

-- Алӣ ва Валӣ якдигарро обунаанд, Валӣ ба Мадина дархост фиристодааст.
INSERT INTO "Follow" ("id", "followerId", "followingId", "status")
SELECT v.* FROM (VALUES
  ('demo_follow_1', 'demo_ali', 'demo_vali', 'ACCEPTED'),
  ('demo_follow_2', 'demo_vali', 'demo_ali', 'ACCEPTED'),
  ('demo_follow_3', 'demo_vali', 'demo_madina', 'PENDING')
) AS v (id, follower, following, status)
JOIN "Account" a ON a."id" = v.follower
JOIN "Account" b ON b."id" = v.following
ON CONFLICT DO NOTHING;

-- Омори обуначиён (011) ҳар обунаи қабулшударо як ҳодиса мешуморад.
INSERT INTO "FollowEvent" ("id", "followerId", "followingId", "gained", "createdAt")
SELECT f."id" || '_event', f."followerId", f."followingId", true, f."createdAt"
FROM "Follow" f
WHERE f."id" IN ('demo_follow_1', 'demo_follow_2') AND f."status" = 'ACCEPTED'
  AND NOT EXISTS (
    SELECT 1 FROM "FollowEvent" e
    WHERE e."followerId" = f."followerId" AND e."followingId" = f."followingId"
  )
ON CONFLICT DO NOTHING;

-- Оҳангҳои худи лоиҳа (017, ADR-0041). Файлҳо: client/public/library/.
INSERT INTO "Audio" ("id", "kind", "title", "file", "durationMs") VALUES
  ('library_sunrise', 'LIBRARY', 'Тулӯи офтоб', 'sunrise.m4a', 60000),
  ('library_rain', 'LIBRARY', 'Борон', 'rain.m4a', 60000),
  ('library_market', 'LIBRARY', 'Бозор', 'market.m4a', 60000),
  ('library_night', 'LIBRARY', 'Шаби ором', 'night.m4a', 60000),
  ('library_road', 'LIBRARY', 'Роҳи дур', 'road.m4a', 60000),
  ('library_garden', 'LIBRARY', 'Боғ', 'garden.m4a', 60000),
  ('library_coffee', 'LIBRARY', 'Қаҳваи субҳ', 'coffee.m4a', 24000),
  ('library_city', 'LIBRARY', 'Чароғҳои шаҳр', 'city.m4a', 23077),
  ('library_dance', 'LIBRARY', 'Рақси тобистон', 'dance.m4a', 23607)
ON CONFLICT DO NOTHING;
