# Handoff: Taskade plugin for the Obsidian Community directory

State on 2026-12-09: the plugin code is complete. The build, the unit tests, ESLint with `eslint-plugin-obsidianmd` 0.6.0 and a live test against the Taskade API pass. This repo is private. No release exists and nothing is submitted.

Delete this file before you make the repo public. The release assets leave it out.

## The submission route changed

Obsidian no longer takes plugin submissions as pull requests to `obsidianmd/obsidian-releases`. That repo has pull requests turned off, and a bot now writes `community-plugins.json`. The current route is the Obsidian Community directory at https://community.obsidian.md (docs: https://docs.obsidian.md/Plugins/Releasing/Submit+your+plugin). The directory needs an Obsidian account and a linked GitHub account. An automated review scans each release.

## What a person must do

1. Read the code: `src/`, `manifest.json`, `README.md`.
2. Check two choices: `"author": "John Xie"` in `manifest.json` and `package.json`, and the MIT `LICENSE`. Change them now if you want something else.
3. Optional: test in a vault. Run `npm install && npm run build`, copy `main.js` and `manifest.json` into `<vault>/.obsidian/plugins/taskade/`, turn on the plugin, add a token, then run both commands.
4. Delete this file:
   `git rm HANDOFF.md && git commit -m "Remove handoff notes" && git push`
5. Make the repo public:
   `gh repo edit johnxie/obsidian-taskade --visibility public --accept-visibility-change-consequences`
6. Turn on Actions and give the workflow token write access:
   `gh api -X PUT repos/johnxie/obsidian-taskade/actions/permissions -F enabled=true -f allowed_actions=all`
   `gh api -X PUT repos/johnxie/obsidian-taskade/actions/permissions/workflow -f default_workflow_permissions=write`
7. Create the release. Obsidian needs the tag to equal the `version` in `manifest.json`, with no `v` in front. Use `1.0.0`, not `v1.0.0`:
   `git tag -a 1.0.0 -m "1.0.0" && git push origin 1.0.0`
   The workflow `Release Obsidian plugin` builds `main.js`, writes a build provenance attestation for `main.js` and `manifest.json`, and makes a draft release with both files.
8. Publish the draft release:
   `gh release edit 1.0.0 -R johnxie/obsidian-taskade --draft=false --notes "First release: import open tasks from a Taskade project, and send selected lines to a Taskade project as tasks."`
   Make sure that the release has the assets `main.js` and `manifest.json`.
9. Submit the plugin:
   1. Sign in at https://community.obsidian.md with an Obsidian account.
   2. Under **GitHub**, select **Connect** and link the `johnxie` GitHub account.
   3. Open **Plugins**, select **New plugin**, and enter `https://github.com/johnxie/obsidian-taskade`. Owner: yourself, or a Taskade organization if you make one.
   4. Agree to the developer policies, then select **Submit**.
   5. Wait for the automated review. Fix each error, then publish a new release with a higher version (for example `1.0.1`, after `npm version patch`).
10. Edit the listing (**Edit listing**): payment type **Free** (the plugin works on every Taskade plan), a category such as productivity or tasks, and up to 5 desktop screenshots at 1200 by 800 pixels. You can take the screenshots in step 3.

## Entry that the directory writes

The directory reads `manifest.json` at the head of `main`. After it publishes the plugin, its bot adds this entry to `community-plugins.json`. You do not add it by hand:

```json
{
	"id": "taskade",
	"name": "Taskade",
	"author": "John Xie",
	"description": "Import open tasks from a Taskade project as a Markdown checklist, and send selected lines to a Taskade project as tasks.",
	"repo": "johnxie/obsidian-taskade"
}
```

The ID `taskade` was free in `community-plugins.json` and `community-plugins-removed.json` on 2026-12-09. The directory rules: the ID must be unique and must not contain `obsidian`, and the name must not contain "Obsidian" or "Plugin".

## AI-assistance rule

Obsidian's developer policies, submission requirements, plugin guidelines and directory FAQ have no AI-assistance or disclosure rule. Some entries in `community-plugins.json` add a sentence such as "Created with the help of AI" to their description by choice.

## What the review checks, and the state here

| Item | State |
|---|---|
| `README.md`, `LICENSE` (MIT), `manifest.json` in the repo root | Present |
| `manifest.json`: `id`, `name`, `version`, `minAppVersion`, `description`, `author`, `isDesktopOnly` | Present. `minAppVersion` is `1.13.0`, the first version with `getSettingDefinitions()`. `isDesktopOnly` is `false`: no Node.js or Electron API |
| Description: 250 characters at most, ends with a period, no emoji, starts with an action | 120 characters |
| No `fundingUrl` | None |
| No default hotkeys | None |
| No plugin ID or plugin name in command IDs and names | `import-open-tasks`, `send-selected-lines` |
| No `innerHTML`, `outerHTML` or `insertAdjacentHTML` | The suggestion rows use `createDiv` |
| `requestUrl`, not `fetch` | `src/http.ts` |
| No global `app`, no console logging, no sample code | None |
| Settings: sentence case, no top heading, `getSettingDefinitions()` | One setting, a masked token field |
| Disclosures in the README: account, network use | Present |
| Build: the scanner runs `npm run build` | `tsc -noEmit -skipLibCheck && node esbuild.config.mjs production` |
| Release assets and attestation | From the release workflow (step 7) |
| ESLint `eslint-plugin-obsidianmd` 0.6.0, recommended config | 0 errors, 0 warnings |

## Questions a reviewer can ask

- Why not `SecretStorage` for the token? The plugin keeps the token with `saveData()`, so it syncs with the vault. `SecretStorage` keeps it on one device. A move to the `secret` setting type needs `minAppVersion` 1.13.2.
- Why `minAppVersion` 1.13.0? The settings tab uses `getSettingDefinitions()`, as Obsidian's migration guide recommends for new plugins (Path A).
