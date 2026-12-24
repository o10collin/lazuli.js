# lazuli.js

lazuli is a meticulously overengineered cursor. <br>
it takes only a few seconds to install on your website.

### - agentic setup

send this prompt to your agent: 

```
Fetch https://raw.githubusercontent.com/o10collin/lazuli.js/main/agent.md and follow the instructions.
```

### - manual setup

append this to the end of body:

```html
<script src="https://cdn.jsdelivr.net/gh/o10collin/lazuli.js@1.0.1/lazuli.js"></script>
<script>lazuli()</script>
```

### - customizing it

everything is optional, just pass what you want to change:

```js
lazuli({
  color: 'black', // 'white' by default
  ring: false,    // no ring on click
  caret: false,   // normal caret in text fields
})
```
