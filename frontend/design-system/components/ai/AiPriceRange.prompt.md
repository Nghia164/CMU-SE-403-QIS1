The AI pricing block in the sell flow: two pickable price tiles, range track with source dots, confidence meter, source list.
```jsx
<AiPriceRange quick={1200000} optimal={1450000} confidence={82} basis="Dựa trên 12 tin tương tự trong 30 ngày"
  sources={[{source:'Chợ Tốt',title:'Asama 26" xanh',price:1300000,condition:'Tốt'}]}
  selected={pick} onSelect={setPick} onEdit={…} onRegenerate={…} />
```
Always amber. Always shows the "AI chỉ đề xuất" disclaimer. Selecting a tile pre-fills the seller's price Input — it does not publish.
