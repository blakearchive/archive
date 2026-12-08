# Browser checks

These checks load the built site in a real browser (Google Chrome, without a
window) and use it as a visitor would: with the keyboard, with the mouse, and
by address. They are the only checks in this repository that look at the
site the way a visitor does.

There are three suites:

| Suite | What it checks | Size |
| --- | --- | --- |
| `a11y` | Keyboard and screen-reader use of the work page, the copy page and the search page: the menu, the viewer's controls, pop-ups, focus order, visible focus, and what the browser's accessibility tree says about each control. | 9 checks, 136 steps |
| `titles` | The title of every kind of page (home, work, copy, search, static pages, exhibitions, preview, lightbox, cropper, new-window pages), reached by address, by link, by the search field and by Back and Forward; and what the page announces to a screen reader when it changes. | 17 walks, 58 steps |
| `shots` | Pictures of 18 screens at fixed window widths (1400, 1024, 800 and 600 pixels for pages; 1400 and 800 for opened menus and pop-ups), compared pixel by pixel with a reference set. | 56 pictures |

## What they cannot catch

- **The data is frozen.** The site's data (`/api` and `/images`) comes from
  answers of the project's test server that were saved in December 2026.
  A change on the server or in the data is invisible to these checks.
- **One browser.** Only Chrome, at fixed window sizes. Other browsers, other
  sizes, zoom and real screen readers are not tested. The accessibility tree
  is what a screen reader reads from, not what it says.
- **Nothing outside this machine.** The browser is not allowed to load
  anything but the local server. Parts of the site that come from other sites
  are left empty: the YouTube videos in the help pop-ups (an empty grey frame
  in the pictures), the cropping script on the lightbox and cropper pages,
  the zoom viewer's button images on the enlargement page, and the analytics
  script. Whether those work is not checked. Each result lists what was held
  back under `blockedRequests`. Because the video frame is empty, the
  help pop-up check (2C) no longer tests keyboard focus moving into and out
  of the embedded video: its steps still run, but focus never enters the
  frame.
