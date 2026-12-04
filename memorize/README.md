# Memorize

A small website for learning poems and speeches by heart, built for two students, ages 10 and 11, working on a desktop Mac in Safari.

Published address (once merged into the branch GitHub Pages serves): https://fh5t2cm22y-hub.github.io/Finn_school/memorize/

This app lives in its own folder. It shares no code and no saved data with Element Match, the other app in this repository.

## Version 1 features

- Two works: Longfellow's "Paul Revere's Ride" (130 lines, 16 sections) and Lincoln's Gettysburg Address, Bliss copy (10 sentences, 33 phrases).
- Practice one line (or phrase) at a time, building up from the start of the section, in seven modes: Read, Focus, Hide 25%, Hide 50%, Hide 75%, First letters, and No text.
- Hidden words are chosen by a fixed pattern that stays the same until the student asks for a new pattern. Any hidden word can be shown by pressing it.
- "I recited this" records saying a section aloud.
- Typed tests of one section or the whole work, with no reference text, hints, or timer.
- Two scores: a memory score (words in the right order; capitals and punctuation ignored) and an exactness score (capitals, punctuation, and poem line breaks count).
- A word-by-word comparison that marks missing, extra, and changed words with text and lines, not color alone.
- Section status: Not started, Learning, Developing, Nearly memorized, Mastered (95% or more on a typed test).
- Review reminders: a tested section comes back for review after 2, 4, 8, 16, 32, then 60 days while it keeps passing, and the next day after a score below 95%.
- Progress saved in the browser, with backup to a file, restore from a file, and reset.

## How scoring works

- **Memory score** = (words in the passage minus edits) / words in the passage, never below 0%. An edit is a missing word, an extra word, or a changed word. Word order matters.
- Before comparing, both texts are normalized: capitals, punctuation, and dashes are dropped, curly and straight apostrophes are treated alike, and "cannot" counts as "can not" (the Bliss copy has "can not").
- Joined, split, and hyphenated forms of a word all match: "battle-field", "battlefield", and "battle field"; "to-night" and "tonight"; "forevermore" and "for evermore".
- Accepted spelling variants match, for example "sombre" and "somber", "hoofs" and "hooves", and numbers written as figures ("75" for "Seventy-Five"). The list is `SPELLING_GROUPS` in `js/text-utils.js`. Other misspellings count as changed words.
- **Exactness score** uses the same formula over words with their capitals, each punctuation mark, and, for the poem, line breaks. A hyphen, a double hyphen, and an em dash count as the same mark, and so do curly and straight quotes.
- Scores are kept to two decimals and always **rounded down** for display, so a score shown as 95% always meets the 95% mastery mark.
- Status uses the student's best memory score, not the latest one.
- A whole-work test can only raise a section's best score. A section that scores 95% or more within a whole-work test counts as a passing review. Sections the student did not reach in the test are left alone.
- Answers longer than three times the passage plus 50 words are refused, so a large paste cannot freeze the page.

## Technology

Plain HTML, CSS, and browser JavaScript, loaded as classic scripts with `defer`. There is no framework, no package manager, no build step, and no server. No fonts, scripts, or images come from other sites. A Content Security Policy in each page blocks connections to other sites.

## Files

```text
memorize/
  index.html        the app
  test.html         browser tests
  README.md
  .gitignore        keeps backup files out of the repository
  css/styles.css
  js/content.js     the two texts and helpers for joining them
  js/text-utils.js  normalizing and word splitting
  js/scoring.js     memory and exactness scores, status rules
  js/storage.js     saved data: checking, saving, export, import, review schedule
  js/practice.js    practice modes, word hiding, first letters
  js/testing.js     running a typed test and the per-section breakdown
  js/ui.js          small page-building helpers
  js/app.js         screens, routing, keyboard handling
  js/tests.js       the tests that test.html runs
  assets/favicon.svg
```

Scripts load in this order: content, text-utils, scoring, storage, practice, testing, ui, app. They share one global object, `window.MemorizeApp`.

## Previewing on your own computer

Use a simple local web server rather than opening the file directly. On a Mac, in Terminal:

```bash
cd path/to/Finn_school
```

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/memorize/ in Safari. Python is only a convenience for previewing; the published site does not need it.

## Publishing on GitHub Pages

GitHub Pages is already turned on for this repository (Element Match is served from it). To publish:

