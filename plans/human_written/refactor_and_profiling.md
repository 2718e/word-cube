2 things to do:

1 - main.ts is a long file probably need to a bit of code cleanup. separate concerns and stuff.

2 - Create performance instrumentation - want to be able to measure where bottlenecks in responsiveness or animation speed occur so can decide what or how to optimise.

Think should do this *after* code cleanup as should make it easier and refactoring might change how logic is implemented and where things apply.

From initial agent comments on performance - we currently recompute a lot of UI state directly from guess history. This is in some ways a good separation to have the ui state be a funciton of the submitted guesses - so we should be sure this actually causes performance hits before changing.