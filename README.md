# lazuli.js

A cursor that morphs in motion. Move fast and the arrow becomes a drop, hover a link and it becomes a hand, hover text and it becomes an I-beam.

One file, no dependencies. Arrow, hand and I-beam are real system cursors, so they don't lag behind the mouse. Only the drop is drawn on the page.

## Usage

Put `lazuli.js` next to your page and add this at the end of `<body>`:

```html
<script src="lazuli.js"></script>
<script>lazuli()</script>
```

Open `index.html` for an example.

## Options

```js
const cursor = lazuli({
  color: 'white',      // 'white', 'black' or 'mix' (black arrow, white hand)
  hand: 'a, button',   // selector for the hand
  text: 'p, h1',       // selector for the I-beam
  ring: true,          // ring on click
});

cursor.color = 'black'; // change it later
cursor.destroy();       // back to the normal cursor
```

All options are optional. Without `hand` and `text`, common links, controls and text elements are covered. Text fields always get the I-beam.

## Tooltips

```html
<button data-tip="Hello!">Hover me</button>
```

The tooltip sticks to the cursor and also shows on keyboard focus.

## Good to know

- On touch devices only the ring shows.
- With `prefers-reduced-motion` the cursor doesn't turn into a drop, and shapes switch without morphing.
