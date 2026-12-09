# Taskade

Import the open tasks of a [Taskade](https://www.taskade.com) project into a note as a Markdown checklist, and send lines of a note to a Taskade project as tasks.

Taskade is an AI-native workspace where Taskade Genesis turns one prompt into a live, hosted app with AI agents and automations.

![Open tasks of a Taskade project imported into a note as a checklist](./images/import.png)

The images in this README are renders, made from the plugin code with placeholder data. They are not screenshots of the Obsidian app.

## Commands

Open the command palette and run one of these commands:

- **Taskade: Import open tasks from a project** inserts the open tasks of a project at the cursor, as a checklist.
- **Taskade: Send selected lines as tasks** adds each selected line to a project as a new task. With no selection, it sends the line at the cursor.

Each command opens a list of your Taskade projects. Type to filter the list. You can also paste a project link, such as `https://www.taskade.com/d/<project ID>`, or a project ID.

The plugin sets no default hotkeys. To add one, open **Settings → Hotkeys** and search for "Taskade".

### Import

- The plugin imports the tasks that are not complete. It leaves out the project title, completed tasks and blank lines.
- Subtasks are indented under their parent task.
- If a parent task is complete, its open subtasks move up to the next open parent, or to the top level.
- If the line at the cursor is blank, the checklist replaces it. Otherwise the checklist goes on a new line below it.

Example result:

```markdown
- [ ] Write the brief
	- [ ] Collect notes from calls
- [ ] Send the invites
```

### Send

- Each line with text becomes one task, at the end of the project, in the same order.
- The plugin removes list markers (`-`, `*`, `+`, `1.`), checkboxes (`[ ]`, `[x]`) and heading markers (`#`).
- Wikilinks become plain text: `[[Q4 Plan]]` becomes `Q4 Plan`, and `[[People/Ana|Ana]]` becomes `Ana`. Block IDs such as `^abc123` are removed.
- Other Markdown, such as `**bold**` and `` `code` ``, is sent as Markdown.
- Blank lines are skipped. The plugin sends every line with text, including lines that are checked.
- A task can have at most 2,000 characters. If a line is longer, the plugin sends nothing and shows a message.

## Setup

1. In Taskade, open [Settings → API](https://www.taskade.com/settings/api) and create a personal access token.
2. In Obsidian, open **Settings → Community plugins → Taskade**.
3. Paste the token in **Personal access token**.

![The Personal access token setting of the plugin](./images/settings.png)

## Requirements and disclosures

- **Account:** you need a Taskade account. The Taskade API works on every Taskade plan, including Free.
- **Network use:** the plugin sends requests to the Taskade API at `https://www.taskade.com/api/v1` and `https://www.taskade.com/api/v2`. It sends a request only when you run one of its commands. A request carries your token. The send command also sends the text of the lines that you send. The plugin sends nothing to any other service.
- **Token storage:** the plugin keeps the token in its plugin data file (`data.json` in the plugin folder of your vault). The file is not encrypted. If you sync your vault or keep it in Git, the token goes with it. The plugin never writes the token to the console.
- **No telemetry:** the plugin collects no usage data.
- **Rate limit:** the Taskade API accepts about 40 requests in 60 seconds for each IP address. The project list makes one request, plus one request for each workspace.
- **Platforms:** the plugin works on desktop and mobile. It needs Obsidian 1.13.0 or later.

## Development

```bash
npm install
npm run build   # type check, then bundle src/main.ts into main.js with esbuild
npm test        # unit tests (Node 22.18 or later)
npm run lint    # ESLint with eslint-plugin-obsidianmd
```

To test in a vault, copy `main.js` and `manifest.json` into `<vault>/.obsidian/plugins/taskade/`, then turn on the plugin in **Settings → Community plugins**.

`scripts/live-test.ts` runs the import and send code against the live Taskade API, outside Obsidian. It creates a scratch project in the workspace that you name, checks the results, and archives the project at the end:

```bash
TASKADE_TOKEN=<token> TASKADE_WORKSPACE_ID=<workspace ID> npm run live-test
```

The script prints each request and its status. It never prints the token.

## Links

- Taskade API documentation: https://www.taskade.com/docs
- Taskade API reference (OpenAPI): https://www.taskade.com/api/documentation/v1/json

## License

[MIT](LICENSE)
