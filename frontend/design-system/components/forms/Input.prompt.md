Labeled text field / textarea with hint, error, icon, suffix, and an `ai` state.
```jsx
<Input label="Giá bán" suffix="₫" inputMode="numeric" value={price} onChange={…} />
<Input label="Mô tả" multiline ai labelExtra={<Badge tone="ai" size="sm" icon="sparkles">AI</Badge>} />
<Input icon="search" placeholder="Tìm xe đạp, máy ảnh…" />
```
16px text prevents iOS zoom. Always pair `ai` with a way to edit / regenerate.
