/** Orders start at "paid" (simulated payment), seller moves to "shipping", buyer confirms to "delivered". No pending, cancel or refund. */
export type OrderStatusKey = 'paid' | 'shipping' | 'delivered';
export interface OrderStatusProps {
  status: OrderStatusKey;
  /** timeline = vertical stepper (order detail) · badge = compact pill (lists, admin) */
  variant?: 'timeline' | 'badge';
  /** Sub-line per step key, e.g. { paid: '14:02 · 08/11 · thanh toán giả lập' } */
  events?: Partial<Record<OrderStatusKey, string>>;
}
export declare function OrderStatus(props: OrderStatusProps): JSX.Element;