1. Merge this work into the branch GitHub Pages publishes (usually `main`), and push it.
2. Open the repository on GitHub and choose **Settings**.
3. Choose **Pages**.
4. Under **Build and deployment**, the source should be **Deploy from a branch**.
5. The branch should be the one from step 1, with the **/ (root)** folder.
6. Choose **Save** if you changed anything, then wait a minute or two for publishing to finish.
7. Open https://fh5t2cm22y-hub.github.io/Finn_school/memorize/.
8. Run the Safari checks below.

All paths in the app are relative, so it works from the `/Finn_school/memorize/` folder. No custom GitHub Actions workflow is needed.

## Safari checks

These were not run in Safari while building the app; they need to be done on the Mac. Before you start:

- To use the Tab key to move between buttons and links, turn on Safari, Settings, Advanced, "Press Tab to highlight each item on a webpage".
- To see errors, turn on Safari, Settings, Advanced, "Show features for web developers", then use Develop, Show Web Inspector, Console.
- Use a normal window, not a Private window. Private windows do not keep saved data.

Checklist:

1. Open the published address directly.
2. Enter a name; reload; the greeting keeps the name.
3. Open both works and look through every section; poem line breaks show correctly; the address shows "Bliss copy" and ends with "shall not perish from the earth."
4. Practice the first section in each of the seven modes. Check that the hidden words stay the same when you leave a Hide mode and come back, and change after "New pattern".
5. Take a perfect section test (100%), then one with a word left out, an extra word, and a misspelling, and read the comparison.
6. Take a whole-poem test and confirm the page does not freeze.
7. Confirm that 95% shows "Mastered" and 94% shows "Nearly memorized".
8. Quit Safari, reopen it, and confirm progress is still there.
9. Settings: save a backup file. If Safari opens it in a tab instead of saving it, use File, Save As.
10. Reset all progress (confirm), then restore the backup and confirm progress returns.
11. Try to restore a file that is not a backup (any other `.json` file, or a text file renamed to `.json`); it should be refused and nothing should change.
12. Use the keyboard alone: Tab through a practice page, use the Left and Right arrow keys to move between lines, and check that the focused item always has a visible outline.
13. Zoom to 200% (Command and + several times) and check that pages still read well.
14. Make the window about 1024 by 768 and check each screen.
15. Watch the Web Inspector console for errors, and the Network tab for requests to any site other than github.io.
16. Sign in to the other student's Mac account and confirm the app starts fresh there.

## Saved data and privacy

- Everything is saved in the browser under one key, `memorizationApp.v1`. The app never reads, changes, or clears any other key. Element Match uses `elementMatch.v1` on the same site, and the two never touch each other's data.
- Saved: the display name, practice records, best and latest scores, review dates, and short summaries of the last 200 tests (scores and counts, not the typed answers).
- Nothing is sent anywhere. There are no accounts, cookies, or analytics.
- Each Mac account has its own Safari data, so each student has separate progress.
- Browsers can clear saved site data. Clearing Safari's history removes it, and Apple has said Safari may remove a site's saved data after seven days of Safari use without a visit to that site. The app reminds the student to save a backup every week.
- Do not commit backup files to this repository. They hold a student's name and scores. The `.gitignore` in this folder ignores files named `memorization-progress-*.json`.

## Backup and restore

- **Back up:** Settings, "Save a backup file". The file is named like `memorization-progress-NAME-2026-12-04.json` and goes to Downloads.
- **Restore:** Settings, "Restore from a backup", choose the file, check the name and date shown, then "Replace my progress with this backup" and confirm. Restoring replaces all current progress; it does not merge.
- Files over 2 MB, files from other apps, damaged files, and files from a newer version are refused, and current progress stays as it was.
- If the saved data in the browser is ever damaged, the app says so, offers to download the stored data, and lets you start over; it never erases the data on its own.

## Adding another work

1. In `js/content.js`, add an object to `WORKS`:
   - `id`: lower-case words joined by hyphens, never changed after release.
   - `contentVersion: 1`, `title`, `author`, `edition`, `sourceName`, `sourceUrl`.
   - `type`: `'poem'` or `'speech'`; `unitName`: `'line'` or `'phrase'`.
   - `sections`: each with a fixed `id`, a `title`, and `segments` (each with a fixed `id` and the exact `text`). For poems, mark each section that begins a stanza with `startsStanza: true`; for speeches, mark each section that begins a paragraph with `startsParagraph: true`.
   - For speeches, a phrase that ends with an em dash runs straight into the next phrase; any other phrases are joined with a space.
