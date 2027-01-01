import { forwardRef } from 'react';
import {
  JUNGLE_LIFE_EMBLEM_PATH,
  JUNGLE_LIFE_EMBLEM_VIEWBOX,
} from '@/components/common/BrandLogo';
import { formatReadableDate } from '@/components/LuxuryDatePicker';
import { calculateNights } from '@/utils/resortHelpers';
import type { Booking } from '@/types';

export type BookingDocumentVariant =
  | 'pay_at_property_summary'
  | 'request_summary'
  | 'official_receipt';

export interface BookingDocumentTemplateProps {
  booking: Booking;
  variant: BookingDocumentVariant;
  cabanaName?: string;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  checkInTime?: string;
  checkOutTime?: string;
  hasEarlyFee?: boolean;
  hasLateFee?: boolean;
  earlyFeeUSD?: number;
  earlyFeeLKR?: number;
  lateFeeUSD?: number;
  lateFeeLKR?: number;
  usdToLkrRate?: number;
  propertyAddress?: string;
  /** Optional overrides for future-ready official payment receipt generation */
  amountPaidUSD?: number;
  amountPaidLKR?: number;
  paymentDate?: string | Date;
}

const DEFAULT_ADDRESS =
  'Sigiriya Sanctuary Road, Kimbissa, Sigiriya 21120, Sri Lanka';
const RESERVATIONS_EMAIL = 'reservations@junglelifesigiriya.com';
const DIRECT_PHONE = '+94 71 952 4213';
const CANCELLATION_POLICY = 'Free cancellation up to 3 days before arrival.';

const formatUsd = (amount: number): string => {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `$${formatted} USD`;
};

