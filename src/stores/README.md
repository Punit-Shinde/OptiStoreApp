# App state

All state lives in Zustand, the same way as in AlphaMom. SQLite owns the records. The stores only hold what is on the screen.

| File               | Lives         | For                                                                      |
| ------------------ | ------------- | ------------------------------------------------------------------------ |
| `../lib/store.tsx` | App           | Products, contacts, bills, settings, login and the open page             |
| `resource.ts`      | Login or page | Anything read from the phone: loading, refreshing, success, empty, error |
| `useResource.ts`   | Page          | A resource for one page or sheet, and `useRead` to fill it               |
| `dues.ts`          | Login         | What customers and suppliers owe                                         |
| `useFields.ts`     | Page          | Forms, popups, filters and other view state                              |
| `useMutation.ts`   | Page          | Saves: one at a time, with a busy flag                                   |

- Use `useFields`, not `useState`. Only objects that never change, such as an `Animated.Value`, stay in `useState`.
- Name what a component uses: `useAppStore('products', 't')`. It then draws again only when those change.
- Data that depends on a choice, such as a period or a date, goes in `useOwnResource`. Data without a choice goes in a `sessionResource` at the top of a file.
- Only the latest read can show its result, so never copy a read into fields by hand.
- `resetSession()` runs on log out, sample data, clear all and restore.
