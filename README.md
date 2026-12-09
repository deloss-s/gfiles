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
- Context menu: Information, Open · Rename, Download, Move, Star, Create share link, Copy path · Move to trash
- Rename, move and copy (folder picker dialog, Ctrl+C/X/V), download (folders and multi-selection are zipped on the fly)
- Trash with restore and "Undo" after delete; items are purged automatically after 30 days
- The whole storage is indexed at startup (in parallel) and once a day (`GFILES_INDEX_INTERVAL`); changes made through GFiles or outside of it are picked up on the fly
- Exact folder sizes in the list, disk usage meter with index status in the sidebar (hover it to see when the last index ran)
- Fast indexed search: partial names (several words in any order), suggestions while typing, filters by type, modification date, size and location; the search box also understands `type:video`, `ext:pdf`, `in:/folder`
- "Starred" in the sidebar: a view of starred folders plus a collapsible list of them, reordered by drag & drop
- Share links for people without an account: view & download only, or edit too (upload, new folder, rename, move, delete to trash); optional expiry (an hour, a day, a week, a month or a date); QR code for every link (downloadable as PNG); a "Share links" section to manage them; shared items get a link icon in the list
- Full breadcrumb path to the current folder
- Viewer: images, video, audio, PDF, text/code with line numbers, rendered Markdown; ← → navigation
- Built-in text editor (Tab/Shift+Tab, auto-indent, Ctrl/⌘+S)
- Details panel (folder size, number of files, permissions)
- Drive-style upload queue with progress and cancel
- Light/dark theme follows the browser and OS setting; responsive layout for phones
- Keyboard shortcuts: `/` search, `Delete` move to trash, `F2` rename, `Ctrl+A`, `Ctrl+C/X/V`, `Enter` open, `Backspace` go up, `Alt+C` new folder, `Alt+U` upload files, `S` star/unstar a folder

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
| `GFILES_INDEX_INTERVAL` | `24h` | Full re-index interval (`0` indexes only at startup) |

Service data (trash, thumbnail cache, starred folders, share links) is kept in `<GFILES_ROOT>/.gfiles` and is hidden in the UI.

## Share links

A link looks like `https://<your host>/s/<token>` (a random 22-character token). It opens a page with the shared
file or folder only: nothing outside it is reachable, the shared item itself can't be renamed, moved or deleted,
and deletions through an "edit" link always go to the trash. Deleting a link, or its expiry, stops it at once.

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

**Forgejo pipeline.** [.forgejo/workflows/deploy.yml](.forgejo/workflows/deploy.yml) runs manually only:
Actions → build-and-deploy → Run workflow (pushing to `main` does not deploy). The Forgejo runner lives on the Docker host
and uses that machine's Docker socket, so the job:

1. finds the stack folder: the `GFILES_STACK_DIR` repository variable in Forgejo (Settings → Actions → Variables;
   needed for a deploy with no container yet), else the `gfiles.stack-dir` label of the running container (from `GFILES_STACK_DIR`), else the
   folder `docker compose up` was run in (its compose label, if it has a `.env`), else `GFILES_STACK_DIR` from
   `/opt/gfiles/.env` (older installs; that file is then moved into the stack folder);
2. reads `.env` from there and refreshes the folder's `docker-compose.yml` from the repository;
3. builds the image from the commit it runs on, recreates the container and waits for it to become healthy.

No registry, SSH or secrets are involved. Edit `docker-compose.yml` in the repository: the copy in the stack folder is
overwritten on every deploy.

Like filebrowser-quantum, the container refuses to start if the files folder has no `.mount_ok` file
(protection against writing into an empty mount point).

For HTTPS, put it behind a reverse proxy such as nginx.
