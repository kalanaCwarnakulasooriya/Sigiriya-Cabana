import type { PayHereCheckoutPayload } from './index';

export interface PayHereSDK {
  startPayment: (payment: PayHereCheckoutPayload) => void;
  onCompleted: (orderId: string) => void;
  onDismissed: () => void;
  onError: (error: string) => void;
}

declare global {
  interface Window {
    payhere?: PayHereSDK;
  }
}

export {};
