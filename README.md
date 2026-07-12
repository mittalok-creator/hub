# Hub

A private, local-first Progressive Web App for the files scattered across your Google Drive, Personal OneDrive, and Office OneDrive.

Files stay where they already live — Hub keeps organized shortcuts. Click a card, the file opens in its native cloud app, edits autosave there. Nothing about your files ever leaves the device.

## What's in here

```
hub/
├── index.html                  # App shell
├── styles.css                  # Design system + all styles
├── app.js                      # State, rendering, storage, PWA logic
├── manifest.json               # Install-to-homescreen metadata
├── sw.js                       # Service worker (offline support)
├── package.json                # Node dev workflow (npm run dev)
├── icons/
│   ├── favicon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-maskable-512.png
│   └── apple-touch-icon.png
├── .github/workflows/pages.yml # Auto-deploy to GitHub Pages
├── .gitignore
├── LICENSE                     # MIT
└── README.md
```

## Try it locally (Node)

Requires Node 18+.
```
cd hub
npm run dev
```
Open http://localhost:8000

Or without Node, using Python (preinstalled on Mac/Linux):
```
python3 -m http.server 8000
```

The service worker requires the site to be served over HTTP(S), not `file://`.

## Deploy to GitHub Pages (recommended)

The repo is already git-initialized with an Actions workflow that auto-deploys on every push. Two commands and you're live.

### With the GitHub CLI (`gh`) — one command
Install once: https://cli.github.com/
```
cd hub
gh repo create hub --public --source=. --push
```
Then enable Pages: repo → *Settings* → *Pages* → *Source: GitHub Actions*. The workflow runs and gives you `https://<user>.github.io/hub/`.

### Without `gh` — two commands
1. Create an empty repo at https://github.com/new (do **not** initialize with README/LICENSE — this project already has them).
2. Point the local repo at it and push:
```
git remote add origin https://github.com/<user>/hub.git
git branch -M main
git push -u origin main
```
Then enable Pages: repo → *Settings* → *Pages* → *Source: GitHub Actions*.

Every subsequent `git push` redeploys automatically.

## Other deploy options

### Netlify Drop (no account, no Git)
1. Go to https://app.netlify.com/drop
2. Drag the entire `hub` folder onto the page. You get a live URL immediately.

### Vercel
```
npx vercel
```

## Install as an app

Once the site is live over HTTPS:

- **iPhone**: Safari → Share → *Add to Home Screen*
- **Android**: Chrome → menu → *Install app*
- **Desktop**: Chrome or Edge → address bar → the install icon on the right

The app runs full-screen, works offline (your data is local anyway), and behaves like a native app.

## How to use it

**Add a file**: tap the amber `+` button, paste the share link from Drive or OneDrive, pick the cloud and file type, add tags if you want. Pin up to 6 files to the bento grid for one-tap access.

**Open a file**: tap any card. It opens in the native cloud app in a new tab, so edits autosave to your Drive/OneDrive as usual.

**Get share links**:
- *Google Drive*: right-click file → *Get link* → copy
- *OneDrive*: right-click file → *Copy link* → copy

**Search**: press `⌘K` / `Ctrl+K` anywhere, or click the search box. It matches name, tags, cloud, and type.

**Backup**: Settings → *Export JSON*. Save the file somewhere safe. Restore any time with *Import JSON*.

**Themes**: Settings → Auto / Dark / Light. Auto follows the system.

## Design notes

- **Type**: Instrument Serif italic — used only for the greeting and modal titles, once. General Sans for body. JetBrains Mono for keys and numbers.
- **Palette**: warm off-white on deep charcoal (`#0F1112`); amber (`#E8A34A`) as the single signature accent. Light mode swaps to a warm cream.
- **Cloud dots**: blue (Personal OneDrive), purple (Office OneDrive), green (Drive). Same three colors used everywhere so a glance is enough.
- **Signature move**: the italic serif greeting changes with the time of day — morning, afternoon, evening, night, late night — grounding the app in *when* you're using it rather than *what* it is.

## Privacy

- No account, no server, no telemetry.
- Files list stored in `localStorage` under `hub.v1.state`.
- The only network calls are: fonts (Google Fonts + Fontshare) and the Tabler icon font on first visit — cached forever by the service worker after that.
- Passwords for locked files are never stored anywhere. The lock icon is a visual reminder; you enter the password in the native app when it opens.

## Modifying it

Open `styles.css` — every color, font, and spacing token is at the top under `:root` and `[data-theme="light"]`. Change them, refresh, done.

To change the smart-pick logic, look at `pickHeroFile()` in `app.js`. To change the bento layout, `bentoLayoutFor()`.

The app is one HTML file, one CSS file, one JS file, no framework, no build step. Everything is direct to read and edit.
