# How this profile is built

`README.md` is written by hand, except for what sits between pairs of markers:

```md
<!-- profile:recent:start -->
<!-- profile:recent:end -->
```

`bun generate` rewrites those blocks from GitHub data, draws the images they
use into `assets/`, and writes one file per year to `reviews/`. A workflow runs
it four times a day and commits what changed. Move a pair of markers to move its
section, and delete the pair to drop it.

## Commands

| Command                              | What it does                                           |
| :----------------------------------- | :----------------------------------------------------- |
| `bun generate`                       | This year from GitHub, the past from its snapshots     |
| `bun generate --year 2024`           | Also rewrite the review of that year                   |
| `bun generate --all-years`           | Rewrite every review                                   |
| `bun generate --refresh --year 2024` | Take the snapshot of that year again, from GitHub      |
| `bun generate --refresh --all-years` | Take every snapshot again                              |
| `bun preview`                        | Render `README.md` as GitHub does, and open it         |
| `bun preview reviews/2026.md`        | The same for another file                              |
| `bun gallery`                        | Draw every card there is, with your data, and open it  |
| `bun gallery --fetch`                | The same, asking GitHub again for what it fetched      |
| `bun run check`                      | Format check, lint, type check and test, as CI does    |
| `bun run format`                     | Format the code, configs and this file, with `bun fmt` |

Generating and previewing need the `gh` CLI, signed in.

`mise.toml` pins the version of Bun, and `packageManager` in `package.json`
names the same one, which the workflows install. `bunfig.toml` holds new
versions of packages back for seven days, and makes `bun add` write exact
versions. `bun run check` lints with `bun lint`, and a warning fails it.

## Options

Everything is optional in `profile.config.json`. An option that is misspelled,
or of the wrong type, stops the run with a message that names it.

| Option                 | Default              | Meaning                                                                      |
| :--------------------- | :------------------- | :--------------------------------------------------------------------------- |
| `user`                 | the repository owner | Whose profile this is                                                        |
| `orgs`                 | `[]`                 | Organizations whose public repositories you worked on count as yours         |
| `exclude.repos`        | `[]`                 | Names, `owner/name` pairs or globs (`*-repro`) never shown, reviews included |
| `exclude.archived`     | `true`               | Keep archived repositories out of the README. Reviews always include them    |
| `privateContributions` | `false`              | Count contributions to private repositories. See below                       |
| `descriptionLength`    | `120`                | Cut descriptions at this length. `0` keeps them whole                        |
| `headingLevel`         | `3`                  | Heading level of the section titles                                          |

Only public repositories are ever read. Of an organization, a repository counts
as yours once you have committed to it or opened a pull request in it, in any
year: an organization you belong to holds the work of others too. Pull requests
merged in it are no longer "merged upstream".

Every section under `sections` takes `enabled` and `title`, and a section with
an empty title has no heading:

