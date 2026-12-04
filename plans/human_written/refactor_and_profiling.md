## General

2 things to do:

1 - main.ts is a long file probably need to a bit of code cleanup. separate concerns and stuff.

2 - Create performance instrumentation - want to be able to measure where bottlenecks in responsiveness or animation speed occur so can decide what or how to optimise.

Think should do this *after* code cleanup as should make it easier and refactoring might change how logic is implemented and where things apply.

From initial agent comments on performance - we currently recompute a lot of UI state directly from guess history. This is in some ways a good separation to have the ui state be a funciton of the submitted guesses - so we should be sure this actually causes performance hits before changing.

## Specific cleanup notes

Split up main.ts into separate files dealing with the different components of the ui. the goal is to be able to reason about different parts in isolation. Possible examples of a split
- keyboard
- cube canvas
- content of burger menu
- help screen

main.ts becaomes app.ts and handles the layout of components.

Within the cube component, also consider separating out the logic of "decide what to render" (e.g. converting guess history into which faces to be green and which yellow letters to have) from actually rendering to the screen (again to different source files)

Consider if it makes sense to adopt a ui framework such as react. Genuinely unsure if this is justified, depends in part how easy it is to organise things into components without it?

pareseGuesses in guesses.ts has a lot of nested conditionals and I find it hard to understand what it's doing, rewrite the function so that the conceptual intent is clearer and has lower nesting.

### Meta note

When doing the cleanup, also consider and report on if there could be linting rules, agent instructions, or configuration of a code review skill that could detect the general patterns of refactoring without having to specifically mention them. This potentially allows trying to make "better" code (with the meaning of "better" being inferred what changes and decisions are made during this refactor) the default later.

## What to measure for performance.

Noticed that when we tried fancier animations there was lag when a guess was submitted or frame drops during the animation. 

After doing the code cleanup focus measurement around what happens after a guess is submitted.

Open question: where will we view the performance traces? (potentially want you to be able to access them and run experiments as well as me)

