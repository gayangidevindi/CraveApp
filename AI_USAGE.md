# AI Usage Declaration

## AI tools used

- **ChatGPT**
- **GitHub Copilot**

## ChatGPT assistance

ChatGPT was used as a development and learning support tool. It assisted with:

- Clarifying technical concepts and assignment requirements.
- Suggesting application architecture and implementation approaches.
- Providing debugging guidance.
- Suggesting UI and UX improvements.
- Supporting the structure and editing of project documentation.

## GitHub Copilot assistance

GitHub Copilot was used in the VS Code development environment. It assisted
with:

- Providing code suggestions and implementation support.
- Troubleshooting and debugging TypeScript and React Native code.
- Suggesting code improvements.
- Supporting the development and review of unit tests.
- Assisting with README and assignment documentation.

AI-generated suggestions were used as a starting point and were not accepted
without review.

## Developer contributions

I remained responsible for understanding the assignment requirements and
making the main design and development decisions for CraveApp. I reviewed
suggested code and compared it with the existing application structure before
integration.

I also:

- Tested authentication, recipe discovery, favourites, profiles and offline
  behaviour.
- Identified runtime and implementation issues.
- Requested corrections where suggested code or documentation was incomplete
  or inaccurate.
- Reviewed the final implementation and documentation.
- Managed Git commits and version control.
- Captured and prepared the application screenshots.
- Prepared the final application deliverables.

## Reviewing and correcting AI-assisted suggestions

AI-assisted development still required practical review and correction. One
verified implementation issue concerned duplicate Dominican cuisine values
returned by TheMealDB. Without normalisation, repeated values could produce
duplicate React keys and unreliable list rendering.

The cuisine data was reviewed and corrected by adding a normalisation step that
removes duplicate area values before they are rendered or cached. The relevant
logic is in
[`normalizeRecipeData.ts`](src/features/recipes/utils/normalizeRecipeData.ts)
and is used by
[`mealApi.ts`](src/features/recipes/services/mealApi.ts). This correction
improved list consistency and prevented duplicate-key warnings.

Another implementation area requiring review was Cooking Mode instruction
parsing. Instructions needed to remove standalone step markers while retaining
meaningful measurements and durations. The corrected parsing and cooking timer
logic are in
[`recipeDetails.ts`](src/features/recipes/utils/recipeDetails.ts) and
[`cookingMode.ts`](src/features/recipes/utils/cookingMode.ts). Their behaviour
is covered by the Jest tests in
[`recipeDetails.test.ts`](src/features/recipes/utils/recipeDetails.test.ts)
and
[`cookingMode.test.ts`](src/features/recipes/utils/cookingMode.test.ts).

## Responsibility and reflection

AI tools improved productivity and supported learning, debugging and
documentation work. However, they did not independently complete the
assignment. The application, testing decisions and final documentation required
my understanding, review and manual decisions.

Before submission, all AI-assisted code and text should continue to be reviewed
and tested. I remain responsible for the correctness and final presentation of
CraveApp.
