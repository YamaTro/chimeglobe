# ChimeGlobe

Turn a one-line holiday note into a shakeable glass snowglobe with its own music-box chime. ChimeGlobe is a single-page Merry Shipmas entry with no build step, dependencies, accounts, or network requests from the app.

## Run

Open `index.html` directly in a modern browser, or serve the folder with any static server.

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. For a gift link that another device can open, use ChimeGlobe on an HTTPS static host such as GitHub Pages. A link made from a local file is useful for previewing the recipient experience on your device. Browser policy can vary for clipboard access and persistence on file URLs. The app offers manual copying and in-memory storage if those features are unavailable.

## What you can do

- Tap, drag, or flick the globe to move the snow and hear a chime. Keyboard users can activate the globe or use **Play chime**. Supported touch devices can opt into motion sensing.
- Write a note of up to 80 characters in your language, including Japanese and emoji. Choose Snowy Cabin, Night Train, or Cat at the Window, and give the scene one of three glass tints.
- Seal the globe and copy or share the gift link. Opening it reveals a frosted, ribbon-wrapped globe. Shake it to uncover the note and play the chime.
- Pick from six sample globes on the Global Shelf, alongside globes made on the current device. Rings and counters also belong to this browser.
- Save a 1080 × 1350 PNG postcard with the scene, recipient, and note. The footer's Build Log records v1.

## 30-second judge walkthrough

1. Flick the globe or select **Play chime** with sound on.
2. Enter a recipient, pick an example note, switch to **Night Train**, and choose **Evergreen**.
3. Select **Seal & share** and copy the gift link. Open it in another tab and tap the wrapped globe to reveal the note.
4. Select **Save postcard**, then ring a bell on the **Global Shelf**.

## Architecture

- `index.html` defines the page, gift dialogs, and accessible controls. `style.css` handles layout, interaction states, and the winter-night display.
- `app.js` caches canvas layers for the sky, miniature landscape, and glass. One animation loop handles the interactive snow and parallax, pauses in hidden tabs, and renders still snow under reduced motion. The shelf, pickers, and postcard reuse the scene artwork.
- The note is hashed over UTF-8 after Unicode NFC normalization. A seeded generator maps it onto eight major-pentatonic pitches. Web Audio plays decaying sine and triangle partials through a short stereo convolver.
- Gift URLs carry a compact, validated UTF-8 JSON payload in a base64url fragment. Anyone who has the gift link can open the note. The seal is a reveal interaction.
- The async `ShelfStore.getAll()`, `add(gift)`, and `bell(id)` methods isolate shelf persistence for a future shared backend. The v1 adapter uses localStorage and adds a single entry for each distinct gift. Shakes and sound preference are stored locally.
- `test.mjs` imports the pure helpers from the same script the browser uses. Run the checks with a modern version of Node.js.

```sh
node test.mjs
node --check app.js
```

## Version log

**v1 · 2026-12-19**  
First Merry Shipmas build. Includes three hand-drawn scenes, adaptive snow, procedural chimes, sealed gift links, a device-local shelf and bell reactions, and PNG postcards.
