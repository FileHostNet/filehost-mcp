# Changelog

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
