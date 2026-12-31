# Muse Room

A small 3D house in your browser, with a character living in it who works, wanders about, dances and sleeps. Your own AI assistant can design the character, from its own look or from pictures you give it, and the rooms, from photos of yours. You open the files it makes.

**Status:** in use, and still changing. There are no numbered releases yet. Try it at [museroom.modaco.com](https://museroom.modaco.com).

**Unofficial.** This project is not made, endorsed or supported by Meta. It was first made for the Muse assistant, but any assistant that can write a file should be able to make a character.

![A small 3D room seen from above, with a desk, bookcase, bed and plant. A round, woolly character called Jolly sits at the desk and looks round with a smile. A grey cat sleeps on the rug. Buttons along the bottom change what it does, the light and the music.](docs/images/muse-room.png)

## What it does

- **A character with a day of its own:** it sleeps from ten until six, and potters about the rest of the time. It waters the plant, has a drink, looks out of the window, reads in the armchair, fetches the cat to sit on its lap, nods off, or plays a driving game at the desk. From nine to five it also does some work there, and before and after that on a laptop. You can also ask it to work, sleep or dance.
- **Characters from your assistant:** copy a prompt, send it to your assistant, and open the file it gives you.
- **Your own rooms:** from one to three photos, your assistant can make a likeness of a room, or make one up. A home can have up to eight rooms, upstairs and down, with doors and stairs between them. The character walks from one to another, cooks breakfast, lunch and dinner if there is a cooker, eats them at the table, and has a bath if there is a bathroom. What it does on the toilet is blurred out.
- **The whole house at once:** look into every room together, like a doll's house with the front open.
- **Help to get it right:** the room checks each file, says in plain words what to fix, and saves a sheet of pictures for the assistant to compare with the original.
- **Light that follows your clock,** or stays at day, evening or night.
- **Windows with seasons,** which follow the date, or stay as you choose.
- **Things to click:** the lamp, curtains, globe, record player and cat.
- **A usual room to decorate:** walls, rug and picture, and a cat, a dog or neither.
- **Music** for dancing, made in the browser.
- **Nothing to sign in to:** your character, rooms and choices stay in your browser.

![Jolly eating a meal at a round kitchen table, sitting in an armchair with a grey cat asleep on its lap, and laughing at a desk with a game controller, in front of a driving game.](docs/images/day.png)

![A tabby cat, a spaniel and a wizard, each sitting in the armchair and typing on a laptop.](docs/images/characters.png)

Animals, people and invented creatures all work, as long as they can stand on two legs. The cat, dog and wizard above are in [`tests/characters`](tests/characters), so you can open them and change them.

![A house with its front open, on two floors. Upstairs are a tiled bathroom, a bedroom with flowered wallpaper, and a blue study where Jolly works at a desk. Downstairs are a green living room with a fire, a kitchen with a red fridge, and a hall with stairs and a dog. Buttons along the bottom choose the room, what Jolly does and the light.](docs/images/rooms.png)

This house comes with it, to try or to start from.

## Get started

You need a recent browser that can show 3D (WebGL 2), and an AI assistant if you want your own character.

1. Open [museroom.modaco.com](https://museroom.modaco.com). Jolly lives there at first.
2. Choose **Character**, then **Copy the prompt**. Send it to your assistant. Add pictures if the character should not be the assistant itself.
3. Save the file it makes, and choose **Open a file**. You can also drop the file on the page, or paste its text.
4. If the room lists things to fix, copy the list back to your assistant.
5. Choose **Save picture sheet** and send the picture to your assistant, so that it can improve the biggest differences.

If your assistant cannot open web pages, use **Copy it with the directions** in step 2.

### Make your own rooms

1. Choose **Room**, then **Your own rooms**. To see what is possible first, choose **Try a house**.
2. Choose **Copy the prompt**, and send it to your assistant with one to three photos of a room. One that shows a corner is best. The directions ask it to leave out people, papers and family photos.
3. Open the file it makes. If something does not fit or cannot be reached, the list says what to move. Copy that back to your assistant.
4. Choose **Save a picture of the rooms** and send it, so that your assistant can compare it with your photos.

It is a likeness, not a copy. Only two walls of each room are drawn, so some things have to move or be left out.

## Use

- **Drag** to turn the room, and scroll or pinch to zoom. On a keyboard, press Tab to reach the room, then use the arrow keys, + and −. Home puts it back.
- **Click the character** to say hello.
- **Room** has your own rooms, the season, and the things you can click. For the usual room it has the walls, rug, picture and cat too.
- **With more than one room,** choose where the character goes from the list beside **Room**, or click a door. **Whole house** shows them all, and so does zooming out as far as you can. Click the room it is in to go back to it, or another to send it there.
- **Pause** stops the drawing altogether. It starts paused if your device is set to reduce motion.
- **Save the character** gives you its file, to use on another device. **Go back to Jolly** removes it.

### Check a file without the room

With this repo set up as in [Develop](#develop):

```sh
npm run check-character -- tests/characters/cat.json
```

It prints where each part is, then `READY` or a list of what to fix. For rooms, it draws a plan of each one in text:

```sh
npm run check-rooms -- tests/homes/bedroom.json
```

The site also serves each of these as one file, `check-character.mjs` and `check-rooms.mjs`, which assistants that can run code are told to use. They need only Node.

## How it works

A character is a JSON file of shapes, colours and positions. It holds no code. Rooms are a second kind of file, which lists what stands where. The room adds the fur, light, movement and expressions with [Three.js](https://threejs.org).

The directions for assistants are written in [`src/room/directions.md`](src/room/directions.md). Those for rooms are in [`src/room/rooms.md`](src/room/rooms.md). The build adds the exact limits of every setting, taken from the code that checks them, and full examples.

The same room is a widget in [BotDeck](https://github.com/paulobrien/bot-deck), a self-hosted dashboard. Files work in both. The reasons for this and other choices are in [Decisions](docs/decisions.md).

## Privacy and data

The site is only files. There is no server code, account, cookie or tracking. Your character, rooms, choices and camera angle are kept in your browser's local storage, and are never sent anywhere. To delete them, clear the site's data in your browser.

As with any website, the company that hosts it can see visits. The site never asks for your photos. The prompt and any pictures go wherever you send them, so your assistant's own terms apply to those.

Files are treated as untrusted. They can only hold data in the expected form, up to a fixed size, and one that fails the checks does not replace the character or rooms you have.

## Develop

You need Node 24 and npm.

```sh
npm ci
npm run dev
```

Then open <http://localhost:5174>. Before you commit, run:

```sh
npm run check
```

That checks the formatting and code, runs the tests and builds the site. There are also tests in a real browser, which take longer:

```sh
npx playwright install chromium
npm run test:e2e
```

To use the Chrome you already have, skip the first line and set `PLAYWRIGHT_CHANNEL` to `chrome`.

## Deploy

`npm run build` puts the site in `dist`, and any host for static files will do. Pushing to `main` does not deploy it.

To host it on Cloudflare, sign in with `npx wrangler login`, then:

```sh
npm run deploy
```

This makes a Worker called `muse-room` in your account with only files in it. Wrangler prints its address. To use your own, add it to the Worker in Cloudflare under **Domains & Routes**.

`public/_headers` sets a strict content security policy. If you use another host, set the same headers there.

## Known limits

- Every character stands on two legs, so a cat or dog walks upright.
- Very wide characters can poke out of the blanket in bed, and very thick tails are hidden there.
- A tail bends only if its part has `tail` in its name. A file made before December 2026 may hide its tail when sitting. To see it, ask your assistant to remove `when` from the tail.
- Long robes need a second, shorter version for sitting. The directions explain how.
- Badges and logos can only be simplified, and words use one typeface.
- Each room has two walls and up to four windows, and is from 2 to 7 metres each way. Things that your assistant makes from simple shapes are only to look at.
- The seasons are those of the northern half of the world, unless you choose one.
- The things in the room can only be reached with a keyboard from the buttons under **Room**, not in the room itself.
- On phones, tablets and slow computers it draws less finely, to run smoothly and save the battery.
- The page is in English only.
- Tested in Chrome on Windows. Safari, Firefox, phones and screen readers have not been tested properly yet.

## Contributing

See [Contributing](CONTRIBUTING.md). [Open an issue](https://github.com/paulobrien/bot-house/issues) to ask for help or suggest something. Report security problems [privately](SECURITY.md).

## Licence and credits

[MIT](LICENSE). It includes Three.js, which has [its own notice](THIRD_PARTY_NOTICES.md). Characters that you make are yours. The licence does not give you rights to a character that belongs to someone else.
