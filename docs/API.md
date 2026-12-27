# Backend API

The full reference lives with the server: [ReCircle_BE `docs/API.md`](https://github.com/jnuxvku/ReCircle_BE/blob/main/docs/API.md).

## How the app uses it

- `src/api/types.ts` lists every call the screens make.
- `src/api/http.ts` sends them to the server in `VITE_API_URL`.
- `src/api/local.ts` answers them from data kept in the browser when `VITE_API_URL` is not set (GitHub Pages, tests).

`local.ts` follows the server's rules. When a rule changes on the server, change it there too; `src/__tests__/local-api.test.ts` covers the shared rules.

There is no sign-up. The first call that needs an account creates an anonymous one and keeps its key in `localStorage` (`recircle.key`). The key is also the recovery code on the account screen (`/account`). Each device has a resident and a collector under one key; `X-Role` picks one.

The admin screen (`/admin`: AI review, sample posts, delete all) asks for the server's `ADMIN_PASSWORD` and keeps it until the tab closes. Data kept in the browser needs no password.
