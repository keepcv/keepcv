# @keepcv/cli

Run [KeepCV](https://github.com/keepcv/keepcv) on your own machine. A career
data store that compiles into resumes: the store holds everything permanently,
and a resume is a selection over it.

> **Status: early development.** Available on npm. It serves the HTTP API
> and the web app, writes a resume out as a file, reports on what the store
> holds, and keeps a readable backup of the whole store beside it.

The package is `@keepcv/cli`; its executable is `keepcv`. Requires Node 24 or
newer. The package includes the built web app; no separate
web package or build tools are needed to run it.

## Usage

Start the published launcher without a checkout:

```sh
npx @keepcv/cli serve
```

It opens the store, runs any pending migrations, mints a session token for this
launch and prints where everything is:

```
  KeepCV is running.

  Open this, token and all:

    http://127.0.0.1:4319/#token=RmXk...

    Store   /home/ada/.keepcv
    Backup  /home/ada/.keepcv/store.json
    Token   RmXk...
```

**Open the URL it prints, not the bare address.** The token is in the fragment,
which your browser keeps to itself and never sends to a server; the app takes it
from there once and remembers it for the tab. Opening `http://127.0.0.1:4319`
with no fragment gets you a page saying so.

The API is on the same address, under `/v1`:

```sh
curl -H "x-keepcv-session: $TOKEN" http://127.0.0.1:4319/v1/profile
```

The contract is at `/v1/openapi.json`, which needs no token.

### Options

| Option | Default |
|---|---|
| `--port <number>` | `4319` |
| `--host <address>` | `127.0.0.1` |
| `--data-dir <path>` | `~/.keepcv` |
| `--auth <mode>` | `token` |
| `--origin <url>` | loopback only unless a public origin is supplied |

`keepcv --help` lists every command, and `keepcv --version` says what is
installed.

## Looking at the store without opening it

```sh
npx @keepcv/cli status
```

It says what the store holds, where the backup is and how old it is, which of
the three sign-in modes will actually work, and anything the store can see is
unfinished - a role with no end date, a point carrying no metric, a
certification about to expire:

```
  Store
    /home/ada/.keepcv
    41 records, 118 points, 3 resumes
    6 archived, 1 design of your own

  Backup
    /home/ada/.keepcv/store.json
    212 kB, written 4 minutes ago

  Sign-in
    A password is set in /home/ada/.keepcv/auth.json, so --auth password works.

  Worth a look
    2 records with no end date
    Kubernetes Administrator expires 2026-11-02
```

Like every command here it opens the store, runs any pending migrations and
closes it again. It writes nothing else.

## Reaching it from somewhere else

The default is one person on one machine, and the launch token is exactly right
for that. It is wrong the moment the store has to be reachable from your phone,
your other laptop or a box in a cupboard: it is minted per run, printed to a
terminal and held in memory, so it changes on every restart and cannot be typed
in. `keepcv serve` refuses to bind off loopback with nothing but that token.

**A password.** Set one, then serve behind it:

```sh
npx @keepcv/cli set-password
npx @keepcv/cli serve --host 0.0.0.0 --auth password --origin http://192.168.1.20:4319
```

The password is hashed with scrypt into `auth.json` in the data directory, mode
`0600`. Signing in sets a cookie that lasts thirty days and survives a restart.
Setting a password again ends every session there is. Sign-in is throttled to
five wrong answers a minute. The cookie carries `Secure` when `--origin` uses
HTTPS. The launcher itself serves HTTP; terminate HTTPS at your proxy.
Pipe it instead of typing it if you are scripting:
`echo "$PASSWORD" | npx @keepcv/cli set-password`.

**Or whatever is already in front of it.** If this is going behind Tailscale,
oauth2-proxy, Authelia, Cloudflare Access or a corporate gateway, let that thing
say who you are:

```sh
npx @keepcv/cli serve --auth proxy --proxy-header X-Forwarded-User --origin https://cv.example.com
```

The header is read **only** from `--proxy-from`, which defaults to `127.0.0.1`.
Point it at your proxy if the proxy is elsewhere, because anything that can
reach the port directly can otherwise set that header itself. `--proxy-user`
pins the one value it may carry.

`--origin` is the address opened in the browser, including its port when it
is not the scheme's default. It is required when binding off loopback, and
available on loopback for a reverse proxy. The proxy must preserve its public
Host header. Requests with another Host or a different Origin are refused;
forwarded host/protocol headers do not override this configuration. Use a
password or proxy mode for a public origin; token mode remains loopback only.

There is no account system here, and there will not be one. All three modes
answer the same single owner: this is your store, and the question is only
whether the request came from you.

## Writing a resume out

```sh
npx @keepcv/cli render "Staff engineer"
```

Any part of the name will do, as long as it names one resume; run it with no
name and it lists what the store holds. It writes one HTML file that carries its
own styling and fetches nothing, so it looks the same on a machine that has
never seen your store. Open it and print it to get a PDF: the page size, the
margins and the page breaks are all in the file already.

Nothing marked private travels in it. Evidence is not a field the resume
document has.

Successful exports record the exact selection and committed wording as a
resume version. Repeated exports of unchanged content reuse the current
version. Open wording drafts are not committed by exporting. Browser downloads
also attempt to record history, but remain available while the store is offline;
the app reports when a version could not be saved. Printing records the
document handed to the print dialog, including when the dialog is cancelled.
Exporting an existing version keeps using that version rather than capturing
the current resume.

After it writes the file it reads it back the way a machine would and says what
it found: an email address nothing can extract, a heading no system looks for, a
date with no year in it, or a template that moves the words around on the page.
It is a report, not a gate - the file is already written.

It also writes the same resume as [JSON Resume](https://jsonresume.org), for
piping into whatever else you run:

```sh
npx @keepcv/cli render "Staff engineer" --format jsonresume
```

That format has a fixed set of lists and one string per highlight, so some of
what your store holds has nowhere to go in it. It counts what that costs
**against this resume** - three metrics, one section with nowhere to file it -
and says so after writing the file. Anything at zero is left out, because a
warning printed every time is one nobody reads.

It also writes the same selection as a page to put online:

```sh
npx @keepcv/cli render "Staff engineer" --format site
```

One self-contained HTML file - a header, one card per entry, a jump list between
sections, and a dark scheme if the reader's machine asks for one. It fetches
nothing, like the resume, and it is called `index.html`, which is what a static
host looks for and what stops it overwriting the resume beside it. There is no
lint report on that branch: the linter is about what a machine reading a resume
gets out of it, and nothing here is going to one.

It carries the contact details this resume carries. What a stranger sees is
decided when the resume is composed.

And it writes the same resume as a Word document, or as LaTeX or Typst source:

```sh
npx @keepcv/cli render "Staff engineer" --format docx
npx @keepcv/cli render "Staff engineer" --format latex
npx @keepcv/cli render "Staff engineer" --format typst
```

These are for handing on to someone who wants to edit the thing themselves - a
recruiter who asks for a `.docx`, or your own typesetting once you want the page
to look like something this does not offer. The `.tex` loads only packages a
full TeX installation already has, and both it and the `.typ` define their look
at the top, so changing it is one place rather than every line.

What they cost is the design: the file sets itself, so the template you chose
and any section laid out as something other than a plain list are not carried.
Everything else is - every mark, every metric, every field. Nothing in this
tree compiles a `.tex` or a `.typ`, so building one is on you and your own
toolchain.

| Option | Default |
|---|---|
| `--format <name>` | `html`; `site`, `jsonresume`, `docx`, `latex` and `typst` are the others |
| `--out <path>` | the resume's own name, or `index.html` for a page |
| `--data-dir <path>` | `~/.keepcv` |

## Backing it up

The launcher writes `store.json` beside the data directory as it starts, every
few minutes while it runs, and again as it stops. It is the whole store in one
readable file - archived rows, superseded wordings and every resume version -
written whole and moved into place, so a crash mid-write leaves the previous copy
rather than half a file. A write that would change nothing is skipped, so an idle
store touches no disk.

The same two things on demand:

```sh
npx @keepcv/cli backup --out my-store.json
npx @keepcv/cli restore --from my-store.json --data-dir ./fresh
```

A restore only loads into a store nothing has been written to yet. It never
merges two career histories: that needs a review step in front of it, which is
what the import screen in the app is for. It says which of three things went
wrong rather than throwing - no file there, not a KeepCV backup, or a store that
already holds something.

| Option | Default |
|---|---|
| `--out <path>` | `store.json` beside the store |
| `--from <path>` | required, for `restore` |
| `--data-dir <path>` | `~/.keepcv` |

The data directory is where your career store lives. It is a PostgreSQL
database - real PostgreSQL, compiled to WebAssembly, running in-process with no
Docker and no daemon - and it is yours: `GET /v1/export` hands the whole thing
back losslessly and is never gated by anything.

The server binds to loopback unless you tell it otherwise, and it will not go
further with nothing but a launch token.

That token is minted per launch and held in memory, so it changes every time and
never lands on disk. A password does land on disk, hashed; the secret that signs
sessions sits beside it, and rotating it is what ending every session means.

## Support KeepCV

[Tip the maintainer on Ko-fi](https://ko-fi.com/nipunrautela) to support KeepCV development.

## Licence

MIT

## Guided setup

Run `keepcv setup` before `keepcv serve`. Both accept `--data-dir`; use the same
directory for both. Setup asks whether to configure each section:

- Server listen address and port.
- Sign-in with a launch token, password or trusted proxy; public origin for
  password/proxy, and trusted address/header/user for proxy sign-in.
- Optional OpenRouter chat, exact model ID, approved provider slugs and API key.

Skip a section to retain its current settings. Revisit AI setup and answer no to
"Enable AI chat?" to disable it. Ctrl+C or declining the final save writes
nothing. Piped/noninteractive setup refuses with an actionable message; `serve`
never opens prompts. Setup makes no network calls and does not validate a key
against the provider.

Settings are saved atomically to `config.json` inside the data directory with
private permissions (0600 on POSIX, restricted ACLs on Windows). A saved API key
is plaintext in this protected file; leave the key blank to supply
`OPENROUTER_API_KEY` through the environment instead. The environment overrides a
saved key. Passwords are hashed separately in `auth.json`. Neither credentials
nor launcher settings are part of native career-data exports. Back them up
separately if needed and never commit them.

`serve` reads saved settings on startup. Explicit flags override environment
variables, which override saved settings, then built-in defaults. An explicit
`--agent-config` or `KEEPCV_AGENT_CONFIG` replaces saved model routes. Advanced routes, native
PDF/image capability and hosted web policies use the existing
[agent configuration](../../packages/agent/README.md). The wizard starts with
text-only chat and no web access. Restart after changing settings.

## Environment variables

All string options have an environment equivalent. They use the same validation
and authentication restrictions as flags. Empty or whitespace-only `KEEPCV_*`
values are ignored. Settings are resolved for each command at startup; restart a
running server after changing its environment. `setup` uses the environment data
directory but saves only wizard answers, not runtime environment overrides.

| Environment variable | Option | Applies to |
|---|---|---|
| `KEEPCV_DATA_DIR` | `--data-dir` | Every command |
| `KEEPCV_PORT` | `--port` | serve |
| `KEEPCV_HOST` | `--host` | serve |
| `KEEPCV_ORIGIN` | `--origin` | serve |
| `KEEPCV_AUTH` | `--auth` | serve |
| `KEEPCV_PROXY_HEADER` | `--proxy-header` | serve with proxy auth |
| `KEEPCV_PROXY_FROM` | `--proxy-from` | serve with proxy auth |
| `KEEPCV_PROXY_USER` | `--proxy-user` | serve with proxy auth |
| `KEEPCV_AGENT_CONFIG` | `--agent-config` | serve; path to advanced JSON routes |
| `KEEPCV_FORMAT` | `--format` | render |
| `KEEPCV_OUT` | `--out` | render, backup |
| `KEEPCV_FROM` | `--from` | restore |

`OPENROUTER_API_KEY` remains the provider credential. A nonempty environment key
wins over a saved key; an empty string permits the saved key. Custom routes can
still name another credential variable through `apiKeyEnv`. Environment values
are never written to configuration by `serve`. Passwords continue to be set
through the masked prompt or stdin of `set-password`.

For example, in PowerShell:

```powershell
$env:KEEPCV_PORT = "5000"
$env:KEEPCV_DATA_DIR = "C:/keepcv-data"
keepcv serve
```

Or in a POSIX shell:

```sh
KEEPCV_PORT=5000 KEEPCV_DATA_DIR=./career-data keepcv serve
```

Flags take priority, so `keepcv serve --port 6000` overrides either example.
The launcher reads the process environment; it does not load a `.env` file
implicitly. Docker Compose can supply one through its documented interpolation
or `env_file` mechanisms. No environment variables replace commands, resume
selection, `--help` or `--version`.