2. Copy the text from the source by script or by careful copy and paste, never from memory, and check it against the source.
3. In `js/tests.js`, update the content tests: the number of works, the expected IDs, and add the new work to `PINNED`. To get its fingerprint and word count, open `test.html` (the failing test reports the new values) or run this in the browser console on the app page:

   ```text
   MemorizeApp.textUtils.hashString(MemorizeApp.content.workText(MemorizeApp.content.getWork('your-id')))
   MemorizeApp.textUtils.primaryTokens(MemorizeApp.content.workText(MemorizeApp.content.getWork('your-id'))).length
   ```

4. Open `test.html` and make sure every test passes.

## Changing a text after release (contentVersion)

If you change any wording, punctuation, line break, or segmentation of a work:

1. Increase that work's `contentVersion` by one.
2. Update its fingerprint and word count in `PINNED` in `js/tests.js`.
3. Run `test.html`.

On the next visit, the app keeps progress only for sections whose text is unchanged (each section's text has its own fingerprint), resets the others, clears the work's best whole-work scores, and keeps the test history. Never reuse a section ID for different text.

## Running the tests

Open `test.html` in the same folder, either locally (http://localhost:8000/memorize/test.html) or on the published site. It runs 61 checks on normalizing, both scores, the texts, saving and loading, export and import, the review schedule, and word hiding, and shows each result. The tests use temporary storage keys and do not change saved progress.

## Known limitations

- The app was built and tested in Chromium on Linux, not in Safari. The Safari checks above still need to be done on the Mac.
- It is a learning aid, not a secure test: the text can be looked up or pasted. Scores depend on honest use.
- Misspellings outside the accepted list count as changed words in the memory score.
- The comparison shows words without punctuation. An extra word typed at the start of a line may be shown at the end of the line before it.
- Typing the whole poem (about 1,000 words) takes a long time for a young typist; section tests are the main path.
- Restore replaces progress; it cannot merge two sets of progress.
- One student per browser account. Two students sharing one Mac account would share one name and one set of progress.
- If the name has not been entered yet, a direct link to a page goes to the welcome page first, then to Home.
- The review schedule uses fixed steps; it does not adjust to each student.

## Source notes

Both texts were copied by script from the source pages on December 4, 2026, and compared character by character with those pages.

**"Paul Revere's Ride"**, Henry Wadsworth Longfellow (public domain). Source: Academy of American Poets, https://poets.org/poem/paul-reveres-ride. 130 lines in 14 stanzas, beginning "Listen, my children, and you shall hear" and ending "And the midnight message of Paul Revere." The source spellings and marks are kept: "sombre", "to-night", "Seventy-Five", hyphenated compounds such as "North-Church-tower", curly quotes, and em dashes. The 16 practice sections follow the stanzas, except that two stanzas are each split in two:

| # | Section | Lines |
|---|---------|-------|
| 1 | Introduction | 1–5 |
| 2 | The lantern signal | 6–14 |
| 3 | Crossing to Charlestown | 15–23 |
| 4 | The friend hears the troops | 24–30 |
| 5 | Climbing the church tower | 31–41 |
| 6 | The churchyard and the bridge of boats | 42–56 |
| 7 | Waiting on the opposite shore | 57–67 (first part of a stanza) |
| 8 | The two lanterns | 68–72 (rest of that stanza) |
| 9 | The ride begins | 73–80 |
| 10 | The Mystic River | 81–86 |
| 11 | Midnight at Medford | 87–92 |
| 12 | One o'clock at Lexington | 93–100 |
| 13 | Two o'clock at Concord | 101–110 |
| 14 | The fighting that followed | 111–118 |
| 15 | The cry through Middlesex | 119–124 (first part of a stanza) |
| 16 | The legacy | 125–130 (rest of that stanza) |

**Gettysburg Address, Bliss copy**, Abraham Lincoln (public domain). The National Park Service identifies the Bliss copy as the version on the south wall of the Lincoln Memorial and as the standard version: https://www.nps.gov/linc/learn/historyculture/gettysburgaddress.htm. The wording comes from Abraham Lincoln Online, https://www.abrahamlincolnonline.org/lincoln/speeches/gettysburg.htm, which prints dashes as "--"; here they are em dashes. That transcription was compared with the Wikisource transcription of the Bliss copy. They differ in one place: Wikisource has a comma after "brought forth". The manuscript image shows no comma there, so the text has none. The National Park Service page's own transcription differs in punctuation and capitals ("liberty", "battlefield", fewer commas), so it was not used for punctuation. The text has three paragraphs, as in both transcriptions, and keeps "Liberty", "battle-field", "final resting place", "under God", and "can not" (three times). It is divided into its ten sentences, with long sentences split into phrases.

Fingerprints of the full texts, checked by `test.html`: poem `990a5023` (994 words as the scorer counts them), address `3c3fbd97` (272 words).
