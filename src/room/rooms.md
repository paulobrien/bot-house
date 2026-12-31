# How to make a rooms file

You are going to make the rooms that a small character lives in, as one JSON file. They can be a likeness of your owner's real rooms, from photos, or rooms that you make up together. A likeness should be one that a person who knows the room would recognise. It is in a small, soft, toy-like style, and is not a survey.

You need only the photos, if there are any, and this page. Do not send the photos to any other service. The file is only data. Do not put code, web addresses or comments in it.

## What it is

The room is seen from above one corner, like a doll's house with two sides taken off. You see the **back wall** (on the right of the picture) and the **left wall**, which meet in the far corner. Nothing can hang on the other two sides, because they are not drawn. Somebody small lives there. It is about 1.2 m tall, and walks about, works, reads, cooks, waters the plants and sleeps.

## 1. Look before you write

Go through the photos and write these down for yourself. With no photos, agree the size, the colours and the main pieces with your owner instead.

1. **The two walls to keep.** Choose the two walls that meet in a corner and have the most on them: usually the window, the bed's headboard, the desk or the bookcase. If you can see a corner of the room, the wall on the left of that corner is the left wall and the wall on its right is the back wall, even if the photo faces one of them squarely. If you can see no corner, the wall you face is the back wall. **Do not mirror the room.**
2. **The size.** Use what you know: a door is about 2 m high, a single bed 0.9 by 2 m, a double bed 1.4 to 1.6 by 2 m, a desk 0.75 m high, a kitchen unit 0.6 m deep. Most rooms are 3 to 6 m each way. A bathroom is often about 2 by 2.5 m. The room may be 2 to 7 m each way, so make a larger one 7 m.
3. **The five things that make it this room.** The colour of the walls, a big rug, a yellow chair, the odd lamp. Get those right first. Leave out clutter, cables and anything smaller than a mug.
4. **The colours.** Name each as it would be in plain daylight, as `#rrggbb`. Photos are often too yellow or too dark, so correct for that. The room adds its own light and shade.

Furniture that stands against a wall you are not keeping still goes in the room: put it at that side with its back to the edge, if it is low (under 1.2 m). If it is tall it would hide the room, so move it to one of the two walls or leave it out, and tell your owner which. Move the best pictures from the walls you drop to the ones you keep.

**Leave out people, faces, names, papers, letters, screens with anything on them, and family photos.** For a personal picture on a wall, use a `picture` with a `pattern` of `blocks` or `plain` in similar colours.

## 2. Write the file

```json
{
  "format": "botdeck-home/1",
  "rooms": [
    {
      "name": "Bedroom",
      "size": [4.5, 4],
      "walls": { "colour": "#c7cfd6", "left": "#9d8199" },
      "floor": { "kind": "boards", "colour": "#d9c4a3" },
      "things": [
        { "is": "window", "wall": "back", "at": [2.4, 1.75], "wide": 1.5, "curtains": "#e3b65f" },
        { "is": "bed", "at": [1.05, 2.2], "turn": 90, "wide": 1.5, "colour": "#5f7f73" },
        { "is": "drawers", "at": [3.9, 0.3], "wide": 0.9 },
        { "is": "table-lamp", "on": "drawers", "at": [0.2, 0] },
        { "is": "armchair", "at": [3.6, 2.2], "turn": -30, "colour": "#d49a45" }
      ]
    }
  ]
}
```

- Everything is in metres. `size` is `[wide, deep]`: along the back wall, then out from it.
- `at` for things on the floor is the **middle** of the thing: `[from the left wall, from the back wall]`.
- `turn` is in degrees. At `0` its back is to the back wall. At `90` its back is to the left wall. At `-90` its back is to the right side, and at `180` to the front. So something 0.5 m deep against the left wall is at `[0.27, …]` with `"turn": 90`.
- `wide` is always side to side as you face the thing, and `deep` is front to back, whichever way it is turned.
- On a wall, give `"wall": "back"` or `"left"`, and `at` as `[along the wall from the far corner, height of its middle]`. The walls are 3.1 m high. Eye level is about 1.6 m. A door's height is ignored.
- `on` puts a small thing on something **earlier in the list**. Its `at` is then `[to the right, forwards]` from the middle of that thing, as you face it, and turns with it. Two things on one table each need an `at`, or they are in the same place. If there are two of the same, give each its own `id`.
- Leave at least 0.7 m to walk through and in front of a door. Leave 0.8 m clear at one side of the bed, and in front of a bookcase or cooker, or of whatever a kettle stands on. Leave 0.5 m clear in front of a fridge, washing machine or wardrobe, so that its door could open. Leave 0.8 m in front of a sofa or armchair too. With a low table there, 0.3 m is enough if there is 0.7 m clear beside a front corner, or in front of one end of the sofa. Leave 1.4 m clear in front of a desk, where its chair goes.
- It eats at a `chair` that faces a `table` 0.5 m high or more, with the front of the chair within 0.3 m of the table. Leave 0.9 m clear at one side of the chair, to get on to it, and 0.3 m behind it, to pull it out.
- It also has to be able to walk up to a basin, a toilet, a bath, a side table, a cat or dog, and a plant 0.8 m high or more. A pet or a chair may not be under a table.
- If there are two of something, such as two beds, it uses the first. It still has to be able to get to the other.
- It needs somewhere to work: a desk, an armchair, a sofa, or a `chair` with 0.8 m clear in front of it.

### Several rooms, and upstairs

