# direct · Ваҳоб

- **Вазифа:** 009, 013 (`tz/tasks.md`)
- **Чӣ ҳаст:** чатҳо, паёмҳо, Share. Тавсиф: `specs/direct.md`, `specs/sharing.md`
- **Саҳифаҳо дар `client/src/app/`:** `direct`, `direct/requests`, `direct/archived`, `direct/t/[id]`

| Файл                                    | Чист                                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `live.ts`                               | Пайвасти зинда (Socket.IO), як барои тамоми барнома: `useLive()` дар `AppShell`                                                   |
| `api.ts`                                | Навъҳо, дархостҳо, ҳамҷояшавии паёмҳо, `syncChat` баъди қатъи шабака                                                              |
| `outbox.ts`                             | Навбати фиристодан: Sending, Failed, такрор бо ҳамон калид, боркунии файл                                                         |
| `ChatList`, `ChatView`, `ChatInfo`      | Рӯйхат, чат, тафсилот                                                                                                             |
| `MessageList`, `MessageRow`, `Composer` | Паёмҳо, амалҳои онҳо, майдони навиштан                                                                                            |
| `Recorder`, `VoicePlayer`               | Сабт ва шунидани овоз                                                                                                             |
| `ChatOptions`, `Scheduled`, `translate`, `SeenDialog` | Маҳкам, Mute, бойгонӣ, мавзӯъ; паёми ба вақт мондашуда; тарҷума; «кӣ дидааст». Матнҳо дар `extraMessages.ts` |
| `SharePanel`                            | `<SharePanel card={{ kind, id }} path onClose>`: барои навъи нав `kind`-ро дар сервер илова кунед (`server/src/services/card.js`) |

Компонентҳо, hook-ҳо ва дархостҳои ин қисм дар ҳамин папка. Матнҳо дар `messages.ts`.
