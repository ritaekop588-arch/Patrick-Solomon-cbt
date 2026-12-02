MY OFFLINE CBT WEBSITE

CONTENTS
- index.html: website interface
- app.js: CBT logic, TXT parser, manual question entry, IndexedDB storage
- sw.js: offline cache service worker
- manifest.webmanifest: installable website settings
- icon.svg: app icon

HOW TO USE ON ANDROID
1. Upload all files and folders in this ZIP to a GitHub repository (keep them together in the repository root).
2. In GitHub, open repository Settings > Pages.
3. Under Build and deployment, choose Deploy from a branch.
4. Choose branch main and folder /(root), then Save.
5. Wait for GitHub Pages to publish. Open the published HTTPS address in Chrome.
6. Open the site once while online and wait for it to finish loading.
7. In Chrome menu, choose "Add to Home screen" or "Install app".
8. Open the installed app once. Then test Airplane mode. The cached website should open offline.

IMPORTANT
- This first version stores question banks in the browser's IndexedDB on this device.
- Do not clear Chrome/site data if you want to keep your banks.
- Use Export all banks regularly and keep the JSON backup somewhere safe.
- The TXT importer expects blank lines between questions and these labels:
  question text
  A. option
  B. option
  C. option
  D. option
  ANSWER: B
  EXPLANATION: explanation text (optional)
- A service worker requires HTTPS or localhost. Opening index.html directly from a file manager will not enable full PWA offline installation.
- The app is a simple practice tool, not a secure examination platform. Correct answers are included in locally imported data.
