## Help menu

Top left X in help menu should stay visible all the time regardless of scroll.

We don't need "next section" buttons outside the table of contents. Instead have left right buttons at the bottom that scroll to the next section.

Examples of letters should be shown inside squares (similar to the cube faces), and with the same style (including glow effects) as in the puzzle itself. Consider how to best achieve this - could we even reuse (parts of) the same code that does the actual rendering as a once off when initialising the help menu? (if achieveable with only minor refactoring, otherwise defer that and try to replicate the effects with css or svg as per your best judgment)

Remove desktop based instructions from the help for now.

## Yellow letters and dots

Add an example showing crossing words of the form "If the words are (green letter illustration of face) and the guesses were (illustration of face with blue words), (letter 1) is in the horizontal word but in the wrong position so gets a side dot, (letter 2) is in the vertical word so gets a bottom dot, (letter 3) is in both so gets both dots.

## Animations

Fireworks missing from complete puzzle

Single word bounces should be up and down as per the orientation of the letter (observed them being in and out instead)

## Puzzle selection

Currently using 2 conventions "consistent" and "mixed", "Steady" and "twists". change the selection menu and help to use "steady" and "twists" consistently.

## Other tweaks and bugs

Orientation of bLue letters during guesses should be consistent with the orientation of the letters on the actual cube that will appear if the guesses are correct. 

In squares with green and yellow letters make the yellow letters a little bit bigger and with less margin (from the green letter and edges of face), as well as this make the dots slightly bigger relative to the letter.