export const bookingStates = [
  'requested', 'accepted', 'paid', 'working', 'review', 'confirmed', 'released', 'cancelled',
] as const;

export type BookingState = (typeof bookingStates)[number];

const nextStates: Readonly<Record<BookingState, readonly BookingState[]>> = {
  requested: ['accepted', 'cancelled'],
  accepted: ['paid', 'cancelled'],
  paid: ['working'],
  working: ['review'],
  review: ['confirmed'],
  confirmed: ['released'],
  released: [],
  cancelled: [],
};

export function canTransitionBooking(from: BookingState, to: BookingState): boolean {
  return nextStates[from].includes(to);
}

export function requireBookingTransition(from: BookingState, to: BookingState): void {
  if (!canTransitionBooking(from, to)) throw new Error(`Invalid booking transition: ${from} -> ${to}`);
}
