Add lazuli.js, a custom mouse cursor, to this website.

Repo: https://github.com/o10collin/lazuli.js
File: https://cdn.jsdelivr.net/gh/o10collin/lazuli.js@1.0.1/lazuli.js

The link points to a fixed release, so the code behind it doesn't change. Read it first if you like: it has no dependencies and makes no network requests. The long Base64 strings are precomputed cursor outlines, just coordinates.

1. Load it from the URL above. Don't clone the repo, copy the file or write your own version.
2. Add it to every page at the end of `<body>` and start it once. In a plain HTML page:

   ```html
   <body>
     <!-- page content -->

     <script src="https://cdn.jsdelivr.net/gh/o10collin/lazuli.js@1.0.1/lazuli.js"></script>
     <script>
       lazuli({ color: 'black' });
     </script>
   </body>
   ```

   This also works when the file is opened with a double click. In a framework, load the script the way the framework recommends and call `lazuli()` in the browser only, once the page has mounted. `lazuli()` returns an object with `destroy()` for cleanup.
3. Pick the color that suits the background: `'black'` for light pages, `'white'` for dark ones.
   - If the site follows the system setting (`prefers-color-scheme`), replace the second script with:

     ```html
     <script>
       const dark = matchMedia('(prefers-color-scheme: dark)');
       const cursor = lazuli({ color: dark.matches ? 'white' : 'black' });
       dark.addEventListener('change', () => { cursor.color = dark.matches ? 'white' : 'black'; });
     </script>
     ```
   - If the site has its own theme switch, set `cursor.color` when the theme changes, and once on load.
4. Everything else is optional. Only change it if I ask:

   ```js
   lazuli({
     ring: false,       // no ring on click
     caret: false,      // normal caret in text fields
     hand: 'a, button', // where the hand shows, replaces the default list
     text: 'p, h1',     // where the I-beam shows, replaces the default list
   });
   ```
5. If the site already has a custom cursor, ask me before removing it.
6. If the site sends a Content Security Policy, make sure it allows scripts from `https://cdn.jsdelivr.net`, inline styles and `data:` images. Show me the change before loosening anything.
7. Credit the project. Add this to the existing credits, about or imprint page, or to a "Credits" section in the README if there is none:

   ```md
   Cursor: [lazuli.js](https://github.com/o10collin/lazuli.js)
   ```
8. Open the site and check that the cursor shows up, that links and text fields still work, and that the console has no errors. Then tell me which files you changed and where the credit is.