A home can have several rooms, and its owner can look into all of them at once, like a doll's house with the front open. In that view the rooms on a level stand side by side in the order of the file, from left to right, with their back walls in line. So put them in that order, make those next to each other the same depth, and make each level about as wide in all as the one below it.

- `"level"` says which floor a room is on: `0` is the ground floor, `1` is upstairs, `2` is above that and `-1` is a cellar. Leave it out for the ground floor.
- Between two rooms on the same level, give **each** a `door` with `"to"` and the name of the other. For the room on its left, put it on the left wall. For the room on its right, put it near the right end of the back wall. A door with no `"to"` is only for show. `"open": true` makes it a doorway with no door in it.
- Between a room and one a level up, give **each** `stairs` with `"to"` and the name of the other. They go up in the lower room, and down through a hole in the floor of the upper one, which the file works out from the levels. It steps on at their front and goes towards their back. So stairs up along the back wall to the left have `"turn": 90`, and their middle is half their depth from the left wall. Leave 0.7 m clear in front of them, keep rugs off the ones that go down, and put nothing under the ones that go up.
- Every room has to be reached by doors and stairs from the first one.

## 3. What there is

The first size is what you get if you give none. Those in brackets can be changed, from the least to the most.

{things}

- `floor.kind` is `boards`, `herringbone`, `tiles`, `carpet` or `plain`.
- `walls`: `"pattern"` puts paper, bricks, tiles or boards on them: {papers}. `colour` is its main colour, and `"second"` the other one, such as that of the flowers or of the lines between tiles. `"only": "back"` or `"left"` puts it on one wall, and leaves the other painted.
- `colour` changes the main colour of a thing: the cloth of a chair, the cover of a bed, the pot of a plant, the stand of a lamp, the shade of a pendant, the coat of a cat or dog. It paints all of a bookcase, drawers, wardrobe, cupboard or cot, so give those `colour` or `wood` and not both. These have none, and refuse it: {no colour}.
- `wood` changes the wood, to `oak`, `walnut` or a colour. Only these have some: {wood}.
- `rug`: `pattern` is `rings`, `stripes`, `checks`, `stars` or `plain`. Only `plain` takes a `colour`. `"square": true` gives it corners.
- `picture`: `pattern` is `sunset`, `mountains`, `moon`, `flowers`, `blocks` or `plain`. Only the last two take a `colour`.
- `table`: `"round": true`, with `wide` and no `deep`. `counter`: `"sink": true`. `window`: `"curtains"` is a colour, or `false` for none. `"blind"` is a colour, for a roller blind in place of curtains. Curtains need 0.45 m of wall at each side, so use a blind near a corner or a wardrobe.
- `bed`, `bunk-bed`, `cot`: `sheets` is the colour of the sheet and pillows. `window`: `wood` is the colour of its frame.
- `picture`, `mirror`, `door`: `wood` is the colour of the frame.
- `cat`, `dog`: `colour` is the coat, and `second` the paws, chest or muzzle. With a cat and an armchair or sofa in the same room, it sits with the cat on its lap. `fireplace`: `"lit": false` for no fire.
- `tv`: with `"wall"` it hangs, and `at` is then measured as for a picture. Leave out `turn` and `on`.
- A room can have up to 4 windows. The sun comes in through the wall with the largest one. Windows less than 1 m apart on one wall share a pair of curtains, in the colour of the largest. Use one `window` for panes in a single frame.

### Things of its own

For whatever makes this room itself and is not in the list, such as a piano, a towel rail or a fish tank, use `made`. It is built of up to 40 simple shapes:

```json
{
  "is": "made",
  "id": "piano",
  "at": [1.5, 0.42],
  "parts": [
    { "shape": "box", "size": [1.4, 1.1, 0.5], "at": [0, 0.55, -0.05], "colour": "#2b2320" },
    { "shape": "box", "size": [1.3, 0.05, 0.22], "at": [0, 0.68, 0.28], "colour": "#fffaf0" }
  ]
}
```

- `shape` is `box`, `soft` (a cushion), `round` (a cylinder), `ball` or `cone`.
- `size` is `[wide, high, deep]`, and `at` is the middle of the shape: `[to the right, up from the floor, forwards]`.
- Each side of a shape is from 0.005 to 3 m, and each number of its `at` is from -3 to 3. Use two for anything longer.
- `turn` is three angles in degrees. `"glows": true` is for flames and lamps, and `"shiny": true` for metal and glass.

Build it evenly round its middle, because it takes up as much floor behind and beside that as its furthest shape does. Try first with something in the list in the right size and colour. A `made` thing is only to look at. It stands on the floor, or `on` something. One that is no more than 5 cm high can be walked on, but for a mat a `rug` is better.

To hang it, give it `"wall"`, and `at` as `[along the wall, height]`. Its parts are then measured from that point: to the right, up, and **out from the wall**, up to 1 m. So a towel rail 5 cm out has parts at `[0, 0, 0.05]`, and what hangs below the point has an `up` of less than 0.

## 4. Check it, and look

{check}

Is each thing on the correct side of its neighbours? Draw the room from above as a small plan in text, from your numbers, and compare that with the photo.

{compare} Put it beside the photo and ask yourself:

1. Would someone who knows the room name it at once?
2. Is anything mirrored, or facing the wrong way?
3. Are the wall, floor and largest pieces the right colours next to each other?
4. Is anything important missing, or much too large or small?

Change what is wrong, and look again. Two or three rounds is usual. Then tell your owner what you left out or moved, and why.
