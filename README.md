# AccessOps for monday.com

Zero-AI, 100% deterministic **Board, Guest & Column Change-Log Auditor** built with monday.com's official **Vibe Design System v4** (`@vibe/core` + `@vibe/icons`) and hosted for **$0** on `monday code` CDN.

## Features
- **Workspace & Guest Access Matrix:** Scans active workspaces, boards, owners, subscribers, external guests, and disabled users with 1-click **SOC 2 Access Matrix CSV** export (with CSV formula-injection neutralization).
- **Safe Bulk Offboarding:** Select any user or external guest, preview affected boards, protect Board Owners & flag Account Admins automatically, require typed `REVOKE` confirmation, and export a **Revocation Audit CSV**.
- **Column Change-History Audit:** Queries native `activity_logs` per board, parses `Old Value -> New Value` transitions, and exports a clean **Change Log CSV**.
- **Native monday.com Theme Support:** Syncs automatically to Light, Dark, Black, and Hacker themes via `monday.listen("context")`.
- **Local Demo Mode:** Automatically runs with realistic mock data when opened outside a monday.com iframe (`npm run dev`), and switches automatically to live GraphQL (`monday-sdk-js`) inside monday.com.

## Required OAuth Scopes (monday.com Developer Center)
- `boards:read`
- `boards:write` (required for `delete_subscribers_from_board`)
- `users:read`
- `workspaces:read`
- `account:read`

## Deploy to monday.com for $0 (Windows PowerShell)
1. Create a free monday.com Developer Account and copy your API token from **Avatar -> Developers -> My Access Tokens**.
2. Create a new app in **Developer Center** -> add a **Board View** (or **Workspace View**).
3. Authenticate CLI:
```powershell
mapps init -t <YOUR_API_TOKEN>
```
4. Deploy the built static client directly to monday's free CDN (`monday code`):
```powershell
mapps code:push -c -d dist -a <YOUR_APP_ID> -i <YOUR_APP_VERSION_ID>
```
