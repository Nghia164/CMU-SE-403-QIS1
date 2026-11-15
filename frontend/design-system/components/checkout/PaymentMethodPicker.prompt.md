Checkout payment method. Payment is simulated: one static "Thanh toán giả lập" tile plus a note that no real money moves. With 2+ methods it becomes a native radio group (arrow keys work, selected tile gets teal border + soft fill).
```jsx
<PaymentMethodPicker />
```
Do not add VNPay/MoMo tiles, card inputs or partner colours: real payment is out of scope (docs/adr/0004).
