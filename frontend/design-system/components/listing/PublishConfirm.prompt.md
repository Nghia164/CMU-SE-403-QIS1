Wizard step 4: mandatory seller confirmation checkbox; the "Đăng tin" button stays disabled until it is ticked.
```jsx
<PublishConfirm confirmed={ok} onConfirmedChange={setOk} onPublish={publish}><ListingSummary/></PublishConfirm>
```
Never pre-tick. Never auto-publish.
