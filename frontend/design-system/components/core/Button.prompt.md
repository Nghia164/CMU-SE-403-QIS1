Use for every clickable action; Vietnamese verb-first labels ("Đăng tin", "Thanh toán").
```jsx
<Button icon="camera">Chụp ảnh</Button>
<Button variant="secondary">Lưu nháp</Button>
<Button variant="ai" icon="refresh-cw" size="sm">Tạo lại</Button>
<Button size="lg" block disabled={!confirmed}>Đăng tin</Button>
```
Variants: primary, secondary, ghost, quiet, danger, ai. `loading` shows spinner + disables. Renders `<a>` when `href` is set.
