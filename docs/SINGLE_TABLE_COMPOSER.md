# Four Keeps — Single Table Composer

The Table screen uses **only the shared bottom message dock**. The former second in-panel Table textarea/send form has been removed.

- When viewing Table, the bottom input is labelled **Talk to the table**, shows that placeholder, and sends requests to the existing Table conversation workflow. No Adventure action is triggered by Table sends.
- When viewing Adventure, the same bottom input returns to its normal DM label, draft and send handler. Table and Adventure drafts remain independent so switching tabs cannot submit a message to the wrong context.
- Meet the Players still prefills a Table question; it does not send automatically.
- The Table conversation retains prior messages, agreed plans, pending spinner and errors. Pending submissions disable the shared input until the response completes.
- The bottom composer remains iPhone-safe-area anchored, with no extra nested composer or duplicated send button.

Verification: the iPhone Table browser test checks one composer, correct labels and tab switching; the existing Rogue + three companions end-to-end browser test confirms introductions, agreed Table plan and autonomous companion turns. Focused Table unit tests, TypeScript and production build also pass. Full exact-SHA UI release checks required before alias promotion.