- **Pictures compare against one moment.** A picture set shows the site as
  it was when the set was taken. Pictures depend on the machine, the fonts
  installed and the Chrome version that took them, so a reference set from
  another machine is of little use: take your own (see below). A few screens
  differ by a few pixels from one run to the next (see "Pictures that
  flicker").
- **Colour contrast, wording and layout quality** are not judged. A picture
  that differs only says that something changed; a person has to look.

## What you need

- **Node 22 or later.** The tools talk to Chrome with the WebSocket built
  into Node from version 22. On an older Node they stop with a message.
- **Google Chrome** (or Chromium). It is found in the usual place on macOS,
  Linux and Windows. Elsewhere, give its path in the `CHROME` environment
  variable, for example
  `CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.
- **The saved answers** in the work folder (see "Saved answers"). They do
  not come with the repository.
- **A built site.** The checks load the files in `blakearchive/static/build`,
  so build first:

      npm run build

No other packages are needed: the checks use only what comes with Node.

## Running the checks

Start the local server in one terminal and leave it running:

    npm run browser:server

It serves this checkout's `blakearchive` folder on http://127.0.0.1:8020 and
answers data requests from the saved answers. To serve another checkout or
port:

    npm run browser:server -- <checkout>/blakearchive <port>

If you use another port, tell the runner too: add
`--base http://127.0.0.1:<port>`, or set `BLAKE_PORT` for both the server and
the runner.

In a second terminal, run all three suites. The word after `--` is a label
that names the results:

    npm run browser:check -- mylabel

A full run takes about 13 minutes. To run one suite:

    npm run browser:a11y -- mylabel
    npm run browser:titles -- mylabel
    npm run browser:shots -- mylabel

The runner, `test/browser/run.js`, also takes `--ref <label>` (the picture set
to compare with, default `reference`; see "Reference pictures") and
`--base <url>` (another local port). Without a label, the time is used.

Run the npm commands from the repository folder. From any other folder, use
`npm --prefix <repository> run ...`, or call the scripts directly:
`node <repository>/test/browser/run.js <label>` and
`node <repository>/test/browser/server.js [<checkout>/blakearchive] [<port>]`.

At the end the runner prints a summary: steps passed, pictures taken,
pictures that differ from the reference set, requests sent to the upstream
server, and addresses that had no saved answer. It exits with 0 when every
step passed and every picture was taken. Only one run may go on at a time.

## Where results go: the work folder

Everything the checks produce or save goes into one work folder:
`test/browser/.work` (ignored by git). To put it elsewhere, set
`BLAKE_CHECK_DIR` for both the server and the runner. A relative path is
taken from the repository folder, not from the current folder.

| Folder | What is in it |
| --- | --- |
| `answers/` | the saved answers of the test server |
| `a11y/<label>/` | one result per check (`1A.json` ... `3C.json`) and `run.log` |
| `titles/<label>/` | one result per walk, `summary.json`, `run.log` |
| `shots/<label>/` | the pictures (`<screen>-<width>.png`), one report per picture, `manifest.json` |
| `shots/diff-<a>-<b>/` | pictures of the differences between two sets, and `summary.json` |
| `runs/<label>.txt` | everything the runner printed |
| `locks/`, `profiles/`, `generated/`, `pagecheck.log` | working files of the page tools |

The locks that keep to "two page checks at a time" are in the work folder.
Runs that use different work folders do not see each other's locks.

## Reference pictures

The picture comparison needs a reference set: pictures of a commit that is
known to be good, taken on your own machine with your own Chrome. No
reference set comes with the repository. Until you have one, the runner
leaves the comparison out and says so in one line.

The tools are always run from this checkout. Only the site being served
comes from the known-good commit, which goes in a second checkout next to
this one. (Older commits do not have these tools at all.) From the
repository folder:

1. Make the second checkout and build it:

       git worktree add ../blake-good <commit>
       cd ../blake-good && npm install && npm run build && cd -

2. Serve it with this checkout's server, on its own port:

       npm run browser:server -- ../blake-good/blakearchive 8030

3. In a second terminal, take the pictures. The default label the runner
   compares with is `reference`:

       npm run browser:shots -- reference --base http://127.0.0.1:8030

4. Stop that server. Start the server for this checkout
   (`npm run browser:server`, after `npm run build`) and run the checks.
   They are compared with `reference`; to use another set, add
   `--ref <label>`:

       npm run browser:check -- mytest

To compare two sets that already exist:

    npm run browser:compare -- reference mytest

Each picture that differs is listed with the number of pixels that differ and
the box that holds them; a picture of the differences (in red) is written to
`shots/diff-reference-mytest/`.

### Picture sets taken with the earlier tools

Picture sets taken with the earlier tools, before `test/browser` was added
(such as `tests1` on the machine where these checks were first written),
show the help pop-ups' YouTube player. New pictures show an empty frame
there (560 by 315 pixels) in `state-help-1400` and `state-help-800`. That is
not a change of the site.

### Pictures that flicker

Five screens may differ by a few pixels from run to run of the same build:
`search-top-600`, `state-compare-1400`, `exhibit-1400`, `state-compare-800`
and `copy-reading-1400`. A difference of a few pixels there is not a change.
Any other difference should be looked at. Areas that always vary can be left
out of the comparison in `suites/shots/masks.json` (with the reason).

## Saved answers

The site asks the project's server for its data (`/api/...`) and pictures
(`/images/...`). The local server answers these from files in
`<work folder>/answers/`: for each address one `<sha1>.json` (status,
headers, method, address, when it was saved) and one `<sha1>.body`, where
`sha1` is taken of `"<METHOD> <address>\n"` and the request body.

The set used for these checks was saved from the project's test server in
December 2026 (about 3,500 addresses in 7,000 files, 771 MB, mostly pictures). It is too large
for the repository. Ask the project's maintainers for a copy. Without it,
every data address answers with an error and nearly every step fails; the
server says so when it starts. To bring in a saved set, copy its files into
the `answers/` folder of your work folder (the files directly, not a folder
around them), then restart the server.

When an address has no saved answer, the local server answers with an error
that names the address, and lists it under `notSavedAddresses` at
http://127.0.0.1:8020/__harness/stats. Nothing is fetched. This replay-only
mode is the default.

The exhibitions list (`/api/exhibits/`) is not taken from the saved answers:
the server sends `fixtures/exhibits-api-sample.json`, the list as the site's
new backend code returns it (the test server ran older code when the answers
were saved).

## Asking the upstream server (BLAKE_UPSTREAM)

To save answers that are missing, the local server can ask the project's
server for them. Give its address in `BLAKE_UPSTREAM` when starting the
local server:

    BLAKE_UPSTREAM=https://<test server> npm run browser:server

Please be courteous to that server:

- Each address is asked for once: the answer is saved and used from then on.
  Server errors (500 and above) are not saved.
- At most 3 requests are in flight at a time, and their starts are at least
  150 ms apart. These limits are fixed in `settings.js`; do not raise them.
- `/__harness/stats` shows how many requests really left this machine
  (`sent`).
- Run only one server with `BLAKE_UPSTREAM` at a time: the limits are per
  server. A second one for the same work folder refuses to start.
- Only GET and POST are asked for. HEAD gets the saved GET answer; other
  methods are refused.
- Ask the server's keepers before running anything that would ask for many
  new addresses (for example, every object of every copy).
- The project's test site may only be reachable from the university's
  network.
- Keep answers from different servers apart: use a separate work folder
  (`BLAKE_CHECK_DIR`) for each.

## Settings

`settings.js` holds the places, ports and limits. These environment
variables change them:

| Variable | Meaning | Default |
| --- | --- | --- |
| `BLAKE_UPSTREAM` | the server asked for missing answers | not set: replay only |
| `BLAKE_CHECK_DIR` | the work folder (read by the server and the runner; a relative path is taken from the repository folder) | `test/browser/.work` |
| `CHROME` | the path of Chrome | the usual place for the system |
| `BLAKE_PORT` | the port of the local server (read by the server and the runner) | 8020 |

## What is where

| File | What it does |
| --- | --- |
| `settings.js` | places, ports, limits, finding Chrome, the Node check |
| `server.js` | the local server: the built site, saved answers, the gate to the upstream server |
| `run.js` | runs the suites, compares the pictures, prints a summary |
| `tools/pagecheck.js` | loads a page in headless Chrome, runs code in it, prints what happened |
| `tools/a11ycheck.js` | pagecheck with real key presses and the accessibility tree |
| `tools/shotcheck.js` | a11ycheck with a real mouse, for the pictures |
| `tools/shotdiff.js` | compares two PNG pictures pixel by pixel |
| `suites/a11y/` | the nine keyboard checks (`1A.js` ... `3C.js`), their shared code `lib.js`, `line.js` (one line per result), `run.js` |
| `suites/titles/` | the walks and expected titles (`lib.js`), `walks.js`, `summary.js`, `run.js` |
| `suites/shots/` | the screens (`screens.js`), their shared code (`lib.js`), `run.js`, `compare.js`, `masks.json` |
| `fixtures/exhibits-api-sample.json` | the exhibitions list served for `/api/exhibits/` |

The page tools refuse to load anything but 127.0.0.1 or localhost, let at most
two page checks run at a time with their starts 3 seconds apart, and do not
send requests to the analytics service (automated visits should not be
counted). Each page check uses a new, empty Chrome profile in the work folder,
removed when it ends.
