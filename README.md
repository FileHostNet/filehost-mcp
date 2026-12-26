# FileHost.net MCP server

Lets AI assistants and agents that support the Model Context Protocol use a [FileHost.net](https://filehost.net) account: upload local files, import links, list, search, rename, move and delete files and folders, read views and earnings, and build embed links. No dependencies, Node.js 18+.

Add it to your MCP client's settings:

```json
{
  "mcpServers": {
    "filehost": {
      "command": "npx",
      "args": ["-y", "@filehost/mcp"],
      "env": { "FILEHOST_API_KEY": "YOUR_API_KEY" }
    }
  }
}
```

API keys are in Settings > API on filehost.net. Give the agent a read-only key if it should only look. Deleting tools are marked as destructive, so assistants ask before using them.

## What it may upload

Uploads can be opened by anyone with their link, so `upload_file` is careful: it sends videos, and never hidden files or keys. `FILEHOST_UPLOAD_DIRS` lists folders (separated by `:`, on Windows by `;`) for more control: other kinds of files can be uploaded from them, and nothing from anywhere else.

```json
"env": { "FILEHOST_API_KEY": "YOUR_API_KEY", "FILEHOST_UPLOAD_DIRS": "/home/me/uploads" }
```

Tools: account_info, account_stats, upload_file, wait_until_ready, remote_upload, remote_upload_status, remote_upload_list, remote_slots, clone_file, list_files, search_files, file_info, file_status, rename_file, move_file, delete_files, list_folders, create_folder, rename_folder, delete_folder, embed_url.

`upload_file` answers with the file's links first. It and `wait_until_ready` report progress to clients that ask for it. While the account's encoding queue is full an upload waits up to 5 minutes. The list, search and folder tools take `type: "file"` for files that are not videos.

Reference: https://filehost.net/api-docs
