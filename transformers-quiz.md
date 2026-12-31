# Name That Transformer

## Playing the character quiz

[View the 200-character checklist with art links](character-list.md) or [download the CSV with example filenames](character-list.csv).

Open [Character Quiz](transformers-quiz.html) from **Memory & logic**. Choose Transformers, Marvel or DC. Search for a name and use **Art** to open an illustration in a separate tab. The name opens background information. Switch **Illustrations** to **Figures** for the smaller set of manufacturer galleries and model sheets.

| Collection | Illustrated references | Figure references |
| --- | ---: | ---: |
| Transformers | 100 | 18 |
| Marvel | 50 | 13 |
| DC | 50 | 12 |

Most G1 links lead to the [NTFA illustrated profiles](https://www.ntfa.net/universe/english/index.php?act=intro&cat=NP). The comic character references include [Phil Cho’s reinterpretations](https://www.philchoart.com/featured/2023/7/3/iron-man-earth-27m-commission) and concept art such as [Andy Park’s Shang-Chi design](https://andyparkart.artstation.com/projects/rAaBZa). Designs, poses and framing vary by artist. External links are for reference only.

Use **Add pictures** with files named after the characters, or **Add** beside an individual name. Choose one full character per file with the head and feet visible. Tap a thumbnail to check the entire picture. The quiz preserves the framing of each file and cannot restore parts missing from the source. Every round uses pictures you supply.

The quiz starts with three pictures from one collection. It groups available pictures in the order below, with up to ten per set. A set of eleven splits into eight and three so every question can offer three names. Pictures and progress belong to the current player in this browser.

Run `node tests/character-quiz.mjs` to check the references, name matching, scores and practice rules.

## Original Transformers plan

A picture quiz for the **Memory & logic** shelf. Show one character from the original English-language Generation One cartoon or the 1986 animated film. Ask **Who is this Transformer?** and let the player choose one of three names.

## What the player sees

Open directly on the first question. Show a large picture above three buttons, with the question number and score in a small header. For example, the first question could show a supplied Bumblebee portrait with **Jazz**, **Bumblebee** and **Starscream** as choices.

1. Tap a name or press 1, 2 or 3. Allow as much time as the player wants.
2. Lock in the first answer. A correct pick earns one point and shows “✓ That's Bumblebee!” A miss marks the chosen button with × and the right one with ✓. Show “It's Bumblebee. Look for the two little horns on his helmet.” Keep the picture in place so the player can check the clue. Write each clue against the actual portrait.
3. Wait for **Next**. After ten questions show the score out of ten and the missed portraits with their names. Offer **Practice misses** when needed, **Play again** and **Next set**. Practice shows each miss once with fresh choices and leaves the score alone.
4. Save the best score per set for the current player. Show a running collection total such as “34 of 100 identified” for distinct characters answered correctly in scored play. Allow any set to be replayed.

## A roster of 100

These are ten proposed play sets, each with six Autobots or allies and four Decepticons. The sets mix years and start with familiar faces. The [NTFA cartoon cast list](https://www.ntfa.net/ntfa/g1/castlist.php) covers all 100 names. [Romany’s G1 guide](https://www.romany.com/transformers/) groups characters by faction and season and links to individual references.

| Set | Autobots and allies | Decepticons |
| --- | --- | --- |
| 1 | Optimus Prime, Bumblebee, Jazz, Ironhide, Ratchet, Grimlock | Megatron, Soundwave, Starscream, Ravage |
| 2 | Wheeljack, Prowl, Skyfire, Hound, Blaster, Cliffjumper | Shockwave, Laserbeak, Devastator, Blitzwing |
| 3 | Arcee, Springer, Hot Rod, Ultra Magnus, Kup, Blurr | Cyclonus, Scourge, Astrotrain, Shrapnel |
| 4 | Elita One, Mirage, Sideswipe, Perceptor, Brawn, Swoop | Skywarp, Rumble, Bruticus, Scrapper |
| 5 | Omega Supreme, Wheelie, Tracks, Inferno, Sunstreaker, Sludge | Thundercracker, Kickback, Menasor, Hook |
| 6 | Wreck-Gar, Beachcomber, Warpath, Grapple, Gears, Slag | Dirge, Buzzsaw, Motormaster, Scavenger |
| 7 | Bluestreak, Cosmos, Snarl, Silverbolt, First Aid, Huffer | Ramjet, Frenzy, Blast Off, Bonecrusher |
| 8 | Powerglide, Trailbreaker, Red Alert, Slingshot, Groove, Superion | Thrust, Bombshell, Brawl, Breakdown |
| 9 | Hoist, Windcharger, Air Raid, Skydive, Streetwise, Defensor | Long Haul, Onslaught, Drag Strip, Wildrider |
| 10 | Seaspray, Smokescreen, Skids, Fireflight, Blades, Hot Spot | Mixmaster, Vortex, Swindle, Dead End |

Use the cartoon names throughout. For example, use Skyfire and omit Jetfire as a separate answer. Count a combined robot such as Devastator only when the picture shows the full combined form. Leave out humans, generic troops and alternate identities such as Goldbug.

Shuffle the ten targets without replacement. Draw two different wrong names from the same set, then shuffle the buttons. Keep similar designs such as Starscream, Skywarp and Thundercracker in separate sets. Likewise separate Rumble from Frenzy and Laserbeak from Buzzsaw. Keep the whole set available for wrong answers during practice, even with just one miss.

## Picture references

| Reference | What to check |
| --- | --- |
| [Sunbow Marvel Archive, 1984 models](https://sunbowmarvelarchive.blogspot.com/p/transformers-1984-recurring-character.html) and [1985 models](https://sunbowmarvelarchive.blogspot.com/p/transformers-1985-main-character-model.html) | Compare silhouettes and details against the original cartoon models. The [binder index](https://sunbowmarvelarchive.blogspot.com/p/briefingreference-binder-galleries.html) also groups sheets by episode. |
| [1986 character binder](https://sunbowmarvelarchive.blogspot.com/p/transformers-1986-character-binder.html) | Check the later designs, especially the film characters in set 3. |
| [TFG1toon Hall of Records](https://tfg1toon.com/hall-of-records/) | Check cartoon appearances and pictures where a character profile is available. Some names have no linked profile. |
| [Hasbro Legacy bios](https://transformers-bios.hasbro.com/en-us) | Check official names and affiliations when the edition matches. The catalog mixes continuities and includes several Optimus Prime designs. |

Use those sites for research only. For the playable quiz, start with ten user-supplied pictures for set 1. A labeled contact sheet or individual files named after the characters will work. Check each picture against its answer and record its source and any required credit before publishing. Expand one complete set at a time.

Choose one clear, uncropped character per picture with no printed answer or other robots. Use robot mode, including the familiar mechanical animal forms for characters such as Ravage. Keep the face and distinctive parts visible at phone size. Provide a short visual description that omits the name until the reveal.

## Build and verification plan

- Start with a single playable set in `transformers-quiz.html`. Follow [Word Match](learning.html)'s three-choice layout and use [ui.css](ui.css) and [ui.js](ui.js) for themes, navigation and player profiles. Add a card beside Picture Puzzle in [index.html](index.html) once the first set is ready.
- Keep the set number, stable ID, display name, faction, local picture path, visual description, reveal clue and source credit together per entry. Load local pictures only. If a picture fails, offer **Retry** without counting a miss or advancing the deck.
- Use `gameStorage` for set scores and identified IDs. Use `players.record({score})` for the best ten-question score on the library card. Keep play available when browser storage is disabled.
- Test one set with a new player before preparing the rest. Check that the player picks a name unaided, sees the correct name after a miss and recognizes the same portrait when the buttons move in practice.
- Automate checks for distinct IDs and names, ten targets per set, three unique choices with exactly one correct answer, repeated clicks, perfect and zero scores, one-miss practice and player isolation. Check long names, visible keyboard focus, touch targets of at least 44 px, both themes and a 320 px wide phone.
