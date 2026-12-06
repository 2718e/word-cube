# high level

Create the ability to generate and play "themed" puzzles - i.e. puzzles where Some of the words are connected to a theme - And also make some changes to gameplay and interface around theming

# More specifics

## generator to take words that will be included

We'll want to modify the generator to be able to take as input some list of words that we will include in the puzzle because they're related to the theme

We can probably delete all the generators except the specialized crossword solver because they didn't turn out to be that good at actually generating things.

Input themed words do not have to be part of the standard wordlist

## Interface showing theme and how many themed words found

We'll probably need to have some sort of way to keep track of which words are considered part of the theme and when they're found during the gameplay. As a first go at this, I'm thinking maybe we'd have the theme word as like something displayed at the top of the screen, and that would sort of gradually change colour (from white to green, or a specified pattern or background color for the theme) like a progress bar as the user finds the themed words

## Gameplay changes

Finding a theme word will grant a shield, which will then stop a future unsuccessful guess from increasing the miss count (at the cost of the shield). User can have multiple shields. Shields can also be gained if a single guess completes multiple words (completeing 2 -> 1 shield, completing 3 -> 2 shields, etc), and this stacks on top of the gain from finding a theme word.

the "Misses: N" line will be replaced with "Miss: {N} <shield-icon/>: {N_shields}" - the shield icon and N_shields will be displayed in blue.

Shields mechanism will also exist for unthemed puzzles and in this case the only way to get them will be by completing multiple words in a single guess.

## Semi Related bugfixes

Observed that the sparks when a word is completed either only sometimes appear or are only sometimes visible.

Can we
1. fix that
2. make the sparks *slighly* bigger and and more sparkly (maybe something like fireflies)
3. When a *themed* word is found, sparks will be replace with a smaller number of stars (each individual star larger than an individual spark) - *or* a different shape that can be set for a particular theme

## Delaying visibility of puzzles until a configurable date.

Puzzles (themed or not) will have a date, they will be hidden before that date. Backfill the date for existing puzzles for today. For testing purposes there will be a toggle to show future puzzles in the debug menu, if it's on all puzzles will be visible

Puzzle selection menu will need to support larger numbers of puzzles. There will be a main set of puzzles called regular. Existing Puzzles in the menu will display with the date and an option name, if no name is given the theme will display as the name if there is a theme. Most recent visible puzzles first, 7 in the list at a time, pagination controls to go back further (no scrolling). Existing puzzles also have the name backfilled as e.g. Twists 1-3, Stable 1-3.

## Test of themed puzzle.

Create 2 holiday themed puzzles.

One: Christmas, future date Dec 25 2026, theme words: [MERRY, JOLLY, SANTA, GIFTS, JESUS], theme word title color green and red stripe pattern, success spark shapes are the default start.

Two: Halloween, date is in the past (halloween of 2026), theme Words: [GHOST, GHOUL, TRICK, TREAT], theme word title color orange, skull shaped sparks.