const formatLkr = (amount: number): string => {
  const formatted = new Intl.NumberFormat('en-LK', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `LKR ${formatted}`;
};

const formatDateTimeLabel = (value?: string | Date | null): string => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const getPaymentMethodLabel = (booking: Booking): string => {
  if (booking.paymentMethod === 'BANK_TRANSFER') {
    return 'Bank Transfer (50% or Full Advance)';
  }
  if (
    booking.paymentMethod === 'PAY_AT_PROPERTY' ||
    booking.paymentMethod === 'pay_at_property'
  ) {
    return 'Pay at Property (Cash LKR / USD)';
  }
  if (booking.paymentMethod === 'card') {
    if (booking.cardBrand && booking.cardLast4) {
      return `${booking.cardBrand} •••• ${booking.cardLast4}`;
    }
    return booking.cardBrand || 'Online Card Payment';
  }
  return 'Pay at Property (Cash LKR / USD)';
};

/**
 * Clean, branded A4 booking document rendered off-screen for direct PDF export
 * via html2canvas + jsPDF.
 *
 * - Strictly excludes interactive UI buttons and Bank Account Details.
 * - Supports both:
 *   1. `request_summary`: Pending Verification summary for Bank Transfer slip uploads
 *   2. `official_receipt`: Future-ready Official Payment Receipt with VERIFIED / PAID badge,
 *      Total Amount, Amount Paid, Balance Due at Property, and Payment Date.
 */
export const BookingDocumentTemplate = forwardRef<
  HTMLDivElement,
  BookingDocumentTemplateProps
>(function BookingDocumentTemplate(props, ref) {
  const {
    booking,
    variant,
    cabanaName: explicitCabanaName,
    checkIn: explicitCheckIn,
    checkOut: explicitCheckOut,
    nights: explicitNights,
    checkInTime: explicitCheckInTime,
    checkOutTime: explicitCheckOutTime,
    hasEarlyFee = false,
    hasLateFee = false,
    earlyFeeUSD = 20,
    earlyFeeLKR,
    lateFeeUSD = 20,
    lateFeeLKR,
    usdToLkrRate = 300,
    propertyAddress,
    amountPaidUSD: overridePaidUSD,
    amountPaidLKR: overridePaidLKR,
    paymentDate,
  } = props;

  const isOfficialReceipt = variant === 'official_receipt';
  const isPayAtPropertySummary = variant === 'pay_at_property_summary';
  const bookingRef =
    booking.bookingReference || `#JL-${booking._id.slice(-4).toUpperCase()}`;

  const cabanaName =
    explicitCabanaName ||
    (typeof booking.cabanaId === 'object' && booking.cabanaId?.name
      ? booking.cabanaId.name
      : 'Kumbuk Forest Cabana');

  const checkInIso = explicitCheckIn || booking.checkIn.slice(0, 10);
  const checkOutIso = explicitCheckOut || booking.checkOut.slice(0, 10);
  const nights = explicitNights ?? calculateNights(checkInIso, checkOutIso);
  const checkInTime =
    explicitCheckInTime || booking.checkInTime || '2:00 PM (Standard Check-in)';
  const checkOutTime =
    explicitCheckOutTime ||
    booking.checkOutTime ||
    '11:00 AM (Standard Check-out)';
  const totalGuests = (booking.adults || 1) + (booking.children || 0);

  const totalUSD = booking.totalUSD || 0;
  const totalLKR =
    booking.totalLKR > 0
      ? booking.totalLKR
      : Math.round(totalUSD * usdToLkrRate);

  const effectiveRate = totalUSD > 0 ? totalLKR / totalUSD : usdToLkrRate;

  const paidUSD = isOfficialReceipt
    ? overridePaidUSD !== undefined
      ? overridePaidUSD
      : booking.amountPaidUSD && booking.amountPaidUSD > 0
        ? booking.amountPaidUSD
        : totalUSD
    : 0;
  const paidLKR = isOfficialReceipt
    ? overridePaidLKR !== undefined
      ? overridePaidLKR
      : booking.amountPaidLKR && booking.amountPaidLKR > 0
        ? booking.amountPaidLKR
        : Math.round(paidUSD * effectiveRate)
    : 0;

  const balanceDueUSD = Math.max(0, Number((totalUSD - paidUSD).toFixed(2)));
  const balanceDueLKR = Math.max(0, Math.round(totalLKR - paidLKR));

  const paymentDateLabel = formatDateTimeLabel(
    paymentDate || booking.paymentVerifiedAt || booking.updatedAt || booking.createdAt
  );
  const issuedDateLabel = formatDateTimeLabel(new Date());

  const addOnsTotalUSD = (booking.addOns || []).reduce(
    (sum, item) => sum + (item.priceUSD || 0) * (item.quantity || 1),
    0
  );
  const timingFeesUSD =
    (hasEarlyFee ? earlyFeeUSD : 0) + (hasLateFee ? lateFeeUSD : 0);
  const staySubtotalUSD = Math.max(0, totalUSD - addOnsTotalUSD - timingFeesUSD);
  const staySubtotalLKR = Math.round(staySubtotalUSD * effectiveRate);

  return (
    <div
      ref={ref}
      style={{
        width: '794px',
        backgroundColor: '#FAF8F5',
        color: '#1B362D',
        fontFamily:
          '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        padding: '28px',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E5DFD5',
          borderRadius: '20px',
          overflow: 'hidden',
        }}
      >
        {/* Branded Dark Forest Header */}
        <div
          style={{
            backgroundColor: '#1B362D',
            color: '#F5F2EB',
            padding: '28px 34px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <svg
              width="52"
              height="52"
              viewBox={JUNGLE_LIFE_EMBLEM_VIEWBOX}
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d={JUNGLE_LIFE_EMBLEM_PATH}
                fill="#F5F2EB"
                fillRule="evenodd"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <div
                style={{
                  fontFamily: '"Cormorant Garamond", Georgia, serif',
                  fontSize: '26px',
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  lineHeight: 1.1,
                }}
              >
                JUNGLE LIFE
              </div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  letterSpacing: '0.26em',
                  textTransform: 'uppercase',
                  color: '#C88A55',
                  marginTop: '4px',
                }}
              >
                Nature&rsquo;s Embrace &bull; Sigiriya, Sri Lanka
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div
              style={{
                fontSize: '10px',
                fontWeight: 600,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: '#E3CC99',
                marginBottom: '6px',
              }}
            >
              {isOfficialReceipt
                ? 'Official Payment Receipt'
                : 'Booking Request Summary'}
            </div>
            <span
              style={{
                display: 'inline-block',
                padding: '6px 14px',
                borderRadius: '999px',
                fontSize: '10.5px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                backgroundColor: isOfficialReceipt
                  ? '#DCFCE7'
                  : isPayAtPropertySummary
                    ? '#ECFDF5'
                    : '#FEF3C7',
                color: isOfficialReceipt
                  ? '#166534'
                  : isPayAtPropertySummary
                    ? '#065F46'
                    : '#92400E',
                border: `1px solid ${
                  isOfficialReceipt
                    ? '#86EFAC'
                    : isPayAtPropertySummary
                      ? '#A7F3D0'
                      : '#FCD34D'
                }`,
              }}
            >
              {isOfficialReceipt
                ? 'VERIFIED / PAID'
                : isPayAtPropertySummary
                  ? 'Request Received — Awaiting Confirmation'
                  : 'PENDING VERIFICATION'}
            </span>
          </div>
        </div>

        {/* Document Body */}
        <div style={{ padding: '30px 34px' }}>
          {/* Status Callout Banner */}
          <div
            style={{
              backgroundColor: isOfficialReceipt
                ? '#F0FDF4'
                : isPayAtPropertySummary
                  ? '#F4F7F5'
                  : '#FFFBEB',
              border: `1px solid ${
                isOfficialReceipt
                  ? '#BBF7D0'
                  : isPayAtPropertySummary
                    ? '#D5E2DA'
                    : '#FDE68A'
              }`,
              borderRadius: '14px',
              padding: '14px 18px',
              marginBottom: '24px',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: isOfficialReceipt
                  ? '#166534'
                  : isPayAtPropertySummary
                    ? '#1B362D'
                    : '#92400E',
                marginBottom: '4px',
              }}
            >
              {isOfficialReceipt
                ? 'Payment Verified & Reservation Confirmed'
                : isPayAtPropertySummary
                  ? 'Request Received — Awaiting Confirmation'
                  : 'Payment Slip Received — Pending Verification'}
            </div>
            <div
              style={{
                fontSize: '12.5px',
                lineHeight: 1.55,
                color: '#374151',
              }}
            >
              {isOfficialReceipt
                ? 'This official receipt confirms your verified payment for Jungle Life Sigiriya. Please present your Booking Reference at check-in.'
                : isPayAtPropertySummary
                  ? 'Our team will call you shortly to confirm your reservation. Contact: +94 71 952 4213'
                  : 'Your bank transfer slip has been received and attached to your reservation request. Our team will verify the transfer against our bank statement and issue your Official Payment Receipt once confirmed.'}
            </div>
          </div>

          {/* Key Reference & Guest Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '16px 24px',
              paddingBottom: '22px',
              borderBottom: '1px solid #EAE2D6',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#6B7280',
                  marginBottom: '4px',
                }}
              >
                Booking Reference ID
              </div>
              <div
                style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '18px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  color: '#1B362D',
                }}
              >
                {bookingRef}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#6B7280',
                  marginBottom: '4px',
                }}
              >
                {isOfficialReceipt ? 'Payment Date' : 'Document Status'}
              </div>
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: isOfficialReceipt
                    ? '#166534'
                    : isPayAtPropertySummary
                      ? '#1B362D'
                      : '#92400E',
                }}
              >
                {isOfficialReceipt
                  ? paymentDateLabel
                  : isPayAtPropertySummary
                    ? 'Awaiting Confirmation'
                    : 'Pending Verification'}
              </div>
              {isOfficialReceipt && booking.transactionId && (
                <div
                  style={{
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: '11px',
                    color: '#525B56',
                    marginTop: '2px',
                  }}
                >
                  Ref: {booking.transactionId}
                </div>
              )}
            </div>

            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#6B7280',
                  marginBottom: '4px',
                }}
              >
                Guest Information
              </div>
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#1B362D',
                }}
              >
                {booking.guestName}
              </div>
              <div
                style={{
                  fontSize: '12px',
                  color: '#525B56',
                  marginTop: '2px',
                }}
              >
                {booking.guestEmail}
              </div>
              <div style={{ fontSize: '12px', color: '#525B56' }}>
                {booking.guestPhone}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#6B7280',
                  marginBottom: '4px',
                }}
              >
                Payment Method
              </div>
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#1B362D',
                }}
              >
                {getPaymentMethodLabel(booking)}
              </div>
              {!isOfficialReceipt && booking.paymentSlipFilename && (
                <div
                  style={{
                    fontSize: '11.5px',
                    color: '#525B56',
                    marginTop: '3px',
                  }}
                >
                  Slip File: {booking.paymentSlipFilename}
                </div>
              )}
            </div>

            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#6B7280',
                  marginBottom: '4px',
                }}
              >
                Sanctuary &amp; Occupancy
              </div>
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#1B362D',
                }}
              >
                {cabanaName}
              </div>
              <div
                style={{
                  fontSize: '12px',
                  color: '#525B56',
                  marginTop: '2px',
                }}
              >
                {totalGuests} {totalGuests === 1 ? 'Guest' : 'Guests'} &bull;{' '}
                {nights} {nights === 1 ? 'Night' : 'Nights'}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#6B7280',
                  marginBottom: '4px',
                }}
              >
                Stay Dates &amp; Timings
              </div>
              <div
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#1B362D',
                }}
              >
                {formatReadableDate(checkInIso)} &rarr;{' '}
                {formatReadableDate(checkOutIso)}
              </div>
              <div
                style={{
                  fontSize: '11.5px',
                  color: '#525B56',
                  marginTop: '2px',
                }}
              >
                Check-in: {checkInTime}
              </div>
              <div style={{ fontSize: '11.5px', color: '#525B56' }}>
                Check-out: {checkOutTime}
              </div>
            </div>
          </div>

          {/* Itemized Charges Table */}
          <div style={{ marginTop: '22px' }}>
            <div
              style={{
                fontSize: '10px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.16em',
                color: '#8F5732',
                marginBottom: '10px',
              }}
            >
              Stay Breakdown
            </div>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '13px',
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      padding: '9px 0',
                      borderBottom: '1px solid #F3EFE8',
                      color: '#1B362D',
                    }}
                  >
                    {cabanaName} ({nights} {nights === 1 ? 'Night' : 'Nights'})
                  </td>
                  <td
                    style={{
                      padding: '9px 0',
                      borderBottom: '1px solid #F3EFE8',
                      textAlign: 'right',
                      fontWeight: 600,
                      color: '#1B362D',
                    }}
                  >
                    {formatUsd(staySubtotalUSD)}{' '}
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 400,
                        color: '#6B7280',
                      }}
                    >
                      ({formatLkr(staySubtotalLKR)})
                    </span>
                  </td>
                </tr>

                {hasEarlyFee && (
                  <tr>
                    <td
                      style={{
                        padding: '9px 0',
                        borderBottom: '1px solid #F3EFE8',
                        color: '#1B362D',
                      }}
                    >
                      Early Check-in (Before 11:00 AM)
                    </td>
                    <td
                      style={{
                        padding: '9px 0',
                        borderBottom: '1px solid #F3EFE8',
                        textAlign: 'right',
                        fontWeight: 600,
                      }}
                    >
                      {formatUsd(earlyFeeUSD)} (
                      {formatLkr(
                        earlyFeeLKR ?? Math.round(earlyFeeUSD * effectiveRate)
                      )}
                      )
                    </td>
                  </tr>
                )}

                {hasLateFee && (
                  <tr>
                    <td
                      style={{
                        padding: '9px 0',
                        borderBottom: '1px solid #F3EFE8',
                        color: '#1B362D',
                      }}
                    >
                      Late Check-out (After 2:00 PM)
                    </td>
                    <td
                      style={{
                        padding: '9px 0',
                        borderBottom: '1px solid #F3EFE8',
                        textAlign: 'right',
                        fontWeight: 600,
                      }}
                    >
                      {formatUsd(lateFeeUSD)} (
                      {formatLkr(
                        lateFeeLKR ?? Math.round(lateFeeUSD * effectiveRate)
                      )}
                      )
                    </td>
                  </tr>
                )}

                {(booking.addOns || []).map((addon) => (
                  <tr key={addon.name}>
                    <td
                      style={{
                        padding: '9px 0',
                        borderBottom: '1px solid #F3EFE8',
                        color: '#1B362D',
                      }}
                    >
                      {addon.name}
                    </td>
                    <td
                      style={{
                        padding: '9px 0',
                        borderBottom: '1px solid #F3EFE8',
                        textAlign: 'right',
                        fontWeight: 600,
                      }}
                    >
                      {formatUsd(addon.priceUSD)}{' '}
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 400,
                          color: '#6B7280',
                        }}
                      >
                        (
                        {formatLkr(
                          addon.priceLKR > 0
                            ? addon.priceLKR
                            : Math.round(addon.priceUSD * effectiveRate)
                        )}
                        )
                      </span>
                    </td>
                  </tr>
                ))}

                <tr>
                  <td
                    style={{
                      padding: '9px 0',
                      borderBottom: '1px solid #F3EFE8',
                      color: '#525B56',
                    }}
                  >
                    Morning Ceylon Bed Tea &amp; Private Parking
                  </td>
                  <td
                    style={{
                      padding: '9px 0',
                      borderBottom: '1px solid #F3EFE8',
                      textAlign: 'right',
                      color: '#8F5732',
                      fontWeight: 600,
                    }}
                  >
                    Complimentary
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals Box (Summary vs Future-Ready Official Payment Receipt) */}
          <div
            style={{
              marginTop: '18px',
              backgroundColor: '#FAF8F5',
              border: '1px solid #E5DFD5',
              borderRadius: '14px',
              padding: '16px 20px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                paddingBottom: isOfficialReceipt ? '10px' : '0',
                borderBottom: isOfficialReceipt
                  ? '1px solid #E5DFD5'
                  : 'none',
              }}
            >
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: '#1B362D',
                }}
              >
                Total Amount
              </span>
              <span style={{ textAlign: 'right' }}>
                <span
                  style={{
                    fontFamily: '"Cormorant Garamond", Georgia, serif',
                    fontSize: '24px',
                    fontWeight: 700,
                    color: '#1B362D',
                  }}
                >
                  {formatUsd(totalUSD)}
                </span>
                <span
                  style={{
                    display: 'block',
                    fontSize: '11.5px',
                    color: '#525B56',
                  }}
                >
                  approx. {formatLkr(totalLKR)}
                </span>
              </span>
            </div>

            {isOfficialReceipt && (
              <>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    padding: '10px 0',
                    borderBottom: '1px solid #E5DFD5',
                    fontSize: '13.5px',
                  }}
                >
                  <span style={{ fontWeight: 600, color: '#166534' }}>
                    Amount Paid{' '}
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 400,
                        color: '#525B56',
                      }}
                    >
                      ({balanceDueUSD > 0 ? 'Advance Payment' : 'Full Payment'})
                    </span>
                  </span>
                  <span style={{ fontWeight: 700, color: '#166534' }}>
                    {formatUsd(paidUSD)}{' '}
                    <span
                      style={{
                        fontSize: '11.5px',
                        fontWeight: 500,
                        color: '#525B56',
                      }}
                    >
                      ({formatLkr(paidLKR)})
                    </span>
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    paddingTop: '10px',
                    fontSize: '13.5px',
                  }}
                >
                  <span style={{ fontWeight: 700, color: '#1B362D' }}>
                    Balance Due at Property
                  </span>
                  <span
                    style={{
                      fontWeight: 700,
                      color: balanceDueUSD > 0 ? '#8F5732' : '#166534',
                    }}
                  >
                    {balanceDueUSD > 0
                      ? `${formatUsd(balanceDueUSD)} (${formatLkr(balanceDueLKR)})`
                      : '$0 USD (Paid in Full)'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Policy & Branded Footer */}
          <div
            style={{
              marginTop: '22px',
              paddingTop: '16px',
              borderTop: '1px solid #EAE2D6',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '20px',
              fontSize: '11px',
              color: '#6B7280',
              lineHeight: 1.6,
            }}
          >
            <div>
              <div style={{ color: '#1B362D', fontWeight: 600 }}>
                Cancellation Policy: {CANCELLATION_POLICY}
              </div>
              <div style={{ marginTop: '4px' }}>
                <strong style={{ color: '#1B362D' }}>
                  Jungle Life Sigiriya
                </strong>{' '}
                &bull; {propertyAddress || DEFAULT_ADDRESS}
              </div>
              <div>
                Email: {RESERVATIONS_EMAIL} &bull; Phone / WhatsApp:{' '}
                {DIRECT_PHONE}
              </div>
            </div>
            <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
              <div>Issued: {issuedDateLabel}</div>
              <div>junglelifesigiriya.com</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default BookingDocumentTemplate;
