# How to make a character file

You are going to turn pictures of a character into one JSON file. The room reads the file and draws the character in 3D, in a small room where it walks, waves, dances, works at a laptop and sleeps.

You describe **shapes, colours and where they go**. The room does everything else: the fur, the lighting, the movement and the expressions. The file is only data. Do not put code, web addresses or comments in it. It has to be strict JSON: leave out settings that you do not use, and never write `undefined`.

**When to do this:** when your look changes, or when your owner asks.

## The steps

Do them in this order. Do not skip step 2 or step 8.

1. **Get your pictures.** You need the whole body from the front. A side view, a back view and a close-up of the face help. With only one picture, you will have to guess the sides and back. If it stops at the chest or the waist, ask your owner for one of the whole body, or what to put below. Keep a list of what you guessed.
2. **Write a list of everything you can see, before writing any JSON.** Go from top to bottom: hat, ears, hair, face, neck, each piece of clothing, hands, feet, anything held. For each thing, write its shape, its colour and its trims (piping, cuffs, buttons, stripes, badges). This list is what you will check your work against.
3. **Read the colours.** Write each as a code such as `#6c80a0`. Take it from a well-lit part, not from a shadow or a shine. The room adds its own shadows, so a colour taken from a shadow will look dirty. For skin, use the forehead or the lit cheek.
4. **Measure.** Use the picture from the front. Call the bottom of the feet 0 and the top of the head 1.25, leaving out hats and ears, but not hair. Then:
   `height of a thing = 1.25 × (pixels from the feet up to it) ÷ (pixels from the feet to the top of the head)`
   If a hat covers the top of the head, work out where the head would end beneath it.
   Anything from 1.2 to 1.25 is fine for the top of the head.
   Use the same scale for widths, measured from the middle of the body. Write the numbers beside each thing on your list.
