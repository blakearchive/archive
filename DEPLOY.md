# Building, deploying and going back

How the site is built, how a new version is put on a server, how the data is
imported, and how to return to the version before.

These notes were written in December 2026 for the project's test server. The
last section says which steps were run when they were written and which were
not. How the public site is deployed, and how a new server is set up, are
not described here.

This repository is public, so the names of servers, accounts and folders are
left out. The project's maintainers keep them in a private note that goes
with this file. The commands use these stand-ins:

| Stand-in | Meaning |
| --- | --- |
| `<server>` | the server's name for `ssh` |
| `$APP` | the application folder on the server. It is the Python virtual environment that the web server's configuration names. This repository is the folder `archive` inside it. |
| `$DATA` | the folder with the Archive's data: a checkout of the data repository |
| `<branch>` | the branch the server follows |
| `<site>` | the address of the site on that server, with `https://` |
| `<database user>` | the PostgreSQL user of the site |

The commands use the database name `blake_archive`. If `config.py` names
another database, use that.

On the server, set the two folders in every new session:

    APP=<the application folder>
    DATA=<the data folder>

They must be the folders the site itself uses. This prints only the two
lines of the settings file that name them, and no password:

    grep -E '^(wsgi_path|local_data_path)' $APP/archive/blakearchive/config.py

`wsgi_path` must be `$APP/archive` and `local_data_path` must be `$DATA`.

## The parts, and when a change to each goes live

| Part | What it is | A change goes live |
| --- | --- | --- |
| The browser application | `blakearchive/static/build/bundle.js`, built by `npm run build` from the TypeScript under `blakearchive/static`. The build folder is not in git: each machine builds it. | when a build writes the file |
| Pages, styles, pictures | `blakearchive/static/html/main.html` and `lightbox.html`, the CSS and the other files under `blakearchive/static` | at once when the checkout changes (`git merge`, `git pull`, `git switch`), before any build |
| The Python side | `run.py`, `wsgi.py` and `blakearchive/*.py` (Flask). Apache runs it through mod_wsgi. | when the mod_wsgi process restarts (see "The Python side") |
| Settings | `blakearchive/config.py`. Not in git: it holds the database password and the application's secret key. `blakearchive/config.py.example` shows the names. | when the mod_wsgi process restarts |
| The database | PostgreSQL tables, filled from `$DATA` by `import.py` and `homepageimport.py` | when an import runs |
| The search index | three Solr cores (`blake_object`, `blake_copy`, `blake_work`), filled from the database by `solrimport.py` | when that import runs |
| Files read from `$DATA` while the site runs | the XML files in `works/` (addresses under `/bad/`) and the exhibitions' pages | at once when the files in `$DATA` change |
| Images | a folder outside this repository, named in `config.py` | at once when a file changes |

Three things follow from this:

- Changing the checkout on the server is already part of a deploy. Pages and
  styles change at once. The browser application changes when the build ends,
  about a minute later. Until then visitors get the new pages with the old
  application.
- Python files that have been pulled are on disk but do not run yet. The
  mod_wsgi process restarts by itself after a set number of requests (500 on
  the test server), so they start to run at a moment nobody chooses. Do not
  pull Python changes that you are not ready to run.
- The Python side that runs is the one that was on disk when its process
  started. No address of the site says which commit that was. The start time
  of the process does (see "The Python side").

## What you need

- **Node.js and npm.** The site was built with Node 18.20 (test server) and
  Node 22.17 (a development machine), and on GitHub's machines with Node
  18.20, 22.23 and 24.22. From the same commit and the same
  `package-lock.json` all of them give the same `bundle.js`, byte for byte.
  `package.json` names, under `engines`, the Node versions that the build
  and unit-test tools say they accept (the browser checks need Node 22 or
  later). With another version `npm ci` prints a warning with the word
  `EBADENGINE` and goes on. It stops only if npm's `engine-strict` setting
  is on.
- **Python 3.9** with the packages in `requirements.txt`, in a virtual
  environment. On a server this is `$APP`, and mod_wsgi must be built for the
  same Python version.
- **`blakearchive/config.py`**, made from `blakearchive/config.py.example`.

## Building and testing on your own machine

    npm ci
    npm run build
    npm test
    npx tsc -p tsconfig.app.json --noEmit