| Section         | Option        | Default           | Meaning                                                                                            |
| :-------------- | :------------ | :---------------- | :------------------------------------------------------------------------------------------------- |
| `activity`      | `cards`       | `year`, `history` | The cards to show, in order. See [Cards](#cards)                                                   |
|                 | `years`       | `12`              | Years in the `history` and `heatmap` cards, counting back from this one. `0` shows all             |
|                 | `table`       | `true`            | The numbers of every year under the cards, as a table that opens on a click                        |
| `recent`        | `style`       | `list`            | `list`, `cards`: a grid, two to a row, or `images`: a card per repository                          |
|                 | `limit`       | `5`               | How many repositories, most recently pushed first                                                  |
|                 | `show`        | the first four    | Any of `description`, `language`, `stars`, `pushed`, `weeks`. See [Commit times](#commit-times)    |
| `projects`      | `style`       | `compact`         | `compact`: one line per group. `list`: one line per repository. `columns`: the groups side by side |
|                 | `maxAgeDays`  | `365`             | Leave out repositories without a push for longer than this. `0` keeps them all                     |
|                 | `groups`      | `[]`              | See below                                                                                          |
| `releases`      | `limit`       | `5`               | How many, one per repository                                                                       |
|                 | `maxAgeDays`  | `365`             | Leave out older releases. `0` keeps them all                                                       |
|                 | `prereleases` | `false`           | Include prereleases                                                                                |
| `contributions` | `style`       | `list`            | `list`, `table`: a row per repository, with its avatar, or `images`: a card per project            |
|                 | `limit`       | `6`               | How many repositories, most recent merge first. `0` shows all of them                              |
|                 | `sinceDays`   | `365`             | How far back to look for merged pull requests                                                      |
|                 | `minStars`    | `0`               | Leave out repositories with fewer stars                                                            |
|                 | `exclude`     | `[]`              | Repositories to leave out, such as `my-employer/*`                                                 |
| `issues`        | `style`       | `list`            | As for `contributions`, of the issues you filed in public repositories of others                   |
|                 | `limit`       | `6`               | How many repositories, most recent issue first. `0` shows all of them                              |
|                 | `sinceDays`   | `365`             | How far back to look for issues                                                                    |
|                 | `minStars`    | `0`               | Leave out repositories with fewer stars                                                            |
|                 | `exclude`     | `[]`              | Repositories to leave out                                                                          |
| `reviews`       |               |                   | The links to the yearly reviews                                                                    |

A group of `sections.projects.groups`:

<!-- prettier-ignore -->
```json
{ "title": "GitHub Actions", "repos": ["action-*"], "topics": ["github-actions"], "archived": true }
```

`repos` come first, in the order given, and a glob adds its matches by stars.
`topics` add every repository that has one of them. `archived` lets archived
repositories into the group. The `columns` style shows the name of a repository
without its owner, to fit three groups side by side.

The yearly reviews, under `reviews`:

| Option        | Default   | Meaning                                                        |
| :------------ | :-------- | :------------------------------------------------------------- |
| `enabled`     | `true`    | Write them                                                     |
| `dir`         | `reviews` | Where to                                                       |
| `since`       | `null`    | First year. `null` starts from the year the account was made   |
| `topRepos`    | `10`      | Rows of the "Most active" table                                |
| `prereleases` | `false`   | Include prereleases                                            |
| `cards`       | `[]`      | Cards at the top of each review, drawn for its year. See below |
| `style`       | `list`    | `list`, or `images`: a card per new repository                 |

## Cards

A card is an image: an SVG file in `assets/`, in a light and a dark version, of
which GitHub shows the one that matches the reader's theme. In a wide window two
cards share a row, from one edge of the page to the other, and in a narrow one
each card has a row to itself. `bun gallery` draws every card there is, with
your data, into a page to choose from.

`sections.activity.cards` lists the cards of the activity section, in the order
they are shown:

| Card        | What it shows                                                                | Needs |
| :---------- | :--------------------------------------------------------------------------- | :---- |
| `year`      | This year so far: the total, public and private, and four numbers            |       |
| `history`   | A column per year, private contributions stacked on the public ones          |       |
| `heatmap`   | A row per year and a cell per week, darker for a busier week                 | days  |
| `skyline`   | The weeks of this year as columns, the busiest one marked                    | days  |
| `rhythm`    | How this year's contributions fall on the days of the week                   | days  |
| `records`   | Best day, longest streak, busiest week, and the days with something          | days  |
| `repos`     | Where this year's public commits went, a bar per repository                  |       |
| `languages` | This year's public commits by the main language of their repository          |       |
| `spans`     | The repositories created this year, each from its first day to its last push |       |
| `versus`    | Four numbers of this year so far, against last year by the same day          | days  |
| `treemap`   | Where this year's public commits went, a box per repository                  |       |
| `streak`    | The last 30 days as a strip, and how many in a row up to today               | days  |
| `dial`      | The repositories with the most public commits, each a ring around the year   |       |

The cards marked "days" are drawn from the count of each day. GitHub gives that
count with private contributions in it and no way to take them out, so these
cards are drawn only with `privateContributions` on, and skipped with a warning
otherwise. A card with nothing to show is left out.

The `dial` card is the `repos` and `spans` cards in one. The year goes once
around, January at the top, and each initial stands where its month starts. Each of the seven repositories with the most commits
is a ring, the first one outermost, with an arc from the day it was created (or
the first of the year) to its latest push, and its commits are a meter beside, in
the same colour. Your repositories and those of your organizations go by their
name alone.
More rings than seven could not be told apart, so the other repositories are one
last row: how many they are, and their commits together.

Under the cards, the numbers of every year are a table that opens on a click,
for readers who cannot use a chart. Every card also says what it shows in its
alternative text. With `table` off there is no table, and the alternative text
of the `history` card says the numbers of every year it shows instead.

With `style: "images"`, `recent` is a card per repository, linked to it,
`contributions` a card per project, linked to your merged pull requests there,
and `issues` a card per project, linked to the issues you filed there.
A card is easier to read on a phone than a table, but its text cannot be
selected or searched, and the whole card is one link.

### How cards are laid out

Markdown on GitHub takes no styles, so the rows are made with what a `<picture>`
can do. A `<source>` gives the image its width, and its `media` says from which
window width: half the page from 1100px up in the README, which has a column
beside it on the profile page, and from 768px up in a review.

A card is two pictures in the file, one for each case, and the one that is not
wanted shows `assets/gap.svg`, an empty image, at no width. One picture with
four sources would be simpler and would break: for a reader who has fixed a
theme, GitHub rewrites the `media` of every source that names a colour scheme,
and what it said about the width would be lost. Only the second picture carries
the alternative text, so a card is read out once.

The space between two cards is the same empty image, and each line of cards
ends inside a comment: a line break between two images would be a space as wide
as the font makes it, and push the second card to the next row.

### How a card is drawn

A card is a React component in `src/cards/`, built from [ui-sdk](https://ui-sdk.dev)
parts. Where ui-sdk has one that fits, the card uses it: Meter, Avatar,
Separator, Waterfall. Where it has none, the part is defined here, in
`src/cards/parts/`, the way ui-sdk defines its own:

| Part             | What it is                                                                 | Cards                          |
| :--------------- | :------------------------------------------------------------------------- | :----------------------------- |
| `ColumnChart`    | Columns on one scale, whole or stacked in segments, and ticks              | `history`, `skyline`, `rhythm` |
| `Heatmap`        | Rows of cells, each shaded by the step its value has reached               | `heatmap`                      |
| `SegmentedMeter` | One bar cut into parts, each as long as its share                          | `year`, `languages`            |
| `Stat`           | A number, its name and, against an earlier one, where it went              | `year`, `records`, `versus`    |
| `Treemap`        | Boxes inside boxes, each with the area of its value                        | `treemap`                      |
| `Streak`         | A mark per day, and the run of days that is still going                    | `streak`                       |
| `Sparkline`      | A chart without axes, a point per value                                    | the cards of `recent`          |
| `Dial`           | Rings around one centre, each with an arc on a scale that goes once around | `dial`                         |

A part takes numbers and says what it worked out in its markup: a `data-`
attribute for a state (`data-level`, `data-trend`, `data-current`), a CSS
variable for a size (`--column-chart-size`). It has no looks of its own. Those
are in `src/cards/styles.ts`, which reads the attributes and the variables.

`bun generate` renders a card once to a string, and wraps it, with the CSS it
needs, in an SVG file. Nothing runs in the image: the looks and the markup of
the parts remain, not what they do in a page.

Four things follow from a card being an image, and the tests hold them:

- It carries its own styles. Of ui-sdk's stylesheet only the rules of the parts
  in the card are kept, and of the cards' own (`src/cards/styles.ts`) only the
  rules that match.
- It cannot load anything. The avatars of the `contributions` and `issues`
  cards are fetched by `bun generate` and written into the file.
- Its text is drawn with the fonts of whoever looks at it, and those differ: the
  serif of a Mac is not the one of Windows, whose digits are uneven. So a card
  with large numbers carries their font, the digits of
  [Charis SIL](https://software.sil.org/charis/) and nothing else of it, which
  adds 2 KB. The file and its licence are in `src/cards/fonts/`. Any other
  character in a large number would come from the reader's own serif.
- Safari and the GitHub app on a phone misplace an element that is positioned,
  transparent or transformed once the image is scaled, so no card uses
  `position`, `opacity` or `transform`, and the parts of ui-sdk that do are put
  back in the flow. The same goes for a clipped shape and for an SVG inside the
  card. So the treemap is boxes that grow inside boxes, the sparkline is thin
  columns, and each ring of the dial is a gradient.

The `cards` and `columns` styles, which are tables and not images, put a dot in
front of each language, in the colour GitHub gives it. The dots are files in
`assets/lang/`.

Everything in `assets/` is written by `bun generate`, which also removes the
images that no card draws any more: change the drawing in `src/cards/`, not the
files. The card of a repository is named after it, as in
`assets/recent/owner--name-dark.svg`, so a card that changes place keeps its
file and only the README changes.

## Private contributions

With `privateContributions` on, the cards, the table and the reviews count the
contributions to private repositories too. GitHub gives them as one number per
year, and inside the count of each day: no repository and no title ever comes
with either, and nothing else is used. The count of a day is what the
contribution graph of your profile already shows.

A workflow run sees the number only when **Include private contributions on my
profile** is on, in the contribution settings of the profile. Without that
setting GitHub tells the number to you alone, so the workflow would need a
personal access token of yours: it uses the repository secret `PROFILE_TOKEN`
when there is one. That path has not been tried yet.

## Commit times

The `weeks` of the `recent` cards, a sparkline of commits per week with
`style: "images"`, are drawn from when each commit was made. `bun generate` asks
GitHub for that only when `weeks` is in the config: the commits you authored
this year on the default branch of each public repository of yours, and of each
one nothing but its time. Nothing is asked about private repositories, and the
times are not kept in the snapshots.

These commits are counted on the default branch as it is today. The count of
commits next to a sparkline is GitHub's count of contributions, which keeps what
was later squashed or rewritten, so the two can differ.

## Snapshots

`snapshots/<year>.json` holds what GitHub said about a year: the contribution
counts, the activity per repository, the pull requests merged and the issues
filed elsewhere, and the repositories and releases made in it. With
`privateContributions` on it also holds the count of each day, public and
private together. The reviews and the cards are drawn from these files.

A snapshot taken before the issues were kept gets them on the next run, and
nothing else of it changes. If the year had any, its review is written again to
list them, final or not.

A run asks GitHub only about the years whose snapshot is missing or not final,
which after the first run means this year alone. A year stays open for two weeks
after it ends, because a commit counts only once it is pushed. Its snapshot is
then taken one last time, marked final, and never again. So the past keeps what GitHub knew at the time, even for a repository
that is renamed or deleted later, and each run stays short.

`--refresh` takes a final snapshot again on purpose: after changing
`privateContributions`, `orgs` or `exclude`, which decide what a snapshot holds,
or to pick up a correction on GitHub. What GitHub no longer knows is lost from
that year when you do.

## Yearly reviews

`reviews/<year>.md` is written from the snapshot of the year. The review of the
current year is rewritten on every run, and so is the one before it for the first
two weeks of January. Then it is written one last time and marked final, and from then on it is left alone, so it keeps any
notes you add to it.

`bun generate --year 2024` writes a final review again from its snapshot, which
is how a change to the layout reaches the past. It discards what was added to
the file by hand.

### Cards in a review

`reviews.cards` puts cards at the top of each review: any of the cards of the
README, drawn as the year ended. A card about one year shows that year, and a
card that spans years, such as `history` or `heatmap`, stops at it. With
`reviews.style: "images"` the new repositories of the year are a card each,
linked to the repository, in place of a list. The rest of a review stays text:
it is the record, and text can be searched and followed.

- The images of a review are in `reviews/assets/<year>/`, next to it. They are
  drawn when the review is written and removed with it, so a final review keeps
  its images as it keeps its text.
- The review of the running year shows the README's own file of a card that
  the README draws the same, rather than a copy that would change with it every
  day. It gets its own copies when the year is over.
- A year that is over is drawn as seen from its last day, from the snapshots up
  to it.
- A year with fewer than seven days of contributions gets no card drawn from
  the days: one column is not a chart.
- A card of a new repository shows what the snapshot knows: no stars, and the
  colour of its language from the repositories of today.
- `spans` and `dial` read the latest push of a repository from GitHub as it is
  today, so in the review of an old year they say how long a repository has
  lived, not when it was worked on.

Whatever the token can see, the names and contents of private repositories are
never used.
