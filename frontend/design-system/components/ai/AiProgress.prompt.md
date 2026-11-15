Wizard step 2: live multi-agent progress (bar + per-agent checklist, aria-live).
```jsx
<AiProgress steps={[{label:'Nhận diện sản phẩm',status:'done',detail:'Fujifilm X-T20'},{label:'So sánh giá thị trường',status:'running'},{label:'Soạn tiêu đề & mô tả',status:'pending'}]} onCancel={…} />
```
Always offer `onCancel` → manual entry.
