<p align="center">
  <img src="web/favicon.svg" width="96" height="96" alt="GFiles logo">
</p>

<h1 align="center">GFiles</h1>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshot-light.webp" alt="GFiles, light theme"></td>
    <td width="50%"><img src="docs/screenshot-dark.webp" alt="GFiles, dark theme"></td>
  </tr>
</table>

A web UI to browse, edit and manage the files in a folder on your server.
Inspired by [gtsteffaniak/filebrowser](https://github.com/gtsteffaniak/filebrowser), with an interface in the style of Google Drive.

A single Go binary with no external dependencies; the frontend is plain JavaScript embedded into the binary (`go:embed`).

## Features

- Grid with image previews and a list view with sorting (name / date / size), type filter and a 4-step size slider for rows and tiles
- "New" menu: folder, file upload, folder upload, new file with any name and extension
- Drag & drop: upload files and whole folders from the OS, move items into folders, onto breadcrumbs, "My Drive" or starred folders
- Marquee selection, Ctrl/⌘/Shift-click, context menu, action bar for the selection
- Context menu: Information, Open · Rename, Download, Move, Star, Pin, Create share link, Copy path, Compress, Extract, Permissions · Move to trash
- Archives (needs `bsdtar`, included in the image): compress files and folders to zip, 7z, tar.gz or tar with a choice of compression; extract zip (also with a password), 7z, rar, tar.\*, iso, gz and bz2 to a new folder or in place, never overwriting existing files. Runs in the background with progress and cancel. Encrypted 7z and rar are not supported
- Permissions editor: read/write/execute for owner, group and others, octal value, presets, "Executable" switch for files, setuid/setgid/sticky, owner and group (when GFiles runs as root), recursive for folders
- Rename, move and copy (folder picker dialog, Ctrl+C/X/V), download (folders and multi-selection are zipped on the fly)
- Trash with restore and "Undo" after delete; items are purged automatically after 30 days
- The whole storage is indexed at startup (in parallel) and once a day (`GFILES_INDEX_INTERVAL`); changes made through GFiles or outside of it are picked up on the fly
- Previews in the grid for photos and videos (a frame grabbed with ffmpeg, cached)
- Exact folder sizes in the list, counted like `du --apparent-size` (a hard-linked file counts once); disk usage meter like `df` with index status in the sidebar (hover it to see when the last index ran)
- Fast indexed search: exact, case-insensitive part of the name (the whole query, spaces included), from the open folder down through everything below it, suggestions while typing, filters by type, modification date, size and location; the search box also understands `type:video`, `ext:pdf`, `in:/folder`
- "Starred" in the sidebar: a view of starred folders plus a collapsible list of them, reordered by drag & drop
- "Pin" keeps files and folders above everything else inside their own folder, whatever the sorting; pinned items follow the common sorting among themselves
- Office files in the browser through [ONLYOFFICE Docs](https://www.onlyoffice.com/docs) (optional): Word, Excel and PowerPoint formats and PDF open in an editor inside GFiles and are saved back in place; co-editing; works through share links too (view-only or editable)
- Share links for people without an account: view & download only, or edit too (upload, new folder, rename, move, delete to trash); optional expiry (an hour, a day, a week, a month or a date); QR code for every link (downloadable as PNG); a "Share links" section to manage them; shared items get a link icon in the list
- Full breadcrumb path to the current folder
- Viewer: images, video, audio, PDF, text/code with line numbers, rendered Markdown; ← → navigation
- Built-in text editor (Tab/Shift+Tab, auto-indent, Ctrl/⌘+S)
- Details panel (folder size, number of files, permissions)
- Drive-style upload queue with progress and cancel
- Settings: theme (system, light or dark), open items with one click or a double click; the app version is shown at the bottom
- Responsive layout for phones
- Keyboard shortcuts: `/` search, `Delete` move to trash, `F2` rename, `Ctrl+A`, `Ctrl+C/X/V`, `Enter` open, `Backspace` go up, `Alt+C` new folder, `Alt+U` upload files, `S` star/unstar a folder, `P` pin/unpin

## Configuration (environment variables)

| Variable | Default | Description |
|---|---|---|
| `GFILES_ROOT` | `/data` | Folder with the files |
| `GFILES_ADDR` | `:13000` | Listen address and port |
| `GFILES_USER` | `admin` | Login |
| `GFILES_PASSWORD` | — | Password. If empty, a random one is printed to the log at startup |
| `GFILES_SECRET` | random | Session signing key; set it so sessions survive restarts |
| `GFILES_NOAUTH` | `false` | Disable login (when auth is done by a reverse proxy) |
| `GFILES_READONLY` | `false` | Read-only mode |
| `GFILES_TRASH_TTL` | `720h` | How long items stay in the trash (`0` keeps them forever) |
| `GFILES_NAME` | folder name | Storage name shown in the sidebar |
| `GFILES_PUBLIC_URL` | — | Base URL for share links, e.g. `https://files.example.com` (empty = the address in the browser) |
| `GFILES_ONLYOFFICE_URL` | — | ONLYOFFICE Docs address, e.g. `https://office.example.com` (empty = off) |
| `GFILES_ONLYOFFICE_SECRET` | — | ONLYOFFICE JWT secret (`JWT_SECRET` of the documentserver container) |
| `GFILES_ONLYOFFICE_GFILES_URL` | `GFILES_PUBLIC_URL` | Address ONLYOFFICE uses to reach GFiles |
| `GFILES_INDEX_INTERVAL` | `24h` | Full re-index interval (`0` indexes only at startup) |

Service data (trash, thumbnail cache, starred folders, pinned items, share links) is kept in `<GFILES_ROOT>/.gfiles` and is hidden in the UI.

## ONLYOFFICE

Set `GFILES_ONLYOFFICE_URL` and `GFILES_ONLYOFFICE_SECRET` (the `JWT_SECRET` of the documentserver container).
ONLYOFFICE must be able to reach GFiles at `GFILES_PUBLIC_URL` (or `GFILES_ONLYOFFICE_GFILES_URL`): it downloads
files from `/office/file` and posts saved versions to `/office/callback`. If that address resolves to a private IP,
allow it in ONLYOFFICE (`ALLOW_PRIVATE_IP_ADDRESS=true` on the documentserver container).

Editable in place: docx, docm, odt, xlsx, xlsm, ods, pptx, pptm, odp, pdf. Older formats (doc, xls, ppt, rtf…)
open read-only.

## Share links

A link looks like `https://<your host>/s/<token>` (a random 22-character token). It opens a page with the shared
file or folder only: nothing outside it is reachable, the shared item itself can't be renamed, moved or deleted,
and deletions through an "edit" link always go to the trash. Deleting a link, or its expiry, stops it at once.

## Version

The version is kept only in the [VERSION](VERSION) file: raise it there. The image build adds the commit hash
(`--build-arg COMMIT=...`), so Settings shows e.g. `GFiles 1.0.0 (1a2b3c4)`.

## Run locally

```bash
GFILES_ROOT=./data GFILES_PASSWORD=secret go run .
```

Open http://localhost:13000

## Deploy

**By hand.** On the Docker host, make a folder for the stack, put [docker-compose.yml](docker-compose.yml) and a `.env`
(from [.env.example](.env.example); only the password is required) into it, then:

```bash
docker compose up -d
```

The image is built straight from the git repository (`GFILES_SOURCE`, default: this repo on GitHub, `main`), so the
folder needs no source code. Update with `docker compose up -d --build`. The Docker host needs `git` for that.

To run the ready image from GitHub instead of building it, take [docker-compose_new.yml](docker-compose_new.yml) and update
with `docker compose pull && docker compose up -d`.

**Image.** The image is built on a Mac (Apple silicon) for x86-64 servers and pushed from there to both git servers:

```bash
ci-cd-exec/build.sh    # only build: deletes the image on this Mac and makes a new one
ci-cd-exec/push.sh     # push the image and main to both servers
```

`build.sh` installs the tools that are missing, runs the tests where there are tests, and cleans up; the build cache stays.
`push.sh` takes the image from `build.sh`, or builds it if the app has changed since. A plain `git push` of `main` sends the
image too, once `git config core.hooksPath .githooks` has been run in the clone; `git push --no-verify` sends only the code.

Each image has the tags `<version>-<commit>` (the version is in `VERSION`) and `latest`. Forgejo
(`git.home.delosss.net/kamil/gfiles`) and the Mac keep only the newest one, GitHub (`ghcr.io/deloss-s/gfiles/app`) keeps
every version. It is built from the pushed commit, not from the files in the folder.

Needed once: `brew install colima docker docker-buildx gh`, `gh auth refresh -h github.com -s write:packages`, and a
Forgejo login in git's keychain that may write packages. `.github/workflows/create-package.yml` is started by the script
when the package does not exist on GitHub yet: only a package created there is connected to the repository.

[.forgejo/workflows/deploy.yml](.forgejo/workflows/deploy.yml) (Actions → deploy → Run workflow, enter a server IP or
SSH host name) rolls out only gfiles to that server, e.g. right after a build: over SSH as root it pulls the image the
stack points to, recreates the container, waits until it is healthy and removes the previous image. It uses the stack
the docker repo deployed (`/linux-all/selfhosted/docker/gfiles` with its compose file and `.env`) and touches nothing
else.

The home server's deploy lives in the [docker](https://git.home.delosss.net/kamil/docker) repo, stack
`proxmox/docker-vm-2/gfiles`: its deploy pulls `:latest`, recreates the container and removes the old image. The stack
folder on the server is `/linux-all/selfhosted/docker/gfiles`; its `.env` is written by hand and stays there. To roll
back, point the stack to an older version on GitHub, e.g. `ghcr.io/deloss-s/gfiles/app:1.1.0-8c3315a`.

Like filebrowser-quantum, the container refuses to start if the files folder has no `.mount_ok` file
(protection against writing into an empty mount point).

For HTTPS, put it behind a reverse proxy such as nginx.
