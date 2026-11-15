Amber container for any AI-written content, with mandatory "Sửa" and "Tạo lại" actions.
```jsx
<AiSuggestion label="Tiêu đề" onEdit={…} onRegenerate={…}>Máy ảnh Fujifilm X-T20 kèm lens 15-45mm, còn hộp</AiSuggestion>
```
`regenerating` swaps content for amber shimmer lines. Once the seller edits, render the value in a normal Input instead.
