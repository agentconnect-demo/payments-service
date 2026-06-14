export interface ChargeRequest {
  chargeId: string;
  customerId: number;
  amountCents: number;
  currency: string;
  /** Key epoch the signature was minted under. */
  keyEpoch: number;
  signature: string;
  attempt: number;
}

export type DeclineCode = "card_declined" | "insufficient_funds" | "expired_card";

export type GatewayResult =
  | { status: "succeeded"; chargeId: string }
  | { status: "declined"; chargeId: string; code: DeclineCode; debug?: string };
