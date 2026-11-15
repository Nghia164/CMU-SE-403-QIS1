Modal — bottom sheet on mobile, centered ≥640px. Esc + backdrop close, focus returns on close.
```jsx
<Dialog open={open} onClose={()=>setOpen(false)} title="Gỡ tin đăng?" footer={<><Button variant="secondary">Huỷ</Button><Button variant="danger">Gỡ tin</Button></>}>Tin sẽ bị ẩn khỏi kết quả tìm kiếm.</Dialog>
```
