export interface PaymentMethod { value: string; name: string; desc?: string; /** Lucide icon in the tile, default "wallet" */ icon?: string; disabled?: boolean }
/**
 * Payment method at checkout. Payment is simulated (docs/adr/0004): the default list has one method, "Thanh toán giả lập",
 * rendered as a static selected tile. Each entry maps to a backend PaymentProvider; pass more methods to get a radio group.
 * @startingPoint section="Checkout" subtitle="Simulated payment method" viewport="700x200"
 */
export interface PaymentMethodPickerProps {
  value?: string;
  onChange?: (value: string) => void;
  /** Defaults to PAYMENT_METHODS (only "demo") */
  methods?: PaymentMethod[];
  name?: string;
  legend?: string;
}
export declare function PaymentMethodPicker(props: PaymentMethodPickerProps): JSX.Element;
