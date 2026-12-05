## Things needed to do for release

Friendlier and more Readable help menu with illustrations

figure out where to actually deploy it

Find somewhere in the interface to put attributions for like the word list and stuff if it's needed

Have some sort of like celebration or thing happen when a puzzle is fully complete

Remove unnecessary buttons

Debugging menu

Check for potential security issues

## More detail

### more Readable help menu

Sections for different help topics. Pagination buttons but these just scroll to the next section and can also scroll manually

Each interface element should have a description of what it does and / or how to interpret alongside an illustration. Include:
- how to enter a guess
- the yellow clues + dots and what they mean
- the word direction indicators
- green letter meanings
- how to rotate cube including the 2 finger in plane
- purple dots and expanding faces
- what misses are (i.e. how scoring works)
- puzzle selection

Language should be concise but still clear.

### Where to deploy and how

Find something where I can deploy the app via a public url, not worrying about getting a domain for the alpha release. I vaguely remember using vercel at some point but has been a long time, not sure what the best option is.

What changes would be needed to enable deployment.

### Remove unnecessary buttons

Remove a couple of unnecessary buttons like the clear button isn't needed because you can just backspace anyway, and we probably don't need to have the option to not show the yellow letters on top of the green letter

### Complete puzzle celebration

Spin the cube a couple of times with a fireworks effect in background, Lasts about 5 seconds though fireworks sparks can be still fading after the 5 seconds. Not affected by animation duration.

### Attributions

Check which wordlists we used and require it. Build this as a separate component, will put as last section of help menu to start with but keep in mind might want to move to burger menu later

### Debug menu

Button to enable debug mode in burger menu, this enables a new debug menu where the existing clear button is. This has 3 options

Cheat toggle: this will make the purple dot menus also say "The word is: " and the word at the top of the guesses list

Animation tests:
  Single words: Will close the debug menu and do the 1 word celebration animation for any words on the current face that are complete

  Complete puzzle: does the complete puzzle animation regardless of if the puzzle is completed (and closes the debug menu)

Note: Debug menu does not need describing in the help screens.

### Security check

After the other tasks are complete do a security review of the project.