Semantic table for the admin panel (accounts, moderation queue, violation reports).
```jsx
<DataTable caption="Tài khoản" selectable selected={sel} onSelectedChange={setSel}
  columns={[{key:'name',header:'Người dùng'},{key:'status',header:'Trạng thái',render:r=><Badge tone="success">{r.status}</Badge>}]} rows={users} />
```