- `npm ci` installs exactly what `package-lock.json` lists and removes
  `node_modules` first. It is needed the first time and after
  `package-lock.json` has changed. Do not use `npm install` for this: it may
  change the lock file.
- Run `npm ci` without extra options. `.npmrc` already sets the one this
  project needs. With `--ignore-scripts` the unit tests fail afterwards.
  npm 12 and later leave those scripts out by themselves unless
  `package.json` allows them (npm's command for that is
  `npm install-scripts approve`), so expect the same failure there. That
  was not tried: the project was installed with npm 10 and npm 11 only.
- `npm run build` makes the bundle the servers use (minified). `npm run
  build-dev` makes a readable one for debugging, and `npm run build-watch`
  rebuilds it after each change. Neither of those two belongs on a server.
- A build ends with `compiled successfully`. A build that fails says
  `compiled with ... error`, ends with an error status, and leaves the old
  `bundle.js` as it was.
- `npm test` runs the unit tests. The `tsc` line checks the types.

The server tests are in `test/`. Three of them need only Python 3.9 or later
and lxml. Run them from the repository folder:

    python3 -m unittest test.test_source_checks test.test_solr_query test.test_xml_safety

The other two need Flask and the site's other packages (see "The Python
side"). The checks on GitHub run all five (see "The checks that run on
GitHub"). The checks that load the built site in a real browser are
described in [test/browser/README.md](test/browser/README.md).

Note the checksum of the bundle you tested. It is the simplest check that a
server built the same thing:

    shasum -a 256 blakearchive/static/build/bundle.js     # macOS
    sha256sum blakearchive/static/build/bundle.js         # Linux

### The packages and their versions

`package-lock.json` fixes the version of every package, about 800 in all,
and `npm ci` installs exactly those versions. It leaves out the optional
packages that are made for other systems or do not build on the machine:
117 on the test server in December 2026, where npm reported
`added 678 packages`. `package.json` names an exact version
of each package the project asks for itself, so that a refresh of the lock
file cannot move those. The packages they bring with them can still move
when the lock file is refreshed: by `npm update`, by `npm audit fix`, or
when the file is deleted. Treat such a refresh like a change of version.

To change a version, on a development machine:

    npm install <name>@<version>
    npm run build
    npm test
    npx tsc -p tsconfig.app.json --noEmit

`npm install` rewrites both files. Commit them together. Always give the
version: `<name>` alone, or `<name>@latest`, takes the newest one there is.
`.npmrc` makes npm write the version exactly (`save-exact`). Without that
setting npm writes a `^` in front of it, and a later refresh of the lock
file may then pick a newer version.

Two limits, while the project uses Angular 17:

- TypeScript has to stay at 5.2, 5.3 or 5.4. `@angular/compiler-cli` and
  `@ngtools/webpack` both say so (`>=5.2 <5.5`).
- The `@angular/...` packages ask for each other at one and the same
  version, so change them together. `@ngtools/webpack` has a version number
  of its own and accepts any `@angular/compiler-cli` 17.

npm does not check these limits in this project: `.npmrc` turns that check
off (`legacy-peer-deps`, which another package needs). `npm install
typescript@latest` goes through without a word. Compare the version with
the limits yourself.

## The checks that run on GitHub

After every push to a branch that contains `.github/workflows/checks.yml`,
and for pull requests into such a branch, GitHub runs the checks in that
file on a fresh machine of its own. At present the development branch and
branches made from it contain the file. `master` does not, so nothing is
checked there. Pushing a tag such as `test-2026-12-08` starts a run as
well, if the tagged commit contains the file. A pull request from somebody
new to the repository waits, by GitHub's default setting, until a
maintainer approves its run.

- With Node 18, with Node 22 and with Node 24: `npm ci`, the type check, the
  unit tests and the build. The last step reports the checksum of the built
  `bundle.js`, with the exact Node and npm versions.
- With Python 3.9: `pip install -r requirements.txt` and the server tests,
  with a report of how many tests ran.

