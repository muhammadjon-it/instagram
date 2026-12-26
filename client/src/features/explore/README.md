# explore · Ваҳоб

- **Вазифа:** 012 (`tz/tasks.md`), тавсиф: `specs/explore.md`
- **Чӣ ҳаст:** Explore, тавсияи ҳисобҳо, Favorites, танзими мундариҷа, калимаҳои пинҳон
- **Саҳифаҳо дар `client/src/app/`:** `explore`, `explore/people`, `(info)/{about,help,privacy,terms}`; бахши `/settings/content`

| Файл                                    | Кор                                                  |
| --------------------------------------- | ---------------------------------------------------- |
| `ExploreGrid.tsx`                       | филтрҳо, шабака, кушодани пост                       |
| `Suggestions.tsx`                       | ҳисобҳои тавсияшуда: сатр, кортҳо, See All           |
| `RightPanel.tsx`, `InfoPage.tsx`        | панели рости Home; About, Help, Privacy, Terms       |
| `Favorites.tsx`                         | рӯйхати Favorites (`interactions/AccountPicker.tsx`) |
| `ContentSection.tsx`, `HiddenWords.tsx` | бахши Settings: рӯйхатҳо, Reset, калимаҳо            |
| `TopicPicker.tsx`                       | то 3 мавзӯъ дар Create Post ва Create Reel           |
| `QueryLink.tsx`                         | лента ё филтр дар суроға, бе дархости саҳифа         |

Дархостҳо дар `api.ts`, матнҳо дар `messages.ts`. Паёми «Баргардонидан»: `interactions/PostNote.tsx`. Шабака дохили `search/SearchPage.tsx` аст.
