Frame for the sell wizard: Ảnh → AI phân tích → Duyệt & sửa → Đăng. Fills its parent's height.
```jsx
<ListingWizard current={step} onBack={()=>setStep(step-1)} onNext={()=>setStep(step+1)} nextDisabled={!photos.length}>
  <PhotoUploader … />
</ListingWizard>
```
Step bodies: PhotoUploader · AiProgress · AiSuggestion + AiPriceRange + Input · PublishConfirm.
