# ChimeGlobe

Turn a one-line holiday note into a shakeable glass snowglobe with its own music-box chime. ChimeGlobe is a single-page Merry Shipmas entry (**Open Build + Shelled AI**) with no build step, dependencies, accounts, or network requests from the app.

- **Live app:** https://yamatro.github.io/chimeglobe/
- **Shelled AI preview proof:** https://app.shelled.ai/preview/chimeglobe-single-page-web-where-typing-pf4b2e

## Run

Open `index.html` directly in a modern browser, or serve the folder with any static server.

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. For a gift link that another device can open, use ChimeGlobe on an HTTPS static host such as GitHub Pages. A link made from a local file is useful for previewing the recipient experience on your device. Browser policy can vary for clipboard access and persistence on file URLs. The app offers manual copying and in-memory storage if those features are unavailable.

## What you can do

- Tap, drag, or flick the globe to move the snow and hear a chime. Keyboard users can activate the globe or use **Play chime**. Supported touch devices can opt into motion sensing.
- Write a note of up to 80 characters in your language, including Japanese and emoji, or tap **Surprise me** to fill a random note, scene, and glass tint in one tap. Editing a note shows **New melody ready** and updates the eight-dot pitch-mapped melody preview. During playback, **Now playing** (or **Now playing (muted)** with sound off) lights the dots in sequence. Choose **Snowy Cabin**, **Night Train**, **Cat at the Window**, **Tokyo Alley**, or **Starry Pine**, and give the scene one of three glass tints (**Midnight**, **Evergreen**, **Cranberry**).
- Use **Copy gift link** below the globe after entering a recipient and note, or use **Seal & share** to also add the globe to your local shelf. Opening the link reveals a frosted, ribbon-wrapped globe. Shake it to uncover the note, hear the chime, and reply via **Make one back in 15 seconds**.
- Pick from six curated wishes on the **Global Shelf**, alongside globes made on the current device, with once-per-device bell reactions. Rings and counters belong to this browser.
- Select **Save postcard** below the globe for a 1080 × 1350 PNG with the scene, recipient, and note. The footer’s **Build Log** records every release.

## 30-second judge walkthrough

1. Flick the globe or select **Play chime** with sound on to stir the snow, hear the Web Audio chime, and watch **Now playing** light the 8-dot melody strip (or toggle **Sound off** to see **Now playing (muted)**).
2. Enter a recipient, click **Surprise me** (or pick an example note and switch to **Tokyo Alley** / **Starry Pine** + **Evergreen**), and notice **New melody ready** and the updated 8-dot pitch contour.
3. Click **Copy gift link** (or **Seal & share** → **Copy link**), open the `#gift=` link in another tab, and tap or drag the frosted ribbon globe to reveal the note and **Make one back in 15 seconds**.
4. Select **Save postcard** for a `1080 × 1350` PNG, ring a bell once on the **Global Shelf**, and open **Build Log** in the footer.

## Architecture

- `index.html` defines the page, gift dialogs, and accessible controls. `style.css` handles layout, interaction states, and the winter-night display.
- `app.js` caches canvas layers for the sky, miniature landscape, and glass. One animation loop handles the interactive snow and parallax, pauses in hidden tabs, and renders still snow under reduced motion. The shelf, pickers, and postcard reuse the scene artwork.
- The note is hashed over UTF-8 after Unicode NFC normalization. A seeded generator maps it onto eight major-pentatonic pitches. Web Audio plays decaying sine and triangle partials through a short stereo convolver.
- Gift URLs carry a compact, validated UTF-8 JSON payload in a base64url fragment. Anyone who has the gift link can open the note. The seal is a reveal interaction.
- The async `ShelfStore.getAll()`, `add(gift)`, and `bell(id)` methods isolate shelf persistence for a future shared backend. The current `localStorage` adapter (`chimeglobe.v1`, with automatic in-memory fallback) adds a single entry for each distinct gift and tracks once-per-device bell reactions. Shakes and sound preference are stored locally.
- `test.mjs` imports the pure helpers from the same script the browser uses. Run the checks with a modern version of Node.js.

```sh
node test.mjs
node --check app.js
```

## Version log

**v3 · 2026-12-20**

Production polish. Adds two new hand-drawn miniature scenes — **Tokyo Alley** (lantern-lit winter lane with glowing vending machine) and **Starry Pine** (decorated Christmas tree under northern lights) — a one-tap **Surprise me** inspiration button, and subtle reduced-motion-safe aurora and star twinkle in the night sky backdrop.

**v2 · 2026-12-19**

Peer feedback fix. Feedback called for clearer melody changes, visual playback when sound can’t be heard, a more readable snowglobe, and easier sharing. This release adds **Now playing** / **Now playing (muted)** with an eight-dot pitch-mapped melody strip, a **New melody ready** indicator on note edits, brighter falling snow, and persistent **Copy gift link** and **Save postcard** buttons beneath the globe.

**v1 · 2026-12-19**  
First Merry Shipmas build. Includes three hand-drawn scenes, adaptive snow, procedural chimes, sealed gift links, a device-local shelf and bell reactions, and PNG postcards.