On GitHub a green tick or a red cross then stands beside the commit, and
the "Actions" tab lists all runs. Open a run to see which step failed. The
page shows what the step printed only after you sign in to GitHub. The
three checksums and the number of server tests are on the run's page under
"Annotations", for everybody. The checksums should be equal, and equal to
the one from your machine and from a server (see "Deploying to a server",
step 4). To run the checks again without a new commit, press "Re-run all
jobs" or "Re-run failed jobs" on the run's page. That needs a sign-in with
the right to push to the repository.

What the checks do not do:

- They stop nothing. A commit with a red cross can still be deployed, so
  look before you deploy.
- They do not load the site in a real browser. Those checks need saved
  answers that are not in the repository (see
  [test/browser/README.md](test/browser/README.md)).
- They use no database, no search index and no data.

GitHub can send a mail about a finished or a failed run to the person who
started it (who pushed). Each person sets this on github.com under
Settings, Notifications, "Actions".

The file names the system the checks run on (`ubuntu-24.04`), the Node and
Python versions, and three ready-made steps from GitHub, called actions
(`actions/checkout`, `actions/setup-node`, `actions/setup-python`), each
fixed to one commit with its version beside it. GitHub retires old systems
and old versions of its actions after some years. A run then prints a
warning, and later fails before any check starts. To renew an action, list
its versions, newest first:

    git ls-remote --tags --sort=-v:refname https://github.com/actions/checkout.git

Take the first line with a full number of the form `vX.Y.Z` (not `v7`
alone, not one with `-beta`). If a line with the same name and `^{}` at its
end stands beside it, that line's id is the commit: use that one. Otherwise
use the id on the line itself. Put the id after the `@` and the version in
the comment. Before moving to a new major version (from v7 to v8), read
"What's new" at the top of the action's page on github.com (for example
github.com/actions/checkout).

The server tests run on `ubuntu-24.04` because GitHub has Python 3.9 for no
newer system. When GitHub retires `ubuntu-24.04` (it announces this months
ahead on github.com/actions/runner-images, then makes runs fail for a few
hours at a time), the server tests can no longer run on GitHub until the
site moves to a newer Python. The Node checks can then move to a newer
system by changing `runs-on`.

## Deploying to a server

Before you start: the commit is pushed to `<branch>`, the tests pass on your
machine or the checks on GitHub are green for it, and you know the bundle's
checksum. GitHub's run reports it too.

**1. Look at what will arrive.**

    ssh <server>
    cd $APP/archive
    git status --short
    git branch --show-current
    git fetch origin
    git log --oneline HEAD..origin/<branch>
    git diff --stat HEAD origin/<branch> -- package-lock.json requirements.txt '*.py' blakearchive/config.py.example

`git status --short` must print nothing. If it lists a file, somebody changed
the checkout by hand: find out why before going on.

`git branch --show-current` must print `<branch>`. If it prints nothing, the
server is still on an earlier commit from a going back. Then use "Returning
to the branch" below instead of steps 1 to 3.

The last command shows whether packages, Python files or settings are among
the changes:

- It prints nothing: only the browser side changes. Go on with step 2.
- It lists `package-lock.json`: run `npm ci` in step 3.
- It lists `requirements.txt` or `.py` files: read "The Python side" first.
  (Files under `test/` are the tests. They do not run on the site.)
- It lists `blakearchive/config.py.example`: the commit may need a new
  setting. Read "Settings" first.
