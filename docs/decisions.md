# Decisions

## Assistants write data, not code or 3D models

A character is a list of shapes and colours. That makes it safe to open a file from anyone, small enough to paste, and possible for an assistant that cannot use modelling software. The cost is that some details can only be approximate.

## The format is called `botdeck-character/1`

The room began as a widget in BotDeck, and files work in both. Renaming the format would break the files that people already have.

## BotDeck has a copy of the room

`src/room` is copied, not published as a package. There are only two users of it, and both are ours. If a third appears, publish it.

This repo has the original. A test in BotDeck fails if its copy is edited, and a workflow here fails while the copy is out of date. The steps are in `AGENTS.md`.

## The room does not know what BotDeck is

BotDeck shows real weather, tasks and what its agent is doing in the room. The room only has ways to be told such things: `setOutside`, `pinUp`, `setBusy`, `setNote` and `cheer`. The website does not use the last four.

## A character file has six activities

The character does more than that, but a file's `when` still has only the first six, so that old files work. At the desk and in a nap it wears what it has for `work`, and for anything it does standing up, what it has for `idle`.

## Tails are found by name

A tail bends if it is a `sweep` at the back of the body with "tail" in its name. A new setting would have been clearer, but files that people already have would not use it, and older copies of the room would refuse files that do.

It is a chain of bones with a spring at the root, not real physics: it does not notice what it touches. So there is a fixed way for it to curl in the armchair, at the desk, on the edge of the bed and under the blanket.

A file that hides its tail for `work` or `sleep` is still obeyed, because its owner may want that.

## It draws less when a device is slow

There is no setting for quality. The room starts with less fur on a touch screen, and goes down a level after three seconds of slow frames. It does not go back up until the page is loaded again, so that it never switches back and forth. The picture sheet is always drawn in full.

## Plain JavaScript

The house standard is TypeScript. The room was written as JavaScript that runs in the browser, in a worker and on the command line without a build, with type files for BotDeck. Converting it would change every file for little gain to people who use it. New modules may use TypeScript.

## Its own few styles

The page is small and takes its colours from the room, so it has a short list of tokens and no interface framework. Their names match BotDeck's.

## No semicolons

The standard is to use them. The formatting matches BotDeck, so that copying `src/room` changes only what really changed.

## Rooms are data too

A rooms file, `botdeck-home/1`, lists furniture from a catalogue with sizes, places and colours. Anything else is built from up to 40 simple shapes. The reasons are the same as for characters. The usual room is such a file as well, so there is one way to draw a room.

Furniture knows how it is used. Each pose was made once, in the usual room, and is moved and turned to wherever that piece stands. So an assistant only says where the bed is, and the character can sleep in it. Nothing that an assistant builds from shapes can be used, because it would have no pose.

The checks work out whether everything can be walked to. An assistant often cannot see the result, so a bed that is shut in is a mistake in the file, and not something to find out later.

A file is refused for a setting that does not exist. Assistants often write `color`, and would otherwise never learn why nothing changed.

## Likenesses are made by the owner's assistant

The page asks for a file, and never for a photo. So photos of a home go only to the assistant that its owner already uses, and the site needs no server or model.

## A house is drawn from the same rooms

The view of the whole house is not a second model. Each room is drawn where it stands in the house, one after another, with its own light. Where that is follows from the level and the order in the file, and not from the doors, because an assistant can get a plan of doors wrong in ways that cannot be drawn. So a door may lead to a room that is not beside it, and that is not a mistake.

What is seen through a doorway is worked out from the two doors, and not from where the rooms stand. The next room is drawn first, from where the camera would be if the two were joined at that doorway, and the room itself is drawn over it. It then looks right whichever walls the doors are in. A device that is slow enough sees a bit of passage instead.

A door is opened towards whoever is going through it, and hangs on the same hinges from both of its rooms, so it is on the same side of the wall when the picture changes from one room to the next. Which side the hinges are on is worked out from the furniture. If something would be in its way, it opens in to the next room instead. So nothing has to be kept clear for it, and files from before doors had hinges are still right.

Stairs are the only way between levels, and take up a hole in the floor above. The file does not have to say which way they go: the levels do.

## A setting that would do nothing is refused

`colour` and `wood` are only taken where they change something. This had to be settled before the first release, as a limit can be loosened later without breaking files, but not tightened.
