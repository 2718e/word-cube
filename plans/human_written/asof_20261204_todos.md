# Things to do as of 2026 12 04

## word direction bugs

On playtesting, some of the word direction indicators in the directions of guesses seem to be wrong. I think what we should do is make the front end like allow both forward and backward directions on any rows or columns, Word direction per row or per column is a part of the puzzle definition and can be either. the fact that a particular puzzle may only have left to right, top to bottom, or etc. is part of the definition of the puzzle, not a limitation of the front end. And that should both fix the bug and allow for more puzzle variants in the future (very much also considering a future possiblity of allowing words to go in all directions)

## how to make better animation performance

Noticed when testing out a few more fancier animations that it would often like struggle to display them all at the same time or like pause before the animation started so I'm wondering what could be done to increase the performance one particular thing to consider is what if we instead of using 3.js for the rendering we sort of did the game engine in Rust and compiled it to WebAssembly but there's an investigation to do as to how feasible that is and whether or not it would actually have a meaningful performance improvement

If we do move to rust also worth considering which part(s) e.g. just the cube rendering, computation of what to display, leave the keyboard and menu buttons as javascript (can that be done?)

## Interface and menu tweaks

### separate help and burger menu

game explanation should be moved out of the top left burger menu into a new help button in the top right (indicated by a ? in a circle)

### Direction notches

remove the line, notch becomes a filled triangle not a chevron, light them up (glow effect rather than solid colour) to indicate which rows or columns a guess applies to before the user starts typing

### top right X not close button

Burger menu, modals, etc should have a top right x button rather than a "close" at the bottom

### Just tap not tap and hold

Purple dots behind the word direction indicators fade in when they won't block view of another face.

Just tapping slightly behind the direction indicators (on the purple dot) brings up the guesses modal.

Need to distinguish a tap from a rotation drag

also, tapping a block face expands it (dissmiss the expansion on any subsequent interaction) - this essentially allows "zooming in" to the particular face. While zoomed in the max number of yellow letters increases to 8, including a block with both green and yellow dots. 8 letters are displayed as a box pattern around the centre, 5, 6, 7 as corners of a pentagon, hexagon, heptagon shape.

## Try LLM classified wordlist

Since the full list of words is only just over 10000, might be worth trying a non determinisitic classifier. Needs some more design before implementing.

Ideas:

ask a cheaper model or even a decision model something like "For each word in the list estimate the likelihood that an adult native english speaker would know it" then keep anything > 80%

Possibly this could be combined with the existing frequency based method