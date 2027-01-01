import mongoose, { Document, Model, Schema } from 'mongoose';

export const BOOKING_STATUSES = ['Pending', 'Confirmed', 'Cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'paid',
  'pending',
  'unpaid',
  'PENDING_CONFIRMATION',
  'SLIP_UPLOADED_PENDING_VERIFICATION',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = [
  'card',
  'pay_at_property',
  'PAY_AT_PROPERTY',
  'BANK_TRANSFER',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CURRENCIES = ['USD', 'LKR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const DEFAULT_CHECK_IN_TIME = '2:00 PM (Standard Check-in)';
export const DEFAULT_CHECK_OUT_TIME = '11:00 AM (Standard Check-out)';

export interface IBookingAddOn {
  name: string;
  priceUSD: number;
  priceLKR: number;
  quantity: number;
}

export interface IBooking {
  bookingReference?: string;
  cabanaId: mongoose.Types.ObjectId;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkIn: Date;
  checkOut: Date;
  checkInTime: string;
  checkOutTime: string;
  adults: number;
  children: number;
  addOns: IBookingAddOn[];
  totalUSD: number;
  totalLKR: number;
  currency: Currency;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  transactionId: string;
  cardBrand: string;
  cardLast4: string;
  paymentSlipUrl?: string;
  paymentSlipFilename?: string;
  paymentSlipMimeType?: string;
  amountPaidUSD?: number;
  amountPaidLKR?: number;
  paymentVerifiedAt?: Date | null;
  isManualBlock: boolean;
  notes: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IBookingDocument extends IBooking, Document {}

const addOnSchema = new Schema<IBookingAddOn>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    priceUSD: {
      type: Number,
      default: 0,
      min: 0,
    },
    priceLKR: {
      type: Number,
      default: 0,
      min: 0,
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
  },
  { _id: false }
);

const bookingSchema = new Schema<IBookingDocument>(
  {
    bookingReference: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      index: true,
      maxlength: [32, 'Booking reference cannot exceed 32 characters'],
    },
    cabanaId: {
      type: Schema.Types.ObjectId,
      ref: 'Cabana',
      required: [true, 'Cabana reference is required'],
      index: true,
    },
    guestName: {
      type: String,
      required: [true, 'Guest name is required'],
      trim: true,
      maxlength: [120, 'Guest name cannot exceed 120 characters'],
    },
    guestEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      required: [
        function (this: IBookingDocument) {
          return !this.isManualBlock;
        },
        'Guest email is required for guest bookings',
      ],
    },
    guestPhone: {
      type: String,
      trim: true,
      default: '',
      required: [
        function (this: IBookingDocument) {
          return !this.isManualBlock;
        },
        'Guest phone number is required for guest bookings',
      ],
    },
    checkIn: {
      type: Date,
      required: [true, 'Check-in date is required'],
      index: true,
    },
    checkOut: {
      type: Date,
      required: [true, 'Check-out date is required'],
      index: true,
      validate: {
        validator: function (this: IBookingDocument, value: Date): boolean {
          return !this.checkIn || value.getTime() > this.checkIn.getTime();
        },
        message: 'Check-out date must be after check-in date',
      },
    },
    checkInTime: {
      type: String,
      trim: true,
      default: DEFAULT_CHECK_IN_TIME,
      maxlength: [140, 'Check-in time cannot exceed 140 characters'],
    },
    checkOutTime: {
      type: String,
      trim: true,
      default: DEFAULT_CHECK_OUT_TIME,
      maxlength: [140, 'Check-out time cannot exceed 140 characters'],
    },
    adults: {
      type: Number,
      default: 1,
      min: [0, 'Adults count cannot be negative'],
    },
    children: {
      type: Number,
      default: 0,
      min: [0, 'Children count cannot be negative'],
    },
    addOns: {
      type: [addOnSchema],
      default: [],
    },
    totalUSD: {
      type: Number,
      default: 0,
      min: [0, 'Total USD cannot be negative'],
    },
    totalLKR: {
      type: Number,
      default: 0,
      min: [0, 'Total LKR cannot be negative'],
    },
    currency: {
      type: String,
      enum: {
        values: CURRENCIES,
        message: 'Currency must be USD or LKR',
      },
      default: 'USD',
    },
    status: {
      type: String,
      enum: {
        values: BOOKING_STATUSES,
        message: 'Status must be Pending, Confirmed, or Cancelled',
      },
      default: 'Pending',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message:
          'Payment status must be paid, pending, unpaid, PENDING_CONFIRMATION, or SLIP_UPLOADED_PENDING_VERIFICATION',
      },
      default: 'PENDING_CONFIRMATION',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: {
        values: PAYMENT_METHODS,
        message:
          'Payment method must be PAY_AT_PROPERTY, BANK_TRANSFER, card, or pay_at_property',
      },
      default: 'PAY_AT_PROPERTY',
    },
    transactionId: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Transaction ID cannot exceed 120 characters'],
    },
    cardBrand: {
      type: String,
      trim: true,
      default: '',
      maxlength: [40, 'Card brand cannot exceed 40 characters'],
    },
    cardLast4: {
      type: String,
      trim: true,
      default: '',
      maxlength: [4, 'Card last 4 digits cannot exceed 4 characters'],
    },
    paymentSlipUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Payment slip URL cannot exceed 1000 characters'],
    },
    paymentSlipFilename: {
      type: String,
      trim: true,
      default: '',
      maxlength: [260, 'Payment slip filename cannot exceed 260 characters'],
    },
    paymentSlipMimeType: {
      type: String,
      trim: true,
      default: '',
      maxlength: [100, 'Payment slip MIME type cannot exceed 100 characters'],
    },
    amountPaidUSD: {
      type: Number,
      default: 0,
      min: [0, 'Amount paid USD cannot be negative'],
    },
    amountPaidLKR: {
      type: Number,
      default: 0,
      min: [0, 'Amount paid LKR cannot be negative'],
    },
    paymentVerifiedAt: {
      type: Date,
      default: null,
    },
    isManualBlock: {
      type: Boolean,
      default: false,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Compound index for fast date-overlap & calendar availability queries
bookingSchema.index({ cabanaId: 1, status: 1, checkIn: 1, checkOut: 1 });

export const Booking: Model<IBookingDocument> =
  mongoose.models.Booking ||
  mongoose.model<IBookingDocument>('Booking', bookingSchema);
