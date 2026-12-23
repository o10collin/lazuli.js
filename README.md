# lazuli.js

The overengineered cursor nobody asked for. One file, no dependencies.

## Usage

Add this at the end of `<body>`:

```html
<script src="https://cdn.jsdelivr.net/gh/o10collin/lazuli.js@1.0.0/lazuli.js"></script>
<script>lazuli()</script>
```

Open `index.html` for an example.

## Install with your agent

```
Fetch https://raw.githubusercontent.com/o10collin/lazuli.js/main/agent.md and follow the instructions.
```

## Options

```js
const cursor = lazuli({
  color: 'white',      // 'white' or 'black'
  hand: 'a, button',   // selector for the hand
  text: 'p, h1',       // selector for the I-beam
  ring: true,          // ring on click
  caret: true,         // gliding caret in text fields
});

cursor.color = 'black'; // change it later
cursor.destroy();       // back to the normal cursor
```

All options are optional. Without `hand` and `text`, common links, controls and text elements are covered. Text fields always get the I-beam.

## Caret

Works in text inputs, textareas and `contenteditable`. It takes its color from `caret-color`, or the text color if that isn't set.

## Good to know

- Browsers don't reveal the caret position in `email`, `number` and date inputs, so these keep the normal caret.
- On touch devices only the ring shows, and text fields keep the normal caret.
- With `prefers-reduced-motion` the cursor doesn't turn into a drop, shapes switch without morphing, and the caret jumps instead of gliding.
