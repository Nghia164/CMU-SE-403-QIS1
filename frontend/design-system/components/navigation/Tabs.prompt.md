Tablist with arrow-key roving focus; optional counts (admin queues).
```jsx
<Tabs label="Quản trị" value={tab} onChange={setTab} items={[{value:'acc',label:'Tài khoản'},{value:'mod',label:'Quản lý tin',count:12},{value:'rep',label:'Báo cáo vi phạm',count:3}]} />
<Tabs variant="pill" … />
```
