# Contributing

Thank you for your help.

## Report a problem

Open an issue. Tell us your Obsidian version, your platform (desktop or mobile), the command that you ran, and the message that the plugin showed. Never paste your Taskade token in an issue.

## Change the code

1. Run `npm install`.
2. Make your change in `src/`. Add or update a test in `tests/`.
3. Run `npm run build`, `npm test` and `npm run lint`. All three must pass.
4. Open a pull request. Describe what changed and how you tested it.

The plugin calls only endpoints that are in the public Taskade API reference: https://www.taskade.com/api/documentation/v1/json and https://www.taskade.com/api/documentation/v2/json.
