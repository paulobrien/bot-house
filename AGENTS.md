# Muse Room

A static website with a 3D room and a character in it. People's own AI assistants write the character, and the rooms if they want their own, as JSON files. It is in use, with no numbered releases yet.

Profile: tool-or-game. The house standards are in the private `paulobrien/standards` repo. This file has what is specific to this project, and wins if they differ.

## Never break these

- **Files that people already have must keep working.** Do not rename or remove settings in `botdeck-character/1` or `botdeck-home/1`, or tighten a limit, without converting old files. For rooms, that includes the size of furniture and how much space it needs, because a room that fitted before must still fit. The names of the formats stay as they are.
- **A character or rooms file is untrusted data.** Everything goes through `readCharacter` or `readHome` first. Never run, fetch or insert anything from it as HTML.
- **Nothing leaves the browser.** No analytics, outside services or requests to other addresses. `public/_headers` enforces this, so do not loosen it.
- **Only invented characters in Git.** Jolly, Robin, the fox, the cat, the dog and the wizard are. Someone's own character, pictures or rooms are not. The rooms in `tests/homes` are made up, or from a photo or painting that anyone may use.
- No secrets, personal data or account ids in Git.

## How it fits together

- `index.html`, `src/main.js`, `src/style.css`: the page
- `src/room/scene`: the room, the character and its checks. It knows nothing about the page
- In that folder, `things.js` lists what can be in a room, `home.js` checks a rooms file, `plan.js` works out where to walk, and `stage.js` and `pieces.js` draw it. The first three draw nothing and have to stay quick, as BotDeck runs them on a server. `homes/usual.json` is the room that everyone starts with
- `src/room/directions.md` and `src/room/rooms.md`: what assistants are told. `directions.js` adds the limits and examples
- `src/prompt.md` and `src/prompt-rooms.md`: what people copy
- `src/check.js` and `src/check-rooms.js`: the checkers for the command line. `src/check-worker.js` runs the same checks on the page
- `vite.config.js`: also builds the directions, the two checkers and `notices.md`
- `tests`: Node tests, and Playwright tests in `tests/e2e`

## Keeping BotDeck the same

BotDeck's Room widget has an exact copy of `src/room`, in its `src/modules/room/muse-room`. This repo is the original. Never change the copy: BotDeck has a test that fails if anyone does.

After changing `src/room`:

1. Commit it here, and push.
2. In BotDeck, run `npm run room:update`. It takes the last commit from a `bot-house` or `muse-room` folder beside it, or from GitHub.
3. Test the widget there, and push that too.
4. Run `npm run check:botdeck` here. A workflow also runs it every day, and after each push that changes the room, when it waits up to 40 minutes for BotDeck. It fails if they are still different.

Use the same version of Three.js in both. `room:update` stops if they differ.

## Commands

```sh
npm ci             # install
npm run dev        # run locally, at http://localhost:5174
npm run check      # formatting, lint, tests and build
npm run test:e2e   # browser tests, which CI also runs
```

## Conventions

- British English in documentation and user-facing text.
- Keep the README accurate when behaviour changes, and its pictures up to date.
- A new setting or shape needs an entry in `directions.md`. A test checks this. A new kind of furniture is added to the directions by itself, but describe its own settings in `rooms.md`.
- The poses in `places.js` and `habits.js` are measured in the usual room. `home` in `things.js` says where the furniture is there, and `plan.js` moves them to where it is in other rooms.
- Messages from the checks are read by assistants. Say which part, what is wrong and what to do.
- Use the names in `src/tokens.css` for colours, type and spacing on the page.

## Ask first

- Deploying, publishing a release or making the repo public.
- Changing the format of character or rooms files, or adding a dependency.

## Known traps

- Nothing is drawn until `play` is first called, so that nobody sees Jolly before their own character. Set everything else before it.
- Pushing does not deploy the site. `npm run deploy` does. To deploy it to the public address, run `npm run deploy -- --domain museroom.modaco.com`, and ask first.
- Fur is slow without a graphics card. The browser tests use reduced motion, which starts the room paused.
