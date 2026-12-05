# My Meals

An offline-first, mobile-first food macro tracker built with plain HTML, CSS, and vanilla JavaScript. No build step, no backend, no API keys, and no external requests.

## Step-by-step: Deploy using Sync to GitHub

1. **Sync to GitHub**: Click the **GitHub** / **Sync to GitHub** button in the top bar, sign in to GitHub if prompted, create a **Public** repository (e.g. `my-meals`), and push/commit your files.
   *(You do not need to delete any extra workspace files — `.nojekyll` is already included so GitHub Pages serves `index.html` and the static app files directly.)*
2. **Open the repository on GitHub**: Click the repository link after syncing.
3. **Turn on GitHub Pages**:
   - Click **Settings** (top bar of your repo).
   - Click **Pages** in the left sidebar.
   - Under **Build and deployment → Source**, choose **Deploy from a branch**.
   - Under **Branch**, select **`main`** and folder **`/ (root)`**, then click **Save**.
4. **Wait 1–2 minutes**: Refresh the **Pages** settings page until your live link appears at the top:
   `https://<your-username>.github.io/<repo-name>/`
5. **Install on iPhone**:
   - Open that link in **Safari** on your iPhone.
   - Tap **Share** (square with upward arrow) → **Add to Home Screen** → **Add**.
   - Close Safari and always open **My Meals** from your Home Screen icon (Safari and the Home Screen app keep separate data).

## Updating the app later

- Whenever you change `foods.js` or any app file and sync again to GitHub, bump `CACHE_VERSION` at the top of `sw.js` (e.g. `my-meals-v2` → `my-meals-v3`) so your iPhone refreshes its offline cache.
- Use **Settings → Export data (JSON)** inside the app occasionally to back up your meal history.
