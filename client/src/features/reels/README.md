# reels · Муҳаммадҷон (010-ро Ваҳоб сохт)

- **Вазифа:** 010 (`tz/tasks.md`)
- **Чӣ ҳаст:** плеер, Create Reel, садо, таърихи тамошо
- **Саҳифаҳо дар `client/src/app/`:** `reels`, `reels/[id]`, `audio/[id]`, `saved/audio`

`ReelsScreen.tsx` суроға ва бахш, `ReelsPlayer.tsx` рӯйхат ва клавиатура, `ReelSlide.tsx` як Reel, `ReelVideo.tsx` видео ва ангушт, `useWatch.ts` тамошо. `ReelGrid.tsx` шабакаи муқоваҳо барои профил, садо ва таърих.

`create/`: `reelStore.ts` ҳолат ва қадамҳо, `saveReel.ts` боргузорӣ ва нашр, `CreateReel.tsx` равзана (дар `AppShell`). Аз ҷойи дигар: `openReelCreate({ audio?, remixOf? })`, `openReel(id)` барои Draft.

Рафтор: `specs/reels.md`. Дархостҳо дар `api.ts`. Матнҳо дар `messages.ts`.
