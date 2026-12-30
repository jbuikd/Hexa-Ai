# Hexa AI

A chatbot web app that can chat and create pictures.

## Put it online with GitHub Pages
1. Create a new **public** repository on GitHub, for example `hexa-ai`.
2. Choose **Add file → Upload files**, add `index.html`, `style.css`, `app.js` and `README.md`, then **Commit changes**.
3. Open **Settings → Pages**. Under **Build and deployment**, pick **Deploy from a branch**, choose `main` and `/ (root)`, then **Save**.
4. Wait a few minutes, then open the link shown on that page.

Use that link to test. Opening `index.html` straight from your files may break sign-in.

## How the AI works
It uses [Puter.js](https://docs.puter.com), so there is no API key to hide. Each person may be asked to sign in to Puter, and uses their own Puter allowance.

## Limits
- 50 chats and 2 images per day, resetting at midnight on the person's device
- Failed requests don't count
- To change them, edit `LIMITS` at the top of `app.js`

Limits are saved in the browser, so someone who clears their browser data can reset them. Stricter limits would need your own server.
