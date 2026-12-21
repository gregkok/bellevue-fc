# Bellevue United FC

The public club website runs on GitHub Pages at [bellevueunited.se](https://www.bellevueunited.se).

## Publishing content

Send a publishing request with the announcement, match details, or final Player of the Week screenshot. A poll screenshot needs the match date and the count for every candidate. If two matches share a date, include the pitch or start time. Club managers decide how to award a tie.

| Content | File | Update |
| --- | --- | --- |
| News | [data/news.json](data/news.json) | Add or edit a record with a stable ID, publication date, category, title and summary. Article text, an image and a registration button are optional. Use `\n` between paragraphs. Set `expirationDate` to the last day registration is open. |
| Events | [data/events.json](data/events.json) | Add or edit a record with a stable ID, title, type and date. Use `null` for an unannounced date and local 24-hour times for a scheduled event. The Upcoming and Past tabs use the Stockholm calendar date. |
| Cups | [data/cups.json](data/cups.json) | Add completed Cups to `editions`, newest first. Give each a stable ID and title. Include the event date, winner, highlight and news `recapId` when known. A `photo` or `poster` can link to archived material. |
| Player of the Week | [data/leaderboard.json](data/leaderboard.json) | Add or replace one result under `polls`, keyed by the existing match ID or a stable ID based on its date. Keep the same key when correcting the result. Rankings use wins, then total votes, then name. |

Use `YYYY-MM-DD` dates. Put attached public images in `assets/images/` and reference them with `./assets/images/…` paths.

For an illustrated recap, set `image` and `imageAlt` for the lead picture. Optional `photos` entries each have `src`, `alt` and `caption`. The hero carousel uses the buttons in `.photo-set` in [index.html](index.html).

The [Cups tab](https://www.bellevueunited.se/#cups) credits each title to the team name used at that Cup. Teams with the same number of titles share a rank. If the players won earlier Cups under unknown names, mention them in the highlight. Only use `unassignedTitles` when the winning name is known but the edition is missing. When matching a win to an edition, reduce that team’s unassigned count by one and remove the row at zero. Omit unknown dates or winners. Dated Cups also appear in Past matches, so move a completed Cup out of `events.json` when adding it to the archive.

Each match poll stores the date, winner and aggregate count for each candidate. Include candidates who received zero votes. Example poll entry:

```json
"match-2026-12-05": {
  "date": "2026-12-05",
  "winner": "Alex",
  "votes": [
    { "player": "Alex", "count": 6 },
    { "player": "Juan", "count": 4 }
  ]
}
```

Use the existing spelling for returning players. Imported cumulative figures live in `historicalTotals`. Record a match tally only when its votes and win are outside those imported totals. The site calculates the current standings from the imported totals and the match tallies, so corrections replace the old contribution automatically. Publish candidate names and aggregate counts only. Keep screenshots and individual ballots out of this public repository.

After editing website CSS or JavaScript, run `node scripts/check-content.mjs --update-assets` and commit the updated URLs in `index.html` and `assets/js/site.mjs`. Each changed file gets a new URL so returning visitors load the matching styles and scripts. Content-only edits need no version update.

Run `node scripts/check-content.mjs` and `node --test`, preview via `python3 -m http.server 8000`, then open a PR or publish as requested. After publishing, check the GitHub Pages deployment and the affected section on the live site.