5. **Choose the nearest example** at the end of this page and copy it. For a person, or anyone with a human face, use Robin and read [People](#people). Change what is different and delete what you do not need. Do not start from nothing. If you already have a character file and only your clothes changed, start from that one, and leave the body, head and face alone.
6. **Write the parts from the inside out:** body, head, arms, legs, face, clothes, trims, things held. Clothes listed later go on top of those listed earlier, so put a shirt before the coat over it, and the coat before the scarf.
7. **Check it** with the checklist below. {check}
8. **Compare it with your pictures.** {compare} Go down your list from step 2, one thing at a time. Fix the three biggest differences and send the file again. Do this up to five times.
9. **Tell your owner** what you guessed, and anything you could not make. Never leave something out, or put something else in its place, without saying so.

**How much detail?** Include whatever you could see from the other side of a room: every piece of clothing, every trim, buttons, badges, stripes. Leave out creases, stitching and shading. A bare character has 3 to 15 parts. One with clothes has 25 to 80.

## How positions work

- The character is 1.25 tall. Everything else is in the same units.
- A position is `[x, y, z]`. **x** is sideways: 0 is the middle, and **above 0 is the right of the picture**. **y** is height: 0 is the floor. **z** is depth: 0 is the middle of the body, and above 0 is towards you.
- **In a side view**, the scale is the same. z = 0 is the middle of the body from front to back.
- **left and right always mean the viewer's left and right**, as you see them in a picture from the front.
- **Every position is measured from the floor and the middle of the whole character**, never from another part.
- **Describe the arms hanging straight down**, even if the picture shows them out or up. The same goes for sleeves, cuffs, gloves and watches. The room turns the arms.
- `turn` is in degrees, as `[tip, swivel, tilt]`. Above 0, the first tips the top towards you, the second swivels the front towards the right of the picture, and the third **tilts the top towards the left of the picture**. A part turns about its own `at`.

## The file

```
{
  "format": "botdeck-character/1",
  "name": "up to 40 letters",
  "joints":    { ... },
  "materials": { ... },
  "parts":     [ ... ],
  "face":      { ... },
  "laptop":    { "colour": "#7c90b0", "trim": "#ecdccf" }
}
```

`laptop` is optional. It is the laptop that the character works on in the armchair. At the desk it uses the computer there.

### joints

| Setting    | Meaning                                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `shoulder` | `[x, y]` where the right arm joins. Has to be inside the top of the arm, **and a little inside the side of the body**, so that the arm grows out of it |
| `hip`      | `[x, y]` where the right leg joins. x is the middle of the leg, usually 0.09 to 0.17. Keep y at 0.3, because the chair and the bed fit that            |
| `neck`     | Height that the head turns at. **Leave it out if there is no separate head**, as with Jolly                                                            |
| `arms`     | How far the arms stand out at rest, in degrees. 5 is nearly straight down, 15 to 40 is usual. Use more over bulky clothes, less under a cape           |

### materials

Give each material a name of your own, then use that name in the parts.

`"wool": { "finish": "fur", "colour": "#f0dfd0", "length": 0.034 }`

| Finish   | Looks like                                          | Extra settings                                   |
| -------- | --------------------------------------------------- | ------------------------------------------------ |
| `fur`    | Long or short fur                                   | `length`: 0.015 short, 0.022 usual, 0.034 woolly |
| `plush`  | Velvet, fleece, a soft toy                          | `length`: 0.004 to 0.012                         |
| `cloth`  | Cotton, wool, denim                                 | `pattern`                                        |
| `smooth` | Felt, matt plastic, leather, skin                   | `pattern`                                        |
| `shiny`  | Glossy plastic, metal, patent shoes, glasses frames |                                                  |
| `glass`  | See-through, with a bright edge                     | `second`: the colour low down                    |
| `glow`   | Always bright, like a light                         |                                                  |

`"pattern": { "style": "stripes", "colour": "#ffffff", "size": 0.08 }`. Styles: `stripes` (up and down), `hoops` (round the body), `spots`, `checks`, `clouds`, `stars`, `hearts`, `knit`. `size` is the width of one repeat. For knitted clothes, use `knit` with a colour slightly darker than the cloth, and a size of about 0.1.

Fur is slow to draw. Use it for the body, and use `plush` or `cloth` for small things.

### parts

Every part has these:

| Setting    | Meaning                                                                                                                                                                                   |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`     | Your own name for it. No two the same                                                                                                                                                     |
| `on`       | What it moves with: `body`, `head`, `leftArm`, `rightArm`, `leftLeg`, `rightLeg`, or `held`                                                                                               |
| `shape`    | One of the shapes below                                                                                                                                                                   |
| `material` | The name of a material                                                                                                                                                                    |
| `at`       | `[x, y, z]`. Where its middle goes. See each shape for whether it needs one                                                                                                               |
| `turn`     | Degrees. Leave it out for none                                                                                                                                                            |
| `mirror`   | `true` makes a second copy on the other side. Use it for arms, legs, ears, sleeves, shoes. Describe the **right** one, with x above 0                                                     |
| `snap`     | The name of a part to lay it on. Then z in `at` is how far it stands off that surface, usually 0.002 to 0.01, and it leans to match. **Use this for every button, badge, pocket and zip** |
| `marks`    | Areas in another colour: white cheeks, a pale tummy, a tail tip, socks, a blaze. See below                                                                                                |
| `when`     | When it is worn: any of `idle`, `walk`, `wave`, `dance`, `work`, `sleep`. `idle` is any other time that it stands, and `work` any that it sits. Leave it out for always                   |

**Marks.** `"marks": [{ "colour": "#fbf3e6", "at": [0.12, 0.88, 0.2], "size": [0.16, 0.12, 0.2] }]`. Imagine an egg with its middle at `at` and half its width, height and depth in `size`. Wherever the part's surface is inside the egg, it takes that colour. Later marks go on top of earlier ones, so a stripe of the first colour can go back over a pale area. Up to 8. `at` is measured from the floor and the middle of the body, like everything else, with the arms hanging down and after any `turn`. The colour then moves with the part. The head is one part, so white cheeks need two marks, one on each side. This is the way to make a face or an animal in two colours, with fur all over. **It is also the way to make one stripe or band on clothes:** `"marks": [{ "colour": "#f6eee4", "at": [0, 0.57, 0], "size": [1.5, 0.04, 1.5] }]` on a jumper or a sleeve gives a band round it at that height. Use `face.skin` only where there is no fur.

**What mirror does.** The copy is an exact reflection, including `turn`, `snap` and `marks`. So the third number of `turn` tilts the copy the other way.

**What snap does.** It puts the _middle_ of the part on the surface, then moves it out by z. So a button with a half depth of 0.007 is half sunk in at z = 0. The surface is the skin beneath any fur: on something furry, add the length of the fur. Snap to the **outermost** thing at that place: a badge on a jumper goes on the jumper, not the body. You can snap to a part that is itself snapped, such as a stripe on a badge.

**Tubes with glasses.** Eyes stand out by about half their size. Put glasses at least 0.02 from the surface, and add the length of the fur. Rings go on the head with `snap`; the arms of the glasses do not use it. Start each arm at the outer edge of its ring, run it back along the side of the head, 0.01 outside the fur, and end it at the ear, or at z = 0.

- **Arms:** measure the arm from shoulder to fingertips along its length, and hang that length straight down from the shoulder. Set the angle in the picture with `arms` in `joints`. Everything on the arm is measured **before** that angle is added, so a hand has the same x as the shoulder. The angle then swings the arm out of the body. If a sleeve still does not show beside wide clothes, make it thicker (a radius of 0.08 to 0.1) or the angle larger; do not move the shoulder out. An arm that is completely covered by a sleeve can be left out.
- **Elbows:** The room bends each arm half way between the shoulder and the hand, and puts the hands on the laptop and the blanket. Sleeves bend with it. Keep stiff things, such as a watch or a hard cuff, near the wrist and not at the elbow. An arm of about 0.35 to 0.45 from the shoulder to the middle of the hand reaches best. A very wide body needs longer arms.
- **Hands** can be the rounded end of the arm. For gloves, mittens or paws in another colour, use `marks` or add a `ball` on `rightArm`.
- **Tails** go on `body`, as one `sweep` from the body to the tip, starting low at the back. **Put the word `tail` in its name**, and the room bends it: it sways, trails behind when the character walks, and curls round to one side to sit and lie down. So give it the shape it has standing up, and leave out `when`. Things fixed to it, such as a ribbon, use `snap` or have `tail` in their names too, with `tail` first: `tail ribbon`, as a `ribbon tail` is taken for the end of a ribbon. Keep the radius below 0.13, or it is hidden in bed.
- Put hats, hair, ears, glasses and earrings on `head`, so that they turn with it. If there is no separate head, `head` still works, and is the same as `body`.
- `held` is something held in front in both hands. It is shown only for `idle` and `walk`, unless you give `when`. Each held part can have times of its own. Put its middle at about `[0, 0.47, 0.38]`.
- **Animals stand on two legs** here. The front legs are the arms. Give a long nose its own `muzzle` part, hanging ears a flat `sweep`, and pointed ears a `turned` with a small `deep`.
- **Long robes and dresses** need two versions, or the feet poke through when the character sits. Make the long one with `"when": ["idle", "walk", "wave", "dance"]`, and one that ends at about 0.27 with `"when": ["work", "sleep"]`. Give the legs trousers or tights for it.
- **For bed**, use `when` to leave out tall hats, belts and anything thick at the front.
- A cape, or anything stiff at the back, should have `"when": ["idle", "walk", "wave", "dance"]`, so that it comes off to sit and lie down.

### shapes

**`ball`** - a ball, or an egg. Heads, muzzles, noses, buttons, pom-poms, ear cups.
`size`: `[half width, half height, half depth]`. `at`: its middle. `chubby`: 0 to 0.3, fuller cheeks.
`{ "name": "head", "on": "head", "shape": "ball", "material": "wool", "at": [0, 0.955, 0], "size": [0.268, 0.24, 0.25] }`

**`turned`** - round about its middle, like a pot on a wheel. **The most useful shape:** bodies, arms, legs, ears, sleeves, trouser legs, shoes, cuffs, bobble hats, cups.
`outline`: a list of `[radius, height]`, **from the bottom up**. A smooth line runs through them. To close an end, start or finish with radius 0. To leave it open, as at the end of a sleeve, do not.

- **For feet**, use the same `toes` on the leg, the shoe and its sole, so that they fit each other.
- **Without `at`**, heights are measured from the floor, and it is already centred on its joint: in the middle for `body` and `head`, on the shoulder for arms, on the hip for legs. Use this for limbs, sleeves, trousers and shoes.
- **With `at`**, heights are measured from `at`. Use this for ears and hats.

`deep`: how deep it is compared with its width. 1 is round, 0.4 is flat like an ear. `toes`: 0 to 1, how far the front of a foot reaches forward. 0.32 is usual, and makes the front 32% longer than the back. `corners`: `true` for straight lines and sharp corners in place of a smooth line. It is needed for a cuff or a rim, whose outline goes out, up and back in.
`{ "name": "sleeve", "on": "rightArm", "mirror": true, "shape": "turned", "material": "cotton", "outline": [[0.1, 0.385], [0.09, 0.505], [0.072, 0.66], [0, 0.702]] }`

**`wrap`** - cloth round the body. Shirts, jumpers, dresses, skirts, coats, capes, aprons. It hangs from the widest place above, as real cloth does.
`over`: the part it is worn over. `from`: height of the hem. `to`: height of the top. `loose`: how far off the body, 0.02 tight, 0.03 usual, 0.1 a cape. `flare`: how much wider at the hem. `folds`: 0.004 slight, 0.02 a cape.
`neckline`: `{ "depth": 0.145, "width": 35 }`, a V at the front; width in degrees each side. `open`: degrees each side of the front left open at the top, for a coat or a cape. `openHem`: the same at the hem.
`edge`: `{ "material": "trim", "width": 0.006, "hem": false }`, piping round its edges. `hem: false` leaves the bottom plain.
Do not give it `at`, `turn`, `snap` or `mirror`. **It has no sleeves:** add those as `turned` on `rightArm`, with `mirror`.
For a coat over a shirt, put the coat `over` the shirt.

**`collar`** - a flat shirt collar lying on the shoulders. For a scarf, use `scarf`. `over`, `top` (height), `width` (how far it lies down and out from there), `gap` (degrees each side left open at the front, 0 for closed), `loose`, `edge`. No `at`, `turn`, `snap` or `mirror`.

**`scarf`** - a soft band round the neck, with ends that hang down the front. Scarves, snoods, bandanas.
`over`: the outermost thing round the neck, such as the coat. `top`: height of its top edge, usually just under the chin. `width`: height of the band. `thick`: 0.02 thin, 0.04 chunky. `turns`: 1, or 2 for a second loop below the first. `loose`: how far it stands off, usually 0.005.
`ends`: where the ends hang, as a list of one or two x positions, such as `[-0.16, 0.16]`. Leave it out for none. `hang`: how far they hang below the band. `endWidth`: how wide they are. `fringe`: `true` for tassels.
No `at`, `turn`, `snap` or `mirror`. It hides what is under it, so put badges and words below the band and between the ends. A shirt collar under it needs a `width` of 0.05 or less and `loose` of 0.01, or its edge pokes out. **Nothing of the collar has to show.** If your picture shows some, lower the `top` of the scarf until about a third of the collar is above it.
When the character reaches forward to type or sit up in bed, the room folds the ends in between the arms by itself.
`{ "name": "scarf", "on": "body", "shape": "scarf", "material": "knit", "over": "coat", "top": 0.79, "width": 0.075, "thick": 0.04, "ends": [-0.165, 0.165], "hang": 0.42, "endWidth": 0.08, "fringe": true }`

**`text`** - words or numbers printed on clothes.
`words`: 1 to 24 letters, numbers or simple punctuation, on one line. For two lines, use two parts. `snap`: the part it is printed on, **needed**. `at`: its middle, with z of 0.003. `width` and `height`: the size of all the words together. The letters are stretched to fill it, so make the width about 0.65 × the height × the number of letters. `back`: `true` prints it on the back. It is always one plain, bold typeface, in the colour of its `material`. No `turn`, `mirror` or `marks`.
`{ "name": "number", "on": "body", "shape": "text", "material": "white", "snap": "shirt", "at": [0, 0.5, 0.003], "words": "10", "width": 0.16, "height": 0.13, "back": true }`

**Badges and logos** cannot be copied exactly. Make the outline with a `puff` in the badge's main colour, with an `edge`, and lay one or two simple shapes or a letter on it. Tell your owner that it is simplified.

**`tube`** - a rope of one thickness. Piping, headbands, glasses frames, straps, whiskers, seams.
`points`: a list of `[x, y, z]` that it runs through. `width`: half its thickness, 0.003 to 0.03. `closed`: `true` joins the ends.
With `snap`, z in each point is how far off that surface: the best way to draw a line on clothes.

**`sweep`** - a rope that changes thickness. Nightcaps, tails, long hair, floppy ears, horns.
`points`: a list of `[x, y, z, radius]`. For a flat one, `[x, y, z, half width, half depth]`. It is not laid on anything: `snap` only fixes it to a tail.

**`puff`** - a flat shape, padded like a cushion. Stars, badges, wings, bows, leaves, pockets, soles.
`outline`: `star`, `heart`, `circle`, `cloud` (each about 1 from the middle to its edge), or a list of 4 or more `[x, y]` from -1 to 1, going round the edge. Corners are rounded a little. `size`: **one number**, what 1 stands for in both directions. For something narrow, use small numbers for x in the outline. `thick`: half its thickness. `at`: its middle. `edge`: piping round it. It faces forward.

**`box`** - with rounded edges. Books, bags, boxes, belt buckles. `size`: `[width, height, depth]`, **whole, not half**. `round`: how rounded, 0 to 0.2, and less than half its smallest side.

**`curl`** - a curl of wool or hair. `size`: its radius. `width`: thickness of the strand. `turns`. `flip`: `true` curls the other way.

**`sparkles`** - small lights in a ball. `material` is a colour here, not a name. `size`: the radius. `count`.

### People

This is also for elves, aliens, robots with faces and anyone else shaped like a person. They go wrong in different ways from soft toys. Start from the example called Robin.

**If the picture stops at the chest,** do not stretch what you can see down to the floor. Give the head the height below, from the chin to the top of the skull, with hair up to about 1.25. Measure the face, hair, ears and what is on the clothes from that. For the body, arms and legs, use the table and not the picture: a cartoon body is smaller than the real one next to its head.

| Part  | From the floor | Notes                                                                                                                                                                                      |
| ----- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Head  | 0.81 to 1.23   | About a third of the whole height, as in a cartoon. A smaller head is hard to see in the room                                                                                              |
| Neck  | 0.71 to 0.86   | A `turned` in skin, radius about 0.055, on `body`. **At least 0.03 of it, or of a collar round it, has to show.** Its ends are inside the head and the body. Put `neck` in `joints` at 0.8 |
| Body  | 0.27 to 0.77   | A `turned` with `deep` of about 0.75, because people are flatter than toys. 0.13 to 0.16 at the shoulders, then in quickly to the neck                                                     |
| Hands | 0.3 to 0.38    | Radius about 0.04. The arm is about 0.035                                                                                                                                                  |
| Legs  | 0 to 0.36      | Trousers with a radius of about 0.07. Add hips in the same material on `body`, or the shirt shows between the legs                                                                         |

- **Skin** is `smooth`, never `fur` or `plush`.
- **Head:** a `turned`, not a `ball`, so that it can have a jaw. Make it narrow at the chin and widest at the eyes or above. Compare its width with its height in the picture: for a long face make it narrower, not taller.
- **Chin:** look at the jaw in the picture and choose the start of the `outline` to match, up to the widest part of the head:
  - Rounded, as on Robin: `[0, 0.813], [0.065, 0.819], [0.125, 0.85], [0.168, 0.915]`
  - Angular, with straight sides down to a small chin: `[0, 0.806], [0.04, 0.808], [0.06, 0.82], [0.102, 0.861], [0.132, 0.902], [0.15, 0.95]`
  - Round and full: `[0, 0.813], [0.09, 0.822], [0.155, 0.862], [0.182, 0.925]`
  - Square: `[0, 0.812], [0.105, 0.814], [0.142, 0.83], [0.158, 0.875], [0.172, 0.93]`

  From the side, the chin then falls back towards the neck. `toes` on the head brings it forward, as it changes only the lowest 0.1: 0.2 for a wide chin, 0.5 for a small one. More than that looks swollen. Do not add a `ball` for a chin, as it looks like a beard.

- **Face:** the eyes are a little under half way up the head, and closer together than on a toy: x of 0.07 to 0.08, and `size` of 0.014 to 0.018. If the picture is different, follow the picture. A small `ball` with `snap` makes a nose, in a colour slightly darker than the skin. For a long nose, add a thin `sweep` in the colour of the skin, from between the eyes down to the ball. Eyebrows are a `tube` on the head with `snap`, 0.007 wide. Give them the shape in the picture, as they do most to make a face look like somebody.
- **Ears** are at the height of the eyes and nose, and lean out from the head. A round one is a flat `ball`. For a pointed one use a flat `sweep` that starts inside the head and goes up and **out** to a tip: `[0.172, 0.925, 0.005, 0.014, 0.016]`, `[0.2, 0.98, 0, 0.018, 0.034]`, `[0.23, 1.05, -0.012, 0.012, 0.026]`, `[0.255, 1.11, -0.03, 0.002, 0.003]`.

**Hair** takes the most care. One ball on top looks like a cap. Build it in layers, all on `head`:

1. **The bulk:** two or three `ball` parts, for the top, the crown and the back. Make them a little wider than the head and move them up and **back** by about 0.04, so that the front of the head comes through as the face. They should end above the nape.
2. **The fringe and sides:** three to six locks, each a flat `sweep` with four points. Start each at the parting, just inside the bulk, and go down over the forehead **about 0.005 outside the skin**. `sweep` has no `snap`, so work out each z: at the height of the point, take the radius of the head from its `outline` as r, and z is `deep` × √(r² − x²), plus 0.005. Make them wide at first and end with a width of 0.004, so that they come to points. Let them overlap, and differ in length. Always go downwards from one point to the next: a lock that rises first gets a lump in it.
3. **In front of the ears:** a short lock with `mirror`.

- **Straight or wavy hair** is `smooth`. `fur` makes a fuzzy edge, which is right for very short or curly hair.
- **Long hair:** add a wide, flat `sweep` down the back, from the crown to the shoulders or below, and a narrow one with `mirror` in front of each shoulder. Keep the back one at a z of -0.15 or less below the neck, so that it hangs outside the clothes.
- **Curly hair:** six to nine `ball` parts in `fur`, with a `length` of about 0.02, in place of the locks. Give the eyebrows a `smooth` material of their own.
- **Tied up:** one smooth ball over the head, and a small one for the bun.
- **Short beard:** `marks` on the head in the colour of the hair, then a small mark of skin round the mouth. A separate part would hide the mouth. For a long beard, hang a `sweep` from below the mouth.

**Clothes** that fit closely need a small `loose`, about 0.02, and `flare` of 0. **A line on clothes**, such as a zip, a trim or a stripe down the front, is a `tube` with `snap` to that piece of clothing: placed by hand, it goes under the cloth in places. For a wide, flat band, use a `width` of about 0.015 with a z of -0.004, which sinks most of it into the cloth. Tubes curve through their points, so for a sharp corner put two more points close to it, one on each side.

**A stand-up collar** is a `wrap` over the throat, with `open` for the gap at the front: `{ "name": "stand collar", "on": "body", "shape": "wrap", "material": "trim", "over": "throat", "from": 0.722, "to": 0.802, "loose": 0.022, "flare": 0.012, "folds": 0, "open": 30, "openHem": 4 }`. A closed one is a `turned` ring, as on Robin.

**Badges** are small: 0.03 to 0.05 across. Lay them on the chest between the middle and the arm, with the middle no further out than an x of 0.085, or they bend round the side. For one that is only an outline, use a `tube` with `closed` and `snap`.

### face

```
"face": {
  "on": "head",
  "muzzle": "muzzle",
  "skin":   { "colour": "#f0d8ca", "at": [0, 0.915], "size": [0.187, 0.138], "square": 2.35 },
  "cheeks": { "colour": "#e88b86", "at": [0.125, 0.87], "size": [0.038, 0.034], "strength": 0.85 },
  "eyes":   { "at": [0.106, 0.929], "size": 0.0205, "colour": "#0b0b0b" },
  "mouth":  { "style": "animal", "at": [0, 0.859], "width": 0.036, "line": 0.0026 },
  "lines":  [ [[-0.027, 0.911], [0, 0.893]], [[0.027, 0.911], [0, 0.893]] ]
}
```

Positions here are `[x, y]` from the front. The room works out the depth. Eyes and cheeks are for the right side, and are copied to the left.

| Setting  | Meaning                                                                                                                                                                                                                                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `on`     | The part that the face is on: the head, or the body if there is no head                                                                                                                                                                                                                                                           |
| `muzzle` | The name of the part that sticks out round the mouth. Leave it out if there is none                                                                                                                                                                                                                                               |
| `skin`   | A patch with no fur, in one colour. `size` is half its width and height. `square`: 2 is an oval, 3 a rounded square. For a face that is furry all over, leave it out and use `marks` for its colours                                                                                                                              |
| `cheeks` | A soft blush. Optional                                                                                                                                                                                                                                                                                                            |
| `eyes`   | `size` is the radius                                                                                                                                                                                                                                                                                                              |
| `mouth`  | `style`: `curve` is one smiling line. `animal` has a short line down from the nose and two curves. `at` is where the curves meet, or the middle of the smile. **It does not draw a nose:** make one from a `ball` on the head with `snap` on the muzzle, or from `lines`. `width` is half the mouth. `line` is half the thickness |
| `lines`  | Extra lines, such as eyebrows, a nose, whiskers or freckles. Each is a list of `[x, y]`. Optional                                                                                                                                                                                                                                 |

The room makes the smile, the grin, the surprised face and the sleeping face from these.

## Checklist

Go through this before you send the file.

- [ ] The feet touch 0 and the top of the head is at about 1.25.
- [ ] There is a part on `rightArm` and one on `rightLeg`, each with `"mirror": true`.
- [ ] Arms, sleeves and cuffs hang straight down, and their heights are from the floor.
- [ ] Every `turned` outline goes from the bottom up, or has `"corners": true`.
- [ ] Clothes are **larger** than what is under them. A sleeve needs a radius about 0.02 more than the arm, and a hat needs to be wider than the head at that height, plus the length of the fur.
- [ ] Every part touches another part.
- [ ] Every button, pocket, zip and badge uses `snap`.
- [ ] For a person: the neck shows, the hair has locks and not one straight edge, and there is no `fur` on the skin.
- [ ] Nothing covers the eyes or mouth: hat brims, hair, scarves, glasses that are too thick.
- [ ] Things on opposite sides use `mirror`, not two parts, unless they really differ.
- [ ] Colours are from lit parts of the picture, and things that touch have colours you can tell apart.
- [ ] Everything on your list from step 2 is in the file, or is on the list of things you will tell your owner about.

**Limits:** 120 parts, 60 points in a list, 50 KB. Nothing more than 0.75 from the middle.

## Mistakes that are easy to make

| What it looks like                                     | Why                                                   | What to do                                                                           |
| ------------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| A sleeve or shoe is far too high or low                | Its heights were measured from the shoulder or hip    | Measure from the floor                                                               |
| An arm or leg is in the middle of the body             | It is on `body`                                       | Put it on `rightArm` or `rightLeg`                                                   |
| A hat floats, or the head comes through it             | Its bottom edge is above the head or narrower than it | Lower it and widen it                                                                |
| Part of a coat is missing, and the shirt shows through | The coat is listed before the shirt                   | List the coat after it                                                               |
| A button cannot be seen                                | It is inside the clothes                              | Use `snap`, with z of 0.003                                                          |
| Flat, dull clothes                                     | No trims                                              | Add `edge`, cuffs, a collar, a pattern                                               |
| Everything looks grey or brown                         | Colours were taken from shadows                       | Take them again from lit parts                                                       |
| The face is too small or too high                      | It was guessed                                        | Measure the eyes. On a cute character they are usually in the lower half of the head |
