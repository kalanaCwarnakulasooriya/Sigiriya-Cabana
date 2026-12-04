import mongoose, { Document, Model, Schema } from 'mongoose';

export const ATTRACTION_ICONS = [
  'mountain',
  'sunrise',
  'waves',
  'leaf',
  'trees',
  'landmark',
  'binoculars',
  'compass',
] as const;

export type AttractionIconKey = (typeof ATTRACTION_ICONS)[number];

export interface IAttraction {
  title: string;
  subtitle: string;
  description: string;
  distance: string;
  travelTime: string;
  bestTime: string;
  mapUrl: string;
  imageUrl: string;
  icon: AttractionIconKey;
  isActive: boolean;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IAttractionDocument extends IAttraction, Document {}

export const DEFAULT_ATTRACTIONS: Omit<IAttraction, 'createdAt' | 'updatedAt'>[] =
  [
    {
      title: 'Sigiriya Lion Rock',
      subtitle: 'UNESCO World Heritage Fortress',
      description:
        'Ascend the 5th-century sky palace of King Kashyapa past royal water gardens, ancient frescoes, and the sculpted Lion’s Paws for sweeping Cultural Triangle views.',
      distance: '3.5 km away',
      travelTime: '~8 min by tuk-tuk',
      bestTime: 'Early Morning • 6:30 AM',
      imageUrl: '/images/sigiriya-lion-rock.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Sigiriya+Lion+Rock+Sri+Lanka',
      icon: 'mountain',
      isActive: true,
      sortOrder: 0,
    },
    {
      title: 'Pidurangala Rock',
      subtitle: 'Panoramic Sunrise Summit',
      description:
        'Walk through a tranquil forest monastery and climb weathered granite boulders before dawn to watch golden morning mist lift off Sigiriya Lion Rock.',
      distance: '5.0 km away',
      travelTime: '~12 min by tuk-tuk',
      bestTime: 'Pre-Dawn • 5:00 AM',
      imageUrl: '/images/pidurangala-sunrise.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Pidurangala+Rock+Sri+Lanka',
      icon: 'sunrise',
      isActive: true,
      sortOrder: 1,
    },
    {
      title: 'Hiriwadunna Village & Lake',
      subtitle: 'Rural Lake & Village Life',
      description:
        'Stroll past lotus-filled waters, quiet paddy fields, and traditional catamaran landings for an authentic glimpse of unhurried Sri Lankan countryside living.',
      distance: '8.0 km away',
      travelTime: '~15 min drive',
      bestTime: 'Morning • 8:30 AM',
      imageUrl: '/images/hiriwadunna-lake.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Hiriwadunna+Lake+Sri+Lanka',
      icon: 'waves',
      isActive: true,
      sortOrder: 2,
    },
    {
      title: 'Kandalama Reservoir',
      subtitle: 'Serene Sunset & Birdwatching',
      description:
        'Unwind beside tranquil mirror-like lake waters framed by emerald hills, where egrets, hornbills, and golden sunset skies reflect across the horizon.',
      distance: '9.0 km away',
      travelTime: '~15 min drive',
      bestTime: 'Golden Hour • 5:00 PM',
      imageUrl: '/images/kandalama-reservoir.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Kandalama+Reservoir+Sri+Lanka',
      icon: 'leaf',
      isActive: true,
      sortOrder: 3,
    },
    {
      title: 'Kaludiya Pokuna Forest Monastery',
      subtitle: 'Ancient Jungle Monastery',
      description:
        'Wander among serene 2nd-century stone ruins and a still dark-water rock pond tucked deep inside a peaceful, uncrowded dry-zone forest reserve.',
      distance: '11 km away',
      travelTime: '~18 min drive',
      bestTime: 'Morning • 8:00 AM',
      imageUrl: '/images/kaludiya-pokuna.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Kaludiya+Pokuna+Forest+Monastery',
      icon: 'trees',
      isActive: true,
      sortOrder: 4,
    },
    {
      title: 'Dambulla Cave Temple',
      subtitle: 'UNESCO Golden Rock Temple',
      description:
        'Explore Sri Lanka’s largest and best-preserved cave monastery complex, featuring five sacred rock sanctuaries adorned with centuries-old murals and statues.',
      distance: '17 km away',
      travelTime: '~25 min drive',
      bestTime: 'Morning • 8:30 AM',
      imageUrl: '/images/dambulla-cave-temple.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Dambulla+Cave+Temple+Sri+Lanka',
      icon: 'landmark',
      isActive: true,
      sortOrder: 5,
    },
    {
      title: 'Hurulu Eco Park',
      subtitle: 'Forest Elephant Jeep Safari',
      description:
        'Traverse shaded red-earth tracks through a dry-zone evergreen biosphere reserve renowned for intimate sightings of migrating wild Asian elephant herds.',
      distance: '18 km away',
      travelTime: '~25 min drive',
      bestTime: 'Afternoon • 2:30 PM',
      imageUrl: '/images/hurulu-eco-park.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Hurulu+Eco+Park+Sri+Lanka',
      icon: 'binoculars',
      isActive: true,
      sortOrder: 6,
    },
    {
      title: 'Minneriya National Park',
      subtitle: 'The Great Elephant Gathering',
      description:
        'Witness one of Asia’s most remarkable seasonal wildlife spectacles as large wild elephant herds gather along the lush grasslands of the ancient reservoir.',
      distance: '22 km away',
      travelTime: '~35 min drive',
      bestTime: 'Afternoon • 2:30 PM',
      imageUrl:
        'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=1200&q=80',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Minneriya+National+Park+Sri+Lanka',
      icon: 'binoculars',
      isActive: true,
      sortOrder: 7,
    },
    {
      title: 'Ritigala Forest Monastery',
      subtitle: 'Mystical Mountain Ruins',
      description:
        'Follow ancient moss-draped granite stairways and stone bridges through a cool, mist-veiled mountain sanctuary rich in rare medicinal flora and solitude.',
      distance: '34 km away',
      travelTime: '~45 min drive',
      bestTime: 'Morning • 8:00 AM',
      imageUrl: '/images/ritigala-monastery.jpg',
      mapUrl:
        'https://www.google.com/maps/search/?api=1&query=Ritigala+Forest+Monastery+Sri+Lanka',
      icon: 'trees',
      isActive: true,
      sortOrder: 8,
    },
  ];

const attractionSchema = new Schema<IAttractionDocument>(
  {
    title: {
      type: String,
      required: [true, 'Attraction title is required'],
      trim: true,
      maxlength: [140, 'Attraction title cannot exceed 140 characters'],
    },
    subtitle: {
      type: String,
      trim: true,
      default: 'Cultural Triangle Landmark',
      maxlength: [140, 'Subtitle cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Attraction description is required'],
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    distance: {
      type: String,
      trim: true,
      default: '',
      maxlength: [60, 'Distance cannot exceed 60 characters'],
    },
    travelTime: {
      type: String,
      trim: true,
      default: '',
      maxlength: [60, 'Travel time cannot exceed 60 characters'],
    },
    bestTime: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'Best time cannot exceed 80 characters'],
    },
    mapUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: [600, 'Map URL cannot exceed 600 characters'],
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '/images/sigiriya-lion-rock.jpg',
      maxlength: [600, 'Image URL cannot exceed 600 characters'],
    },
    icon: {
      type: String,
      enum: {
        values: ATTRACTION_ICONS,
        message: 'Invalid attraction icon key',
      },
      default: 'compass',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

attractionSchema.index({ isActive: 1, sortOrder: 1, createdAt: 1 });

export const Attraction: Model<IAttractionDocument> =
  mongoose.models.Attraction ||
  mongoose.model<IAttractionDocument>('Attraction', attractionSchema);
