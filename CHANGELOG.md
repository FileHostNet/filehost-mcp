# Changelog

## 1.0.6 (2026-12-29)

- Built with the JavaScript client 1.0.6: a large upload answers `status` "ok" again, as before 1.0.4.

## 1.0.5 (2026-12-29)

- Built with the JavaScript client 1.0.5: large files go up with 6 to 16 parts at once (was 3 to 8), and parts on slow connections get more time.

## 1.0.4 (2026-12-26)

- `embed_url` points to the site instead of the API host.
- `upload_file` returns the links of the file, the same for every size, and reports progress. A full encoding queue is waited for up to 5 minutes.
- New tools: `wait_until_ready` and `remote_slots`.
- The list, search and folder tools take `type: "file"` for files that are not videos.
- Built with the JavaScript client 1.0.4: large uploads finish reliably, and calls that must not run twice are not repeated.

## 1.0.3 (2026-12-26)

- Security: `upload_file` no longer sends every file the server can read. Hidden files and keys are refused, files that are not videos only go from the folders listed in `FILEHOST_UPLOAD_DIRS`, and with that set nothing outside them is uploaded. Links are followed before the check.
- The tool says that an upload can be opened by anyone with its link and asks the agent to check with the user first.
- A `null` message no longer ends the server.

## 1.0.2 (2026-12-19)

- The default address is the API host, `https://api.filehost.net` (was `https://filehost.net`). `FILEHOST_BASE_URL` set to the site still works.

## 1.0.1 (2026-12-13)

- Faster uploads of large files: built with the JavaScript client 1.0.1 (parts in parallel, up to 8 on a fast connection).

## 1.0.0 (2026-12-06)

- First public release.
