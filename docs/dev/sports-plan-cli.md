# Sports Plan CLI

Use the [web planner](https://trnvnt.com/en/export/#plan) for the guided workflow.
The optional terminal client runs the same two XLSX steps with Node.js 24 or later.
Use npx with Node.js 24 or later. No API key or local catalogue is required.

## Run

Download a [starter workbook](https://trnvnt.com/en/export/#plan). Fill in Plan, Goals and Parts. Save as XLSX and choose a new output name at each step.

```sh
npx sports-plan check
npx sports-plan phase-1 Strategy.xlsx Targets.xlsx
npx sports-plan phase-2 Targets.xlsx Training.xlsx
```

1. Check that the online catalogue includes movement patterns.
2. Run `phase-1` (aliases `step-1` and `library`) with the filled starter workbook. Select variants and display names when prompted.
3. Open Targets.xlsx, complete any unmatched exercises and enter sets, start, goal and optional added weight. Optionally fill in Focus and Weekly goal in Review. Save and close.
4. Run `phase-2` (aliases `step-2`, `daily` and `diary`). Choose equipment for weighted exercises. Check Review for weekly minute totals and editable suggestions in previously blank fields. Connect the finished workbook in Obsidian.

Each invocation downloads the current public manifest and catalogue over HTTPS from trnvnt.com. The client checks file length and SHA-256, then works in memory. Workbook contents, paths and choices stay local. The server sees ordinary requests for those two public files. No persistent cache, automatic updates or background sync. An unavailable or invalid catalogue stops processing.

## Automation

Pass `--json` to skip prompts. Noninteractive stdin does this automatically. Success prints a JSON summary with the catalogue release. Exit code 2 returns pending choices on stdout without creating an output. Supply a JSON object mapping each returned key to a candidate ID using `--choices answers.json`. Repeat if a further choice is needed. Other errors exit with code 1. Treat stdout as private because it can contain exercise names and output paths.

The CLI and this guide were developed with AI assistance from OpenAI.

## Prepare a release

Run `npm run build:cli` in the catalogue checkout. The standalone release assets are `cli-dist/sports-plan.cjs` and its SHA-256 file. For npm, set the CLI version in `scripts/build-cli.ts` before building. Run `npm pack ./cli-dist --pack-destination cli-dist` and inspect the archive. Test the tarball with `npx --package ./cli-dist/sports-plan-VERSION.tgz sports-plan check`. Publish only the verified tarball with explicit approval. Keep the root project private. The script includes the runtime libraries and license notices. The build rejects embedded catalogue data. Keep cli-dist outside the website deployment.

Before publishing, run the built client against the live API. Require a successful check and both workflow steps with German and English workbooks, including name and equipment choices. Verify the resulting diary in Sports. Run `sha256sum -c sports-plan.cjs.sha256` from the asset directory. A matching release number alone does not establish that the public catalogue includes the required fields.
