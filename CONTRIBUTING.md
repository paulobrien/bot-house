# Contributing

Bug reports, ideas, documentation and code are welcome.

## Report a problem or suggest something

[Search the issues](https://github.com/paulobrien/bot-house/issues) first, then open one. For a problem, include what you did, what you expected, what happened, and your browser and device. If it is about a character, attach its file if you are happy for it to be public.

Issues are public. Leave out keys, private addresses and personal information, and check your screenshots.

Report security problems [privately](SECURITY.md).

## Before you write code

For anything bigger than a small fix, open an issue first so that you do not spend time on something that does not fit.

These things are unlikely to change:

- Character files hold only data, never code or links.
- The site has no accounts, server or tracking.
- Characters in the repo are invented. Please do not send ones that belong to somebody else.

## Make a change

1. Follow the [setup steps](README.md#develop).
2. Make the change, with a test where it protects behaviour.
3. Run `npm run check`, and `npm run test:e2e` if you changed the page or the room.
4. Update the README if people will notice the difference.
5. Open a pull request that says what changed and how you tested it.

By contributing, you agree that your work is released under the project's [licence](LICENSE).
