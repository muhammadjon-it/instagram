# business · Ваҳоб

- **Вазифа:** 011 (`tz/tasks.md`), тавсиф: `specs/business.md`
- **Чӣ ҳаст:** Business ва омор
- **Саҳифаҳо дар `client/src/app/`:** `business`, `business/posts/[id]`; бахши `/settings/business`

| Файл                                       | Кор                                              |
| ------------------------------------------ | ------------------------------------------------ |
| `BusinessSection.tsx`, `UpgradeDialog.tsx` | навъи ҳисоб, чор қадами гузариш, таҳрир, бозгашт |
| `ContactFields.tsx`, `contact.ts`          | майдонҳои тамос, иҷозатҳо ва санҷиши онҳо        |
| `ContactDialog.tsx`                        | тамос барои бинандаи профил                      |
| `Dashboard.tsx`, `ContentList.tsx`         | панел ва рӯйхати мавод                           |
| `PostInsights.tsx`                         | омори як пост ё Reel                             |
| `Stats.tsx`, `Page.tsx`, `format.ts`       | катакчаҳои рақам, қолаби саҳифа, намуди рақам    |

Дархостҳо дар `api.ts`, матнҳо дар `messages.ts`. Сабти тамошо: `posts/useSeen.ts` ва `reels/useWatch.ts`.
