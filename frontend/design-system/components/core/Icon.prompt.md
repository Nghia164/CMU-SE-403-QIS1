Lucide icon (stroke, currentColor) — use for every glyph; never emoji. `sparkles` is reserved for AI.
```jsx
<Icon name="camera" size={24} />
<Icon name="sparkles" style={{color:'var(--ai-icon)'}} />
```
Sizes: 16 inline text, 20 buttons/fields, 24 nav/tab bar. Pass `label` only when the icon stands alone and conveys meaning.