- It lists `blakearchive/models.py`: the tables may change. Nothing changes
  them but an import, so plan one right after the restart (see "Importing
  the data").

**2. Bring the checkout to the new commit.**

    git merge --ff-only origin/<branch>

This moves the checkout forward and refuses to do anything else. Pages and
styles are live from this moment.

**3. Build.**

    . ~/.nvm/nvm.sh     # only where Node comes from nvm, as on the test server
    npm ci              # only if step 1 listed package-lock.json
    npm run build

`npm ci` took about half a minute on the test server and does not touch the
files the site is serving. It may print `npm warn deprecated` lines, and its
last lines count `vulnerabilities` (known security problems in the
packages) and suggest `npm audit fix` and `npm audit fix --force`. All of
that is expected, and none of it stops the install or the build. Run
neither command on a server: they change the lock file and the packages,
and the checkout then no longer matches the commit. To act on them, change
versions on a development machine (see "The packages and their versions").

The build took about a minute on the test server and must end with
`compiled successfully`.

If the build fails, the site now has the new pages and the old application.
Do not leave it like that: repair it within minutes, or go back at once (see
"Going back").

**4. Check.**

    sha256sum blakearchive/static/build/bundle.js
    curl -s <site>/static/build/bundle.js | sha256sum

Both must give the checksum from your machine, or the one GitHub's run
reports for the server's Node version. The second line is what visitors
get. It has to be run from an address the site accepts, and the server
itself is one. Then open the site: the home page, a work, a copy, a search.
Reload a tab that was already open, so that it loads the new application.

If the checksum differs, the two sides built different code or different
packages. Compare `git log --oneline -1` and `git status --short` on both,
run `npm ci` on both and build again.

**5. Mark it,** if the project marks its deploys (see "Marking what was
deployed").

## The Python side

### What restarts it

Apache starts the Python side as a mod_wsgi process and keeps it running.
New Python files or new settings run only after that process has restarted.
It restarts:

- when `wsgi.py` gets a new modification time and a request arrives. This is
  the way to restart it on purpose;
- by itself after a set number of requests (500 on the test server);
- when Apache is restarted or reloaded. IT or the server's own routines may
  do that at any time.

To restart it on purpose and see that it happened:

    touch $APP/archive/wsgi.py
    curl -s -o /dev/null <site>/
    ps -eo pid,user,lstart,args | grep "[w]sgi:"

The `curl` line makes the request at which the process restarts. `ps` then
shows when the running process started: a time after your `touch` means the
new code runs. If `ps` lists several lines, other sites share the server.
The site's line is the one with the site's process name in brackets.

### Deploying a Python change

**1. Test the new commit in a separate copy** on the server, before the live
checkout changes. The copy needs a `config.py`, and its own example file is
enough: the tests use neither the database nor the search index.

    cd $APP/archive
    git fetch origin
    mkdir ~/blake-check
    git archive origin/<branch> | tar -x -C ~/blake-check
    cd ~/blake-check
    cp blakearchive/config.py.example blakearchive/config.py
    $APP/bin/python -m unittest test.test_http_security test.test_search_facets test.test_solr_query test.test_source_checks test.test_xml_safety
    cd ~
    rm -r ~/blake-check

The last line of the tests' output must be `OK`. If `mkdir` says the folder
exists, an earlier check was left behind: remove it with the last line and
start again.

The checks on GitHub run the same tests with packages installed fresh from
`requirements.txt`. Here they run with the packages the server has now. If
the commit also changes `requirements.txt`, try the new packages first, in
an environment of their own, before the `rm` line:

    python3.9 -m venv ~/blake-check-env
    ~/blake-check-env/bin/pip install -r ~/blake-check/requirements.txt
    ~/blake-check-env/bin/python -m unittest test.test_http_security test.test_search_facets test.test_solr_query test.test_source_checks test.test_xml_safety
    rm -r ~/blake-check-env

Use the Python version of the site's environment (`$APP/bin/python
--version`) in the first line.

**2. Deploy** as in "Deploying to a server", steps 1 to 4, but leave out
`git fetch origin` there: the commit you tested is then the one that
arrives.

**3. If `requirements.txt` changed,** note what is installed, install the
new packages into the site's environment and let pip check them:

    $APP/bin/pip freeze > ~/blake-pip-before-$(date +%Y%m%d-%H%M).txt
    $APP/bin/pip install -r $APP/archive/requirements.txt
    $APP/bin/pip check

`pip check` must print `No broken requirements found.` The first line is
for going back. (`Pipfile`, `Pipfile.lock` and `setup.py` also list packages
and do not all agree. The test server was set up from `requirements.txt`,
which names the same exact versions that `pip freeze` lists there: compared
on 7 December 2026.)

**4. Restart** with the three lines under "What restarts it". Then open the
site and try what the change was about.

Do steps 2 to 4 without a pause. Between them the process may restart by
itself and run the new Python files before you meant it to, and with the old
packages if step 3 is still to come.

### Settings

`blakearchive/config.py` is not in git and differs from server to server. If
a commit needs a new name in it, have the name added on the server before
the commit is merged. A name that the running code does not use does no
harm. Add the name to `config.py.example` in the commit.

On the test server the file belongs to the web server's user. The project's
account can read it and cannot write it, so the Library's IT makes the
change. Nobody else can read the file: keep it that way. Never put its
content into git, a ticket or a chat. To look at one setting, print only its
line, as with the `grep` line at the top of these notes.

## Importing the data

**Read this before running an import.**

- `import.py` first reads all the XML files. Then it removes every table of
  the site and creates them again, empty, and only then writes the new rows.
  While it writes, the site has no works. On the test server in November 2026
  the whole import took under a minute.
- If it stops with an error after the tables were removed, the site stays
  empty until an import succeeds or the database copy is put back.
- The table behind the home page's pictures is removed too. Only
  `homepageimport.py` fills it again, and it only adds rows: run it once
  after each `import.py`, never twice.
- `solrimport.py` empties each of the three search cores and fills it again
  from the database, one core after the other (about a minute in all). As
  far as the code shows, each core keeps answering with its old entries
  until its own part ends. That depends on the cores' settings, which IT
  keeps, and was not watched on a server.
- Each XML file in `works/` describes one copy. A file that cannot be read
  is skipped: the copy and its objects are then missing from the site, while
  the work still appears. The import goes on and ends without an error
  status. Only the log shows it.
- The site reads some files straight from `$DATA`. They change the moment
  `$DATA` changes, before any import.

So: agree on a time, note what is there now, copy the database, keep the
logs, and check the result.

**1. Give this import's files one name, and note the data that is there
now.**

    STAMP=$(date +%Y%m%d-%H%M)
    mkdir -p ~/blake-db-backups ~/blake-import-logs
    git -C $DATA status --short
    git -C $DATA log --oneline -1 | tee ~/blake-import-logs/data-before-$STAMP.txt

`git status` must print nothing. The last line writes down the commit of the
data that the site has now. Going back needs it.

**2. Copy the database.**

    pg_dump -h 127.0.0.1 -U <database user> -Fc -f ~/blake-db-backups/blake_archive-$STAMP.dump blake_archive; echo "status $?"
    pg_restore -f /dev/null ~/blake-db-backups/blake_archive-$STAMP.dump; echo "status $?"
    pg_restore -l ~/blake-db-backups/blake_archive-$STAMP.dump | grep -c "TABLE DATA"

The password comes from the account's `~/.pgpass`, where there is one;
otherwise `pg_dump` asks for it. Both status lines must say `status 0`. The
second command reads the whole copy without touching the database. The
third counts the tables in it: 17 in December 2026.

**3. Note the numbers before the import,** to compare afterwards:

    curl -s <site>/api/work/ | python3 -c 'import json,sys; print(len(json.load(sys.stdin)["results"]))'
    for core in blake_object blake_copy blake_work; do curl -s "http://127.0.0.1:8983/solr/$core/select?q=*:*&rows=0" | python3 -c 'import json,sys; print(json.load(sys.stdin)["response"]["numFound"])'; done

The first line counts the works (158 on the test server in December 2026).
The second counts the entries of the three search cores (6,083 objects, 378
copies and 158 works then). The second line works only on the server.

**4. Bring the new data into `$DATA`,** the way your server gets it. Where
`$DATA` follows the data repository, that is:

    git -C $DATA pull --ff-only

The files the site reads straight from `$DATA` are live from this moment.

**5. Optionally, check the XML files.** This only reads:

    cd $APP/archive/blakearchive
    ../../bin/python check_xml_safety.py $DATA

It parses every XML file under `$DATA` the old way and the way `import.py`
does now, and reports files that the two read differently or that cannot be
read.

**6. Run the three importers,** in this order, from the folder
`blakearchive` (`import.py` reads `static/xslt/source.xsl` from there), with
the environment's Python:

    cd $APP/archive/blakearchive
    ../../bin/python import.py $DATA > ~/blake-import-logs/import-$STAMP.log 2>&1; echo "status $?"
    ../../bin/python homepageimport.py $DATA > ~/blake-import-logs/homepageimport-$STAMP.log 2>&1; echo "status $?"
    ../../bin/python solrimport.py > ~/blake-import-logs/solrimport-$STAMP.log 2>&1; echo "status $?"

Each must print `status 0`. Stop at the first one that does not, and see
"Going back".

**7. Check the result.**

- The log of `import.py`. In November 2026 a good import logged
  `Error processing BAD` for five files in `works/` that are not copies
  (`__contents__.xml`, `aro.info.xml`, `illum.xml`, `pid.info.xml`,
  `specific.xml`) and a number of lines `info file does not exist`. Any
  other `Error processing` line names the file of a copy that is now missing
  from the site.
- The log of `solrimport.py` is a list of numbers, one for each object it
  put into the search. This must print nothing:

      grep -v '^[0-9]*$' ~/blake-import-logs/solrimport-$STAMP.log

  A line it prints is an object the search index refused. The script ends
  with `status 0` all the same.
- The numbers from step 3 again. Fewer works, copies or objects than before
  need an explanation.
- `curl -s <site>/api/featured_work/` must list pictures. An empty `results`
  means `homepageimport.py` did not run. The address always answers with 25
  pictures chosen at random, so it cannot show that the importer ran twice.
  The number of rows can:

      psql -h 127.0.0.1 -U <database user> -d blake_archive -tAc 'select count(*) from featured_work'

  It must be one less than the number of lines in
  `$DATA/csv/home-page-images.csv`, whose first line holds the column names.
- The site: the home page shows its pictures, the works menu is full, a work
  and a copy open, a search finds something.

The importers use the database named in `config.py` and the Solr cores at
`http://127.0.0.1:8983`. There is no way to try an import without replacing
the live data.

## Going back

### To an earlier commit

    cd $APP/archive
    git status --short
    git reflog -10
    git diff --stat <good commit> HEAD -- package-lock.json requirements.txt '*.py' blakearchive/config.py.example
    git switch --detach <good commit>
    . ~/.nvm/nvm.sh               # only where Node comes from nvm
    npm ci                        # only if the git diff line listed package-lock.json
    npm run build
    touch $APP/archive/wsgi.py    # only if the git diff line listed .py files or requirements.txt
    sha256sum blakearchive/static/build/bundle.js

- `git reflog` lists where the checkout has been, newest first. A deploy is
  a line that ends in `Fast-forward`. The line below it names the commit
  that ran before that deploy: that is `<good commit>`, or use a tag if the
  deploys were marked (see below).
- The `git diff` line shows what else goes back with the pages. If it lists
  `requirements.txt`, put the packages back before the `touch` line (see
  "Settings and packages"). If it lists `blakearchive/models.py`, the tables
  may not fit the older code: an import is needed as well.
- `git switch --detach` puts the checkout on that commit. Pages and styles
  go back at once, the browser application when the build ends.
- After the `touch` line, make a request and look at the process as under
  "What restarts it".
- Check as in "Deploying to a server", step 4.

Going back took about a minute on the test server, nearly all of it the
build.

### Returning to the branch

After a going back the server is on no branch. That is fine for a while.
Repair the branch on your machine (for example with `git revert <bad
commit>`), push it, and then on the server:

    cd $APP/archive
    git fetch origin <branch>:<branch>
    git diff --stat HEAD <branch> -- package-lock.json requirements.txt '*.py' blakearchive/config.py.example
    git switch <branch>
    npm ci              # only if the git diff line listed package-lock.json
    npm run build

- The `git fetch` line moves the server's copy of the branch to the repaired
  commit without touching any file. It refuses if the branch on the remote
  was rewritten instead of repaired: then ask whoever pushed it.
- `git switch` then takes the files straight from the good commit to the
  repaired one. The bad commit is never on disk again.
- If the `git diff` line lists `.py` files or `requirements.txt`, go on as
  in "Deploying a Python change", steps 3 and 4.
- Check as in "Deploying to a server", step 4.

### The data

If an import went wrong, there are two ways back. Both need the commit of
the data that was noted before the import, in
`~/blake-import-logs/data-before-<stamp>.txt`.

**Import again from the data that was right.**

    git -C $DATA switch --detach <the noted commit>

Then run the three importers again ("Importing the data", step 6).
`git -C $DATA switch -` returns the data folder to its branch later.

**Put the database copy back,** then fill the search index from it:

    ls -t ~/blake-db-backups | head -3
    pg_restore -h 127.0.0.1 -U <database user> -d blake_archive --clean --if-exists --single-transaction ~/blake-db-backups/<file>; echo "status $?"
    cd $APP/archive/blakearchive
    ../../bin/python solrimport.py > ~/blake-import-logs/solrimport-$(date +%Y%m%d-%H%M).log 2>&1; echo "status $?"

`<file>` is the copy made before the import; the `ls` line shows the newest
copies. `--clean --if-exists` removes each table before putting the copy's
version in its place. With `--single-transaction` the restore either
succeeds as a whole or changes nothing: it must print `status 0`. Put
`$DATA` back to the noted commit as well, as above, so that the files the
site reads straight from it fit the database.

**This restore had not been tried when these notes were written.** Ask IT
for a spare database to try it in once, before you have to rely on it.

### Settings and packages

Before a change to `config.py`, have a copy of the old file kept outside the
repository folder, readable by the same users only. Going back is putting
the copy in its place and restarting. On the test server IT does both.

Packages go back by installing what was noted before the change, then
restarting:

    $APP/bin/pip install -r ~/blake-pip-before-<stamp>.txt
    $APP/bin/pip check

Packages that only the newer list asked for stay installed. They do no
harm.

## Marking what was deployed

A tag on each commit that was deployed and checked makes "the last good
version" a name instead of a search through the log. On your machine:

    git tag -a test-2026-12-08 -m "On the test server, checked" <commit>
    git push origin test-2026-12-08

`git tag -l "test-*"` then lists the deploys by name, which is by date. For
a second deploy on the same day add a letter: `test-2026-12-08b`. On the
server, after `git fetch origin --tags`, `git switch --detach
test-2026-12-08` goes back to one. When these notes were written the
repository had no tags.

## What belongs to the Library's IT

Ask IT instead of changing these on a server. Their configuration is managed
centrally, and a change made by hand is overwritten.

- Apache: the site's virtual host, the mod_wsgi settings, restarting Apache.
- Solr: the cores and their configuration. The folder `solr/` in this
  repository holds the configuration of each core. A change there reaches a
  server only through IT.
- PostgreSQL: the server, its users and databases.
- The Python version. Apache loads one mod_wsgi for all the sites of a
  server, so every Python site on it has to change version at the same time.
- The owner and permissions of `config.py`, and on the test server its
  content.

## If something goes wrong

| What you see | Likely cause | What to do |
| --- | --- | --- |
| A red cross beside a commit on GitHub | a check failed for that commit | open the run in the "Actions" tab and read the failed step. If only one Node version failed, compare it with the version on the server. If it looks like chance (a download that broke off, a time limit in a test), press "Re-run failed jobs": a second failure is real. Do not deploy until it is understood |
| A blank page, and `bundle.js` is missing | the first build in a new checkout failed, or the build folder was removed | `ls -l blakearchive/static/build/`, then `npm run build` and read its last lines |
| A blank page, and `bundle.js` is there | the new application fails in the browser | open the browser's console to see the error, then go back to the last good commit (see "Going back") |
| `npm ci` stops with `ERESOLVE` | `.npmrc` is missing or was overridden | run `npm ci` in the repository folder, without options |
| `npm ci` prints `EBADENGINE` | the Node version is not one the tools say they accept | compare `node --version` with `engines` in `package.json`. The install goes on. Builds were tried with Node 18.20, 22.17, 22.23 and 24.22 |
| The build fails | an error in the code, or packages that do not match the lock file | the old `bundle.js` is still being served, with the new pages. Read the error, run `npm ci`, build again, or go back |
| The connection to the server breaks during a deploy | the network, or a VPN that dropped | log in again. `git log --oneline -1` shows whether step 2 was done. Then do step 3 and step 4 again: a build can be repeated any number of times |
| The bundle's checksum differs from your machine's or GitHub's | a different commit, changes that were not committed, or different packages | `git log --oneline -1`, `git status --short` and `npm ci` on both sides, then build again |
| The old site still shows in a browser | the tab was open before the deploy | reload the page |
| A Python change does not show | the mod_wsgi process has not restarted | the three lines under "What restarts it" |
| The site shows no works | an import is running, or it failed after the tables were removed | wait for the import. If it failed, see "Going back", "The data" |
| The home page has no pictures | `homepageimport.py` did not run after `import.py` | run it once |
| Searches find nothing | `solrimport.py` failed, or did not run after an import | read its log, run it again |
| `git branch --show-current` prints nothing | the server is still on an earlier commit from a going back | "Returning to the branch" |
| `git merge --ff-only` refuses | the branch on the remote was rewritten, or a file changed by hand is in the way | `git status`, and ask whoever pushed |

## How these notes were checked

Run on the test server unless a development machine is named:

- Building, and comparing the bundle's checksum between a development
  machine (macOS, Node 22.17) and the test server (Linux, Node 18.20): equal
  on 7 December 2026, for the two commits compared.
- A build with a deliberate error, on a development machine: it ended with
  an error status and left the old `bundle.js` untouched.
- The deploy steps 1 to 4, including the checksum of the file as served, on
  7 December 2026: once with no new commit waiting, and once with a new
  commit that changed only text files.
- Going back and returning, on a development machine between two commits
  with different bundles: the older commit gave its own bundle, and
  returning gave the first checksum again.
- "To an earlier commit" and "Returning to the branch" as written, on the
  test server, between commits with the same site code and with a new
  commit arriving on the way back.
- The server tests in a separate copy: 77 tests, `OK`.
- `touch` on `wsgi.py`, once, on 7 December 2026: the new Python code
  answered afterwards. The `ps` line, separately.
- `npm ci` on the test server, last on 7 December 2026, after the versions
  in `package.json` were made exact. It took 28 seconds and left the
  checkout unchanged. Each installed package then had the version the lock
  file names, and the build gave the same bundle as before.
- The exact versions in `package.json`, on a development machine on
  7 December 2026. In a copy of the two files, with `--offline` and
  `--package-lock-only` or `--dry-run`, so that nothing was installed or
  downloaded: npm's own rewrite of the lock file left it as it was;
  `npm ci` accepted the two files, and refused them when `package.json`
  named a version the lock file does not hold; a made-up Node range gave
  the `EBADENGINE` warning, and stopped `npm ci` with `engine-strict`; with
  `save-exact`, `npm install rxjs` wrote the version without a `^`;
  `npm install typescript@latest` went through unchecked. In the
  repository: the build gave the same bundle as before, and the unit tests
  and the type check passed.
- The Node versions under `engines`, against what each package in the lock
  file says it accepts.
- The checks on GitHub, first on 7 December 2026: all four jobs passed, in
  under two minutes. Node 18.20.8 with npm 10.8.2, Node 22.23.5 with npm
  10.9.9 and Node 24.22.3 with npm 11.19.1 each built the same bundle as
  the development machine and the test server. The server tests ran with
  Python 3.9.25 and packages installed fresh from `requirements.txt`: 77
  tests. Without a sign-in the run's page showed the four reports under
  "Annotations", and asked for a sign-in before showing what the steps
  printed.
- The listing of an action's versions with `git ls-remote`, as written.
- A connection that broke during the build, on 8 December 2026. After
  logging in again the checkout was at the new commit and clean, and no
  build was running. Building again and step 4 gave the same checksum.
- The database copy with `pg_dump` (November 2026), and reading and listing
  it with `pg_restore -f /dev/null` and `pg_restore -l` (December).
- The three importers in the order given, once, in November 2026. The check
  of the `solrimport.py` log with `grep`, on that import's log.
- The `grep` line for the two folder settings.

Not run:

- The restart as three lines in a row (`touch`, `curl`, `ps`).
- Putting a database copy back with `pg_restore`.
- The `psql` count of the home page's rows.
- `git pull` in the data folder, and going back to an earlier data commit.
- Installing with pip since the environment was first made: the trial
  environment, installing after a change of `requirements.txt`, and going
  back to earlier packages.
- Going back across a commit that changes Python files, packages or
  settings.
- Changing a package's version for real with
  `npm install <name>@<version>`, `npm update` and `npm audit fix`.
- `npm ci` on a development machine since the versions were made exact
  (only its dry run).
- Installing with npm 12 or later.
- On GitHub: a run for a pull request or for a tag, a run that fails, and
  running a run again.
- Tags.
- Anything on the public site's server.
