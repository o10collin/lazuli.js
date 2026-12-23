Add lazuli.js, a custom mouse cursor, to this website.

Repo: https://github.com/o10collin/lazuli.js
File: https://raw.githubusercontent.com/o10collin/lazuli.js/main/lazuli.js

1. Download `lazuli.js` unchanged into the folder this project serves static files from (for example `public/`). If you can't download it, stop and ask me for the file. Don't write your own version.
2. Load it on every page at the end of `<body>`, then start it once:

   ```html
   <script src="/lazuli.js"></script>
   <script>lazuli({ color: 'black' })</script>
   ```

   Adjust the path to this project. In a framework, load the script the way the framework recommends and call `lazuli()` in the browser only, once the page has mounted. `lazuli()` returns an object with `destroy()` for cleanup.
3. Pick the color that suits the background: `'black'` for light pages, `'white'` for dark ones. If the site has a theme switch, set `cursor.color` when the theme changes.
4. If the site already has a custom cursor, ask me before removing it.
5. If the site sends a Content Security Policy, make sure it allows the script, inline styles and `data:` images. Show me the change before loosening anything.
6. Credit the project. Add this to the existing credits, about or imprint page, or to a "Credits" section in the README if there is none:

   ```md
   Cursor: [lazuli.js](https://github.com/o10collin/lazuli.js)
   ```
7. Open the site and check that the cursor shows up, that links and text fields still work, and that the console has no errors. Then tell me which files you changed and where the credit is.
