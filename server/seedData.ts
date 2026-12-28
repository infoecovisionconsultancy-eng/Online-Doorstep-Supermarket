import type {
  AdminProduct,
  AuditLog,
  BankAccount,
  Branch,
  Category,
  CustomerProfile,
  DeliveryLocation,
  DeliveryZone,
  HirePurchasePlan,
  OperatingExpense,
  Order,
  PaymentRecord,
  ProductReview,
  Promotion,
  Rider,
  StaffMember,
  StockMovement,
  Supplier,
  SupportTicket,
} from '../src/shared/types';
import { generateSku } from '../src/utils/commerce';
import { getProductAudienceTags } from '../src/utils/audiences';
import { classifyMarketTier } from '../src/utils/marketTiers';
import { applyVerifiedTotalToSchedule, calculateHirePurchaseQuote } from '../src/utils/hirePurchase';
import { buildSeedLocations, KENYA_EXTENDED_ZONES, NAIROBI_15_ZONES } from './nairobiDirectory';
import {
  CATALOGUE_2027_SPECS,
  IMG_AUTO_OFFICE,
  IMG_ENERGY,
  IMG_FASHION,
  IMG_WELLNESS,
} from './catalogue2027';
import { resolveGroceryImage } from './groceryMedia';

export { IMG_ENERGY, IMG_FASHION, IMG_AUTO_OFFICE, IMG_WELLNESS };

export const IMG_PRODUCE = '/src/assets/images/cat_fresh_produce_1797751074930.jpg';
export const IMG_DAIRY_BAKERY = '/src/assets/images/cat_dairy_bakery_1797751075199.jpg';
export const IMG_PANTRY = '/src/assets/images/cat_pantry_grains_1797751075599.jpg';
export const IMG_MEAT_BEV = '/src/assets/images/cat_meat_beverages_1797751077143.jpg';
export const IMG_HOUSEHOLD = '/src/assets/images/cat_household_care_1797751076525.jpg';
export const IMG_HERO = '/src/assets/images/hero_grocery_banner_1797751074989.jpg';
export const IMG_FURNITURE = '/src/assets/images/cat_furniture_home_1797756664486.jpg';
export const IMG_ELECTRONICS = '/src/assets/images/cat_3d_electronics_bundle_1797846858251.jpg';
export const IMG_3D_PHONES = '/src/assets/images/cat_3d_phones_1797846854326.jpg';
export const IMG_3D_LAPTOPS = '/src/assets/images/cat_3d_laptops_1797846855074.jpg';
export const IMG_3D_ACCESSORIES = '/src/assets/images/cat_3d_accessories_1797846856253.jpg';
export const IMG_3D_SPORTS = '/src/assets/images/cat_3d_sports_1797846856886.jpg';
export const IMG_3D_CABLES = '/src/assets/images/cat_3d_power_cables_1797848467375.jpg';
export const IMG_3D_MUSIC = '/src/assets/images/cat_3d_music_band_1797848469070.jpg';
export const IMG_UNIFORMS = '/src/assets/images/cat_school_uniforms_1798022523622.jpg';
export const IMG_LAB = '/src/assets/images/cat_lab_apparatus_1798022522785.jpg';
export const IMG_BOOKS = '/src/assets/images/cat_books_textbooks_1798022525934.jpg';
export const IMG_SMART_TVS = '/src/assets/images/cat_smart_tvs_1798022781693.jpg';
export const IMG_WOOFERS = '/src/assets/images/cat_woofers_hoofers_1798022780372.jpg';
export const IMG_CYBER_CAFE = '/src/assets/images/cat_cyber_cafe_electronics_1798022781046.jpg';

export interface StoredCustomer extends CustomerProfile {
  passwordHash: string;
}

export interface StoredStaff extends StaffMember {
  passwordHash: string;
}

export interface AdminSecurityState {
  adminPasswordHash: string | null;
  adminClaimedAt: string | null;
  adminEmail: string | null;
  tokenVersion: number;
  sessionTimeoutMinutes: number;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  updatedAt: string | null;
  /** Two-step sign-in, per staff member. The secret is encrypted and recovery codes are hashed. */
  totp?: Record<string, { secret: string; enabled: boolean; recovery: string[]; lastStep: number }>;
}

export function defaultSecurityState(): AdminSecurityState {
  return {
    adminPasswordHash: null,
    adminClaimedAt: null,
    adminEmail: null,
    tokenVersion: 1,
    sessionTimeoutMinutes: 60,
    failedLoginAttempts: 0,
    lockedUntil: null,
    updatedAt: null,
  };
}

export interface DatabaseState {
  version: number;
  categories: Category[];
  products: AdminProduct[];
  reviews: ProductReview[];
  branches: Branch[];
  zones: DeliveryZone[];
  locations: DeliveryLocation[];
  suppliers: Supplier[];
  riders: Rider[];
  promotions: Promotion[];
  customers: StoredCustomer[];
  staff: StoredStaff[];
  orders: Order[];
  payments: PaymentRecord[];
  stockMovements: StockMovement[];
  supportTickets: SupportTicket[];
  expenses: OperatingExpense[];
  bankAccounts: BankAccount[];
  auditLogs: AuditLog[];
  hirePurchasePlans: HirePurchasePlan[];
  idempotencyMap: Record<string, string>;
  demoCleared: boolean;
  security: AdminSecurityState;
}

export const DEFAULT_BANK_ACCOUNTS: BankAccount[] = [
  {
    id: 'bank-kcb-demo',
    bankName: 'KCB Bank Kenya',
    accountName: 'Online Doorstep Supermarket Ltd',
    accountNumber: '1280 0445 99',
    branchName: 'Kilimani Branch',
    paybillOrTill: '522522',
    swiftCode: 'KCBLKENX',
    currency: 'KES',
    instructions: 'Include your order number (e.g. ODS-2026-1004) as the payment reference and enter the confirmation code at checkout.',
    isDefault: true,
    active: true,
    isDemoData: true,
    createdAt: '2026-01-10T08:00:00.000Z',
  },
];

const BRANCH_IDS = ['br-nbo-kil', 'br-nbo-wst', 'br-nbo-krn'];

export const INITIAL_CATEGORIES: Category[] = [
  { id: 'cat-produce', slug: 'fruits-and-vegetables', name: 'Fruits and vegetables', description: 'Fresh Kenyan fruits, leafy greens, vine tomatoes, onions, carrots, and herbs.', imageUrl: IMG_PRODUCE, iconKey: 'apple', sortOrder: 1 },
  { id: 'cat-meat-fish', slug: 'meat-poultry-and-fish', name: 'Meat, poultry and fish', description: 'Chilled beef, lamb, free-range chicken, Lake Victoria fish, and seafood.', imageUrl: IMG_MEAT_BEV, iconKey: 'utensils', sortOrder: 2 },
  { id: 'cat-dairy-eggs', slug: 'dairy-and-eggs', name: 'Dairy and eggs', description: 'Fresh pasteurised milk, UHT milk, kienyeji eggs, yoghurt, butter, and cheese.', imageUrl: IMG_DAIRY_BAKERY, iconKey: 'milk', sortOrder: 3 },
  { id: 'cat-bakery', slug: 'bakery-products', name: 'Bakery products', description: 'Daily sliced bread, wholemeal loaves, artisan sourdough, buns, and croissants.', imageUrl: IMG_DAIRY_BAKERY, iconKey: 'wheat', sortOrder: 4 },
  { id: 'cat-cereals-dry', slug: 'cereals-and-dry-foods', name: 'Cereals and dry foods', description: 'Mwea Pishori rice, maize meal, wheat flour, beans, oats, and cooking oils.', imageUrl: IMG_PANTRY, iconKey: 'grain', sortOrder: 5 },
  { id: 'cat-bev', slug: 'beverages', name: 'Beverages', description: 'Kenyan highland tea, roasted coffee, fresh juices, mineral water, and soft drinks.', imageUrl: IMG_MEAT_BEV, iconKey: 'cup-soda', sortOrder: 6 },
  { id: 'cat-snacks', slug: 'snacks-and-confectionery', name: 'Snacks and confectionery', description: 'Roasted macadamia nuts, biscuits, crisps, dark chocolate, and pure honey.', imageUrl: IMG_PANTRY, iconKey: 'cookie', sortOrder: 7 },
  { id: 'cat-clean', slug: 'cleaning-and-household-products', name: 'Cleaning and household products', description: 'Laundry detergents, dish liquids, surface sprays, paper towels, and pet essentials.', imageUrl: IMG_HOUSEHOLD, iconKey: 'sparkles', sortOrder: 8 },
  { id: 'cat-beauty', slug: 'beauty-and-personal-care', name: 'Beauty and personal care', description: 'Hand wash, oral care, body lotions, soaps, haircare, and daily hygiene.', imageUrl: IMG_HOUSEHOLD, iconKey: 'heart', sortOrder: 9 },
  { id: 'cat-baby', slug: 'baby-products', name: 'Baby products', description: 'Gentle diapers, wipes, weaning cereals, and baby bath essentials.', imageUrl: IMG_HOUSEHOLD, iconKey: 'baby', sortOrder: 10 },
  { id: 'cat-frozen', slug: 'frozen-foods', name: 'Frozen foods', description: 'Flash-frozen garden peas, oven chips, chicken wings, and frozen vegetables.', imageUrl: IMG_MEAT_BEV, iconKey: 'snowflake', sortOrder: 11 },
  { id: 'cat-home', slug: 'home-and-kitchen-essentials', name: 'Home and kitchen essentials', description: 'Cookware, insulated flasks, storage containers, utensils, and woven shopping totes.', imageUrl: IMG_HOUSEHOLD, iconKey: 'lamp', sortOrder: 12 },
  { id: 'cat-furniture', slug: 'furniture', name: 'Furniture', description: 'Sofas, dining sets, office chairs, beds, and TV consoles delivered nationwide across Kenya.', imageUrl: IMG_FURNITURE, iconKey: 'sofa', sortOrder: 13 },
  { id: 'cat-electronics', slug: 'electronics', name: 'Electronics', description: 'Smart TVs, refrigerators, microwaves, and home appliances shipped countrywide.', imageUrl: IMG_ELECTRONICS, iconKey: 'tv', sortOrder: 14 },
  { id: 'cat-phones', slug: 'phones-and-tablets', name: 'Phones & Tablets', description: '5G smartphones, student tablets, and unlocked devices with local warranty delivered across Kenya.', imageUrl: IMG_3D_PHONES, iconKey: 'smartphone', sortOrder: 15 },
  { id: 'cat-laptops', slug: 'laptops-and-computing', name: 'Laptops & Computing', description: 'Business & university laptops, printers, and study tech priced fairly for Kenyan schools & citizens.', imageUrl: IMG_3D_LAPTOPS, iconKey: 'laptop', sortOrder: 16 },
  { id: 'cat-accessories', slug: 'accessories', name: 'Accessories', description: 'Power banks, wireless earbuds, smartwatches, backpacks, and fast chargers for daily tech & campus life.', imageUrl: IMG_3D_ACCESSORIES, iconKey: 'headphones', sortOrder: 17 },
  { id: 'cat-sports', slug: 'sports-and-fitness', name: 'Sports & Fitness', description: 'Footballs, basketballs, dumbbells, yoga mats, and running gear for Kenyan schools, clubs & citizens.', imageUrl: IMG_3D_SPORTS, iconKey: 'dumbbell', sortOrder: 18 },
  { id: 'cat-cables', slug: 'power-cables-and-electricals', name: 'Power Cables & Electricals', description: 'Surge strips, heavy-duty reels, USB-C power cords, copper wiring rolls, solar DC & generator cables.', imageUrl: IMG_3D_CABLES, iconKey: 'zap', sortOrder: 19 },
  { id: 'cat-music', slug: 'music-and-band-equipment', name: 'Music & Band Equipment', description: 'Guitars, keyboards, drum kits, PA speakers, wireless mics & school/church band gear across Kenya.', imageUrl: IMG_3D_MUSIC, iconKey: 'music', sortOrder: 20 },
  { id: 'cat-uniforms', slug: 'school-uniforms', name: 'School Uniforms', description: 'White cotton shirts, navy knit sweaters, pleated skirts, grey trousers, ties, socks & leather school shoes across Kenya.', imageUrl: IMG_UNIFORMS, iconKey: 'shirt', sortOrder: 21 },
  { id: 'cat-lab', slug: 'lab-test-apparatus', name: 'Lab Test Apparatus', description: 'Borosilicate beakers, flasks, test tubes, vernier calipers, safety goggles & student microscopes for school and college labs.', imageUrl: IMG_LAB, iconKey: 'flask', sortOrder: 22 },
  { id: 'cat-books', slug: 'books-and-textbooks', name: 'Books & Textbooks', description: 'Kenyan curriculum textbooks, dictionaries, revision guides, exercise books, storybooks & geometry sets.', imageUrl: IMG_BOOKS, iconKey: 'book-open', sortOrder: 23 },
  { id: 'cat-smart-tvs', slug: 'smart-televisions', name: 'Smart Televisions', description: 'Frameless 32" to 65" HD, Full HD, 4K UHD & QLED Android/Google Smart TVs plus wall mounts delivered across Kenya.', imageUrl: IMG_SMART_TVS, iconKey: 'tv', sortOrder: 24 },
  { id: 'cat-woofers', slug: 'woofers-and-home-theatre', name: 'Woofers & Home Theatre', description: 'Powerful 2.1, 3.1 & 5.1 subwoofers (hoofers), Bluetooth tower speakers, soundbars & portable bass systems.', imageUrl: IMG_WOOFERS, iconKey: 'speaker', sortOrder: 25 },
  { id: 'cat-cyber-cafe', slug: 'cyber-cafe-electronics', name: 'Cyber Café Electronics', description: 'Desktop PC bundles, multifunction laser printers, laminators, spiral binders, document scanners, routers & UPS backups.', imageUrl: IMG_CYBER_CAFE, iconKey: 'printer', sortOrder: 26 },
  { id: 'cat-energy', slug: 'energy-and-solar-backup', name: 'Energy & Solar Backup', description: 'Solar home lighting kits, LED bulbs, rechargeable torches, backup lamps, surge protectors & battery packs for Kenyan homes.', imageUrl: IMG_ENERGY, iconKey: 'zap', sortOrder: 27 },
  { id: 'cat-fashion', slug: 'fashion-and-lifestyle', name: 'Fashion & Lifestyle', description: 'Affordable casual wear, hoodies, polos, sports socks, wallets, belts, handbags, rain jackets & everyday umbrellas.', imageUrl: IMG_FASHION, iconKey: 'shirt', sortOrder: 28 },
  { id: 'cat-auto-office', slug: 'automotive-and-business-essentials', name: 'Automotive & Business Essentials', description: 'Car chargers, phone mounts, dash cleaners, microfiber cloths, receipt books, POS thermal rolls & parcel packing tapes.', imageUrl: IMG_AUTO_OFFICE, iconKey: 'briefcase', sortOrder: 29 },
  { id: 'cat-wellness', slug: 'health-wellness-and-fitness', name: 'Health, Wellness & Fitness', description: 'Everyday wellness accessories, yoga mats, water bottles, resistance bands, thermometers & household first-aid kits.', imageUrl: IMG_WELLNESS, iconKey: 'heart-pulse', sortOrder: 30 },
];

export const LEGACY_CATEGORY_MAP: Record<string, string> = {
  'cat-fruits': 'cat-produce',
  'cat-veg': 'cat-produce',
  'cat-meat': 'cat-meat-fish',
  'cat-fish': 'cat-meat-fish',
  'cat-dairy': 'cat-dairy-eggs',
  'cat-bakery': 'cat-bakery',
  'cat-grains': 'cat-cereals-dry',
  'cat-oils': 'cat-cereals-dry',
  'cat-bev': 'cat-bev',
  'cat-snacks': 'cat-snacks',
  'cat-clean': 'cat-clean',
  'cat-pet': 'cat-clean',
  'cat-care': 'cat-beauty',
  'cat-baby': 'cat-baby',
  'cat-frozen': 'cat-frozen',
  'cat-home': 'cat-home',
  'cat-furniture': 'cat-furniture',
  'cat-electronics': 'cat-electronics',
  'cat-phones': 'cat-phones',
  'cat-laptops': 'cat-laptops',
  'cat-accessories': 'cat-accessories',
  'cat-sports': 'cat-sports',
};

export const CATEGORY_SUPPLIER_MAP: Record<string, { id: string; name: string }> = {
  'cat-produce': { id: 'sup-1', name: 'Limuru & Kiambu Growers Co-op' },
  'cat-meat-fish': { id: 'sup-2', name: 'Rift Valley Dairy Direct' },
  'cat-dairy-eggs': { id: 'sup-2', name: 'Rift Valley Dairy Direct' },
  'cat-bakery': { id: 'sup-3', name: 'Unga & Mwea Staples Distributors' },
  'cat-cereals-dry': { id: 'sup-3', name: 'Unga & Mwea Staples Distributors' },
  'cat-bev': { id: 'sup-3', name: 'Unga & Mwea Staples Distributors' },
  'cat-snacks': { id: 'sup-3', name: 'Unga & Mwea Staples Distributors' },
  'cat-clean': { id: 'sup-4', name: 'GreenHome Botanical Supplies Ltd' },
  'cat-beauty': { id: 'sup-4', name: 'GreenHome Botanical Supplies Ltd' },
  'cat-baby': { id: 'sup-4', name: 'GreenHome Botanical Supplies Ltd' },
  'cat-frozen': { id: 'sup-1', name: 'Limuru & Kiambu Growers Co-op' },
  'cat-home': { id: 'sup-4', name: 'GreenHome Botanical Supplies Ltd' },
  'cat-furniture': { id: 'sup-5', name: 'Savanna Timber & Furniture Works' },
  'cat-electronics': { id: 'sup-6', name: 'Apex Electronics & Appliances KE' },
  'cat-phones': { id: 'sup-7', name: 'Nairobi Tech & Mobile Hub KE' },
  'cat-laptops': { id: 'sup-7', name: 'Nairobi Tech & Mobile Hub KE' },
  'cat-accessories': { id: 'sup-7', name: 'Nairobi Tech & Mobile Hub KE' },
  'cat-sports': { id: 'sup-8', name: 'East Africa Sports & Campus Gear' },
  'cat-cables': { id: 'sup-9', name: 'KenVolt Electricals & Cable Depot' },
  'cat-music': { id: 'sup-10', name: 'Savanna Sound & Band Supply KE' },
  'cat-uniforms': { id: 'sup-11', name: 'Nairobi Schoolwear & Tailors Ltd' },
  'cat-lab': { id: 'sup-12', name: 'EduSci Lab Apparatus Kenya' },
  'cat-books': { id: 'sup-13', name: 'Highland Books & Stationery KE' },
  'cat-smart-tvs': { id: 'sup-14', name: 'VisionPlus & SmartScreen Kenya' },
  'cat-woofers': { id: 'sup-15', name: 'BassKing Audio & Hoofers KE' },
  'cat-cyber-cafe': { id: 'sup-16', name: 'CyberTech Bureau & Print Supplies' },
  'cat-energy': { id: 'sup-17', name: 'Helios Kenya Solar & Backup' },
  'cat-fashion': { id: 'sup-18', name: 'Rift Apparel & Lifestyle Co.' },
  'cat-auto-office': { id: 'sup-19', name: 'Mombasa Road Auto & Biz Supplies' },
  'cat-wellness': { id: 'sup-20', name: 'VitalCare Wellness & First-Aid KE' },
};

export const EXTENDED_SUPPLIERS: Supplier[] = [
  { id: 'sup-5', name: 'Savanna Timber & Furniture Works', contactName: 'James Mwangi', phone: '+254722505050', email: 'orders@savannatimber.co.ke', category: 'Furniture & Living', leadTimeDays: 5, balanceKES: 185000 },
  { id: 'sup-6', name: 'Apex Electronics & Appliances KE', contactName: 'Winnie Chebet', phone: '+254722606060', email: 'supply@apexelectronics.co.ke', category: 'Electronics & Appliances', leadTimeDays: 3, balanceKES: 310000 },
  { id: 'sup-7', name: 'Nairobi Tech & Mobile Hub KE', contactName: 'Brian Otieno', phone: '+254722707070', email: 'wholesale@nairobitechhub.co.ke', category: 'Phones, Laptops & Accessories', leadTimeDays: 2, balanceKES: 420000 },
  { id: 'sup-8', name: 'East Africa Sports & Campus Gear', contactName: 'Faith Njeri', phone: '+254722808080', email: 'orders@easportsgear.co.ke', category: 'Sports, Fitness & School Gear', leadTimeDays: 3, balanceKES: 145000 },
  { id: 'sup-9', name: 'KenVolt Electricals & Cable Depot', contactName: 'George Odhiambo', phone: '+254722909090', email: 'sales@kenvoltcables.co.ke', category: 'Power Cables & Electricals', leadTimeDays: 2, balanceKES: 215000 },
  { id: 'sup-10', name: 'Savanna Sound & Band Supply KE', contactName: 'Grace Mutua', phone: '+254722919191', email: 'info@savannasound.co.ke', category: 'Music & Band Equipment', leadTimeDays: 4, balanceKES: 275000 },
  { id: 'sup-11', name: 'Nairobi Schoolwear & Tailors Ltd', contactName: 'Peter Kariuki', phone: '+254722929292', email: 'uniforms@nairobischoolwear.co.ke', category: 'School Uniforms', leadTimeDays: 3, balanceKES: 165000 },
  { id: 'sup-12', name: 'EduSci Lab Apparatus Kenya', contactName: 'Dr. Alice Wambui', phone: '+254722939393', email: 'sales@eduscilab.co.ke', category: 'Lab Test Apparatus', leadTimeDays: 4, balanceKES: 290000 },
  { id: 'sup-13', name: 'Highland Books & Stationery KE', contactName: 'Samuel Ochieng', phone: '+254722949494', email: 'orders@highlandbooks.co.ke', category: 'Books & Textbooks', leadTimeDays: 2, balanceKES: 178000 },
  { id: 'sup-14', name: 'VisionPlus & SmartScreen Kenya', contactName: 'Kevin Mutiso', phone: '+254722959595', email: 'orders@smartscreen.co.ke', category: 'Smart Televisions', leadTimeDays: 2, balanceKES: 380000 },
  { id: 'sup-15', name: 'BassKing Audio & Hoofers KE', contactName: 'Mercy Achieng', phone: '+254722969696', email: 'sales@basskingaudio.co.ke', category: 'Woofers & Home Theatre', leadTimeDays: 2, balanceKES: 245000 },
  { id: 'sup-16', name: 'CyberTech Bureau & Print Supplies', contactName: 'Daniel Kiprop', phone: '+254722979797', email: 'orders@cybertechke.co.ke', category: 'Cyber Café Electronics', leadTimeDays: 2, balanceKES: 410000 },
  { id: 'sup-17', name: 'Helios Kenya Solar & Backup', contactName: 'Esther Ndungu', phone: '+254722989898', email: 'supply@helioskenya.co.ke', category: 'Energy & Solar Backup', leadTimeDays: 3, balanceKES: 260000 },
  { id: 'sup-18', name: 'Rift Apparel & Lifestyle Co.', contactName: 'Joseph Kamau', phone: '+254722990101', email: 'orders@riftapparel.co.ke', category: 'Fashion & Lifestyle', leadTimeDays: 4, balanceKES: 195000 },
  { id: 'sup-19', name: 'Mombasa Road Auto & Biz Supplies', contactName: 'Beatrice Akinyi', phone: '+254722990202', email: 'sales@mombasaroadauto.co.ke', category: 'Automotive & Business Essentials', leadTimeDays: 2, balanceKES: 155000 },
  { id: 'sup-20', name: 'VitalCare Wellness & First-Aid KE', contactName: 'Dr. Paul Muturi', phone: '+254722990303', email: 'orders@vitalcareke.co.ke', category: 'Health, Wellness & Fitness', leadTimeDays: 3, balanceKES: 140000 },
];

type ProductTuple = [
  name: string,
  catId: string,
  subcategory: string,
  brand: string,
  unit: string,
  weight: string,
  buy: number,
  sell: number,
  discount: number | null,
  stock: number,
  minStock: number,
  img: string,
  flags: { f?: boolean; b?: boolean; n?: boolean; t?: boolean },
  description: string
];

const PRODUCT_SPECS: ProductTuple[] = [
  // Fruits and vegetables (10)
  ['Muranga Hass Avocados', 'cat-produce', 'Fruits', 'Highland Fresh', 'Pack of 4', '800g', 110, 180, 150, 64, 15, IMG_PRODUCE, { f: true, b: true }, 'Creamy, buttery Hass avocados harvested from smallholder farms in Murang’a. Ideal for salads, toast, and guacamole.'],
  ['Apple Mangoes (Ngowe)', 'cat-produce', 'Fruits', 'Tana Farms', '1 kg', '1kg', 65, 99, null, 48, 12, IMG_PRODUCE, { f: true, t: true }, 'Sweet, fiber-free Kenyan Ngowe mangoes picked at peak ripeness from the Tana basin.'],
  ['Sweet Kisii Bananas', 'cat-produce', 'Fruits', 'Kisii Orchards', 'Bunch (~1.2 kg)', '1.2kg', 85, 140, null, 82, 20, IMG_PRODUCE, { b: true }, 'Naturally sweet ripe bananas sourced directly from Kisii highland growers.'],
  ['Fresh Valencia Oranges', 'cat-produce', 'Citrus Fruits', 'Rift Valley Citrus', '1 kg Net', '1kg', 130, 210, 185, 36, 10, IMG_PRODUCE, { n: true }, 'Juicy thin-skinned oranges packed with Vitamin C for fresh morning juice.'],
  ['Red Globe Seeded Grapes', 'cat-produce', 'Fruits', 'Fresh Choice', '500g Punnet', '500g', 240, 360, null, 11, 12, IMG_PRODUCE, { t: true }, 'Crisp, sweet chilled grapes washed and sealed in a ventilated punnet.'],
  ['Farm Fresh Sukuma Wiki', 'cat-produce', 'Leafy Greens', 'Limuru Greens', 'Bundle', '400g', 25, 50, null, 110, 25, IMG_PRODUCE, { b: true }, 'Tender young kale leaves harvested every morning in Limuru for everyday Kenyan meals.'],
  ['Vine Ripened Red Tomatoes', 'cat-produce', 'Vegetables', 'Kajiado Harvest', '1 kg', '1kg', 55, 99, 79, 74, 20, IMG_PRODUCE, { f: true, b: true }, 'Plump, aromatic red tomatoes selected firm and juicy for stews and kachumbari.'],
  ['Red Bulb Onions', 'cat-produce', 'Vegetables', 'Oloitokitok Farms', '1 kg Net', '1kg', 70, 129, 99, 95, 20, IMG_PRODUCE, { b: true }, 'Dry-cured sharp red onions with long pantry shelf life.'],
  ['Organic Baby Carrots', 'cat-produce', 'Root Vegetables', 'Kinangop Growers', '500g Pack', '500g', 42, 70, null, 45, 12, IMG_PRODUCE, { n: true }, 'Sweet crunchy carrots washed and ready for roasting, stir-fries, or snacking.'],
  ['Fresh Coriander (Dhania)', 'cat-produce', 'Herbs', 'Limuru Greens', '2 Bunches', '120g', 20, 45, null, 90, 20, IMG_PRODUCE, {}, 'Fragrant green coriander bunches to brighten curries, stews, and salads.'],

  // Meat, poultry and fish (7)
  ['Beef Steak (Boneless Sirloin)', 'cat-meat-fish', 'Beef', 'Highland Butchery', '500g', '500g', 360, 495, 450, 28, 10, IMG_MEAT_BEV, { f: true }, 'Lean, aged boneless sirloin steak trimmed cleanly by our in-house butcher.'],
  ['Molo Lamb Chops', 'cat-meat-fish', 'Lamb', 'Rift Butchery', '500g', '500g', 440, 620, null, 16, 8, IMG_MEAT_BEV, { t: true }, 'Pasture-raised tender lamb chops cut thick for grilling or pan searing.'],
  ['Free-Range Whole Chicken', 'cat-meat-fish', 'Poultry', 'Kenchic Select', '1.4 kg', '1.4kg', 540, 755, null, 22, 8, IMG_MEAT_BEV, { b: true }, 'Fresh chilled kienyeji-style whole chicken, cleaned and ready to roast or stew.'],
  ['Farmers Choice Beef Sausages', 'cat-meat-fish', 'Sausages', 'Farmers Choice', '500g Pack', '500g', 260, 355, 325, 42, 10, IMG_MEAT_BEV, { b: true }, 'Classic seasoned Kenyan beef sausages for quick family breakfasts.'],
  ['Fresh Lake Victoria Tilapia Fillet', 'cat-meat-fish', 'Fish', 'Homa Bay Catch', '500g', '500g', 340, 480, null, 18, 8, IMG_MEAT_BEV, { f: true, n: true }, 'Skinless, boneless white tilapia fillets brought chilled from Lake Victoria.'],
  ['Nile Perch Steak Cuts', 'cat-meat-fish', 'Fish', 'Kisumu Fisheries', '500g', '500g', 320, 440, null, 8, 10, IMG_MEAT_BEV, {}, 'Meaty, mild Nile perch steaks perfect for wet fry, coconut curry, or grilling.'],
  ['Cleaned Tiger Prawns', 'cat-meat-fish', 'Seafood', 'Kilifi Coast', '400g Pack', '400g', 680, 920, null, 0, 5, IMG_MEAT_BEV, { t: true }, 'Wild-caught coastal tiger prawns, deveined and flash-chilled for freshness.'],

  // Dairy and eggs (5)
  ['Brookside Fresh Whole Milk', 'cat-dairy-eggs', 'Fresh Milk', 'Brookside', '500ml Pouch', '500ml', 60, 85, null, 140, 30, IMG_DAIRY_BAKERY, { b: true }, 'Daily pasteurised fresh Kenyan whole milk, rich and creamy.'],
  ['KCC Gold Crown Long Life Milk', 'cat-dairy-eggs', 'UHT Milk', 'New KCC', '1 Litre', '1L', 105, 138, 125, 96, 24, IMG_DAIRY_BAKERY, { f: true, b: true }, 'Homogenised UHT milk for pantry convenience and smooth tea or coffee.'],
  ['Farm Fresh Kienyeji Eggs', 'cat-dairy-eggs', 'Eggs', 'Kiambu Poultry', 'Tray of 30', '1.8kg', 410, 519, null, 34, 10, IMG_DAIRY_BAKERY, { f: true, b: true }, 'Deep-yolk free-range eggs carefully packed in a sturdy recycled pulp tray.'],
  ['Artisan Natural Plain Yoghurt', 'cat-dairy-eggs', 'Yoghurt', 'Bio Food Products', '450ml Tub', '450ml', 145, 205, null, 29, 10, IMG_DAIRY_BAKERY, { n: true }, 'Thick unsweetened probiotic yoghurt crafted from fresh Rift Valley milk.'],
  ['KCC Salted Creamery Butter', 'cat-dairy-eggs', 'Butter & Spreads', 'New KCC', '250g Block', '250g', 280, 370, null, 24, 8, IMG_DAIRY_BAKERY, {}, 'Rich golden butter churned from Kenyan farm cream for baking and spreading.'],

  // Bakery products (4)
  ['Festive White Sliced Bread', 'cat-bakery', 'Sliced Bread', 'Festive', '400g Loaf', '400g', 48, 65, 62, 75, 20, IMG_DAIRY_BAKERY, { b: true }, 'Soft, fresh daily-baked white bread slices fortified with essential vitamins.'],
  ['Broadways Wholemeal Brown Bread', 'cat-bakery', 'Brown Bread', 'Broadways', '400g Loaf', '400g', 54, 72, null, 68, 20, IMG_DAIRY_BAKERY, {}, 'Wholesome high-fibre brown bread baked fresh every morning.'],
  ['Country Sourdough Boule', 'cat-bakery', 'Artisan Bread', 'Doorstep Bakery', '650g Loaf', '650g', 190, 310, 275, 14, 6, IMG_DAIRY_BAKERY, { f: true, n: true }, 'Slow-fermented crusty sourdough loaf with a chewy open crumb.'],
  ['All-Butter French Croissants', 'cat-bakery', 'Pastries', 'Doorstep Bakery', 'Pack of 4', '280g', 180, 290, null, 20, 8, IMG_DAIRY_BAKERY, { t: true }, 'Flaky laminated golden croissants baked fresh for weekend mornings.'],

  // Cereals and dry foods (7)
  ['Mwea Pishori Aromatic Rice', 'cat-cereals-dry', 'Rice', 'Mwea Heritage', '2 kg Pack', '2kg', 380, 590, 490, 72, 18, IMG_PANTRY, { f: true, b: true }, 'Authentic long-grain aromatic Pishori rice grown in the Mwea irrigation plains.'],
  ['Jogoo Fortified Maize Meal', 'cat-cereals-dry', 'Maize Flour', 'Unga Ltd', '2 kg Pack', '2kg', 128, 170, null, 120, 30, IMG_PANTRY, { b: true }, 'Smooth sifted white maize meal enriched with iron, zinc, and vitamins for ugali.'],
  ['Pembe All-Purpose Wheat Flour', 'cat-cereals-dry', 'Wheat Flour', 'Pembe', '2 kg Pack', '2kg', 138, 189, 183, 88, 25, IMG_PANTRY, { b: true }, 'Refined bakers wheat flour perfect for chapatis, mandazi, and home baking.'],
  ['Red Kidney Beans (Wairimu)', 'cat-cereals-dry', 'Beans & Legumes', 'Rift Harvest', '1 kg Pack', '1kg', 140, 210, null, 54, 15, IMG_PANTRY, {}, 'Clean, sorted fast-cooking dry Kenyan beans packed with plant protein.'],
  ['Wholegrain Rolled Oats', 'cat-cereals-dry', 'Breakfast Cereals', 'Quaker Style', '500g Bag', '500g', 165, 240, null, 41, 10, IMG_PANTRY, { n: true }, 'Hearty whole rolled oats ready in five minutes for warm porridge or overnight oats.'],
  ['Elianto Pure Corn Cooking Oil', 'cat-cereals-dry', 'Cooking Oils', 'Elianto', '2 Litre Bottle', '2L', 510, 665, 620, 46, 12, IMG_PANTRY, { b: true }, 'Light, zero-cholesterol refined corn oil great for frying and sautéing.'],
  ['Extra Virgin Olive Oil', 'cat-cereals-dry', 'Cooking Oils', 'Mediterranean Press', '500ml Bottle', '500ml', 620, 890, null, 15, 6, IMG_PANTRY, { f: true, n: true }, 'First cold-pressed extra virgin olive oil for dressings and finishing dishes.'],

  // Beverages (4)
  ['Ketepa Pride Kenyan Tea Bags', 'cat-bev', 'Tea', 'Ketepa', '100 Bags (200g)', '200g', 185, 260, null, 62, 15, IMG_MEAT_BEV, { b: true }, 'Classic brisk Kericho black tea bags delivering a rich amber brew.'],
  ['Dormans Safari Pure Ground Coffee', 'cat-bev', 'Coffee', 'Dormans', '250g Pack', '250g', 340, 480, 440, 31, 10, IMG_MEAT_BEV, { f: true }, 'Medium-roast single-origin AA Kenyan Arabica beans ground for plunger or filter.'],
  ['Cold-Pressed Passion & Mango Juice', 'cat-bev', 'Juices', 'Del Monte Select', '1 Litre Bottle', '1L', 175, 249, null, 44, 12, IMG_MEAT_BEV, { t: true, n: true }, '100% pure fruit juice blend with no added sugar or preservatives.'],
  ['Keringet Sparkling Mineral Water', 'cat-bev', 'Water', 'Keringet', '1 Litre Glass', '1L', 110, 165, null, 58, 15, IMG_MEAT_BEV, {}, 'Crisp naturally filtered highland spring water lightly carbonated.'],

  // Snacks and confectionery (3)
  ['Macadamia Roasted Salted Nuts', 'cat-snacks', 'Nuts', 'Thika Orchards', '150g Jar', '150g', 280, 410, 370, 27, 8, IMG_PANTRY, { f: true }, 'Crunchy Grade-1 Kenyan macadamia kernels gently dry-roasted with sea salt.'],
  ['Manji Digestive Whole Wheat Biscuits', 'cat-snacks', 'Biscuits', 'Manji', '200g Pack', '200g', 95, 145, null, 64, 15, IMG_PANTRY, {}, 'Lightly sweetened crisp wheat biscuits ideal for afternoon chai.'],
  ['Pure Highland Acacia Honey', 'cat-snacks', 'Honey & Spreads', 'Baringo Apiaries', '350g Jar', '350g', 360, 520, null, 19, 6, IMG_PANTRY, { n: true }, 'Raw unfiltered floral honey harvested sustainably from Baringo hives.'],

  // Cleaning and household products (5)
  ['Botanical Multi-Surface Spray', 'cat-clean', 'Surface Care', 'GreenHome KE', '500ml Spray', '500ml', 210, 320, null, 38, 10, IMG_HOUSEHOLD, { n: true }, 'Plant-derived citrus and eucalyptus surface cleaner safe for kitchen stone.'],
  ['Omo Fast Action Washing Powder', 'cat-clean', 'Laundry', 'Unilever', '1 kg Pack', '1kg', 270, 360, 330, 66, 16, IMG_HOUSEHOLD, { b: true }, 'Deep-cleaning enzyme laundry detergent formulated for bright whites and colours.'],
  ['Sunlight Lemon Dishwashing Liquid', 'cat-clean', 'Dish Care', 'Unilever', '750ml Bottle', '750ml', 190, 265, null, 52, 12, IMG_HOUSEHOLD, {}, 'Concentrated grease-cutting dish liquid with a gentle fresh lemon scent.'],
  ['Bamboo Soft Facial & Kitchen Towels', 'cat-clean', 'Paper Goods', 'EcoWipe', '4 Rolls', '600g', 240, 345, null, 9, 12, IMG_HOUSEHOLD, {}, 'Absorbent unbleached two-ply kitchen rolls made from renewable bamboo fibres.'],
  ['Complete Beef & Grain Dog Food', 'cat-clean', 'Pet Care', 'Safari Paws', '2 kg Bag', '2kg', 520, 740, null, 14, 5, IMG_HOUSEHOLD, {}, 'Balanced adult dog kibble formulated with Kenyan beef, maize, and Omega-6 oils.'],

  // Beauty and personal care (3)
  ['Amber Botanical Liquid Hand Wash', 'cat-beauty', 'Hand Care', 'GreenHome KE', '300ml Pump', '300ml', 190, 295, null, 33, 10, IMG_HOUSEHOLD, { f: true }, 'Moisturising olive and aloe hand soap in a refillable frosted amber bottle.'],
  ['Colgate Total Clean Toothpaste', 'cat-beauty', 'Oral Care', 'Colgate', '100ml Tube', '100ml', 168, 250, 239, 74, 15, IMG_HOUSEHOLD, { b: true }, '12-hour whole-mouth protection toothpaste with refreshing mint flavour.'],
  ['Shea & Avocado Body Lotion', 'cat-beauty', 'Skincare', 'Savanna Glow', '400ml Bottle', '400ml', 320, 480, 430, 26, 8, IMG_HOUSEHOLD, { n: true }, 'Fast-absorbing daily body lotion blended with East African shea and avocado oil.'],

  // Baby products (2)
  ['SoftCare Gentle Baby Diapers (Size 3)', 'cat-baby', 'Diapers', 'SoftCare', '48 Count', '1.4kg', 780, 1050, null, 24, 8, IMG_HOUSEHOLD, { b: true }, 'Breathable, leak-guard baby diapers designed for sensitive newborn skin.'],
  ['Organic Oat & Banana Baby Cereal', 'cat-baby', 'Baby Food', 'TinyRoots KE', '250g Tin', '250g', 290, 420, null, 18, 6, IMG_PANTRY, { n: true }, 'Iron-fortified smooth weaning cereal with zero added sugar or artificial colours.'],

  // Frozen foods (2)
  ['Flash-Frozen Sweet Garden Peas', 'cat-frozen', 'Frozen Vegetables', 'Highland Freeze', '500g Pack', '500g', 135, 210, null, 39, 10, IMG_PRODUCE, {}, 'Picked and frozen within hours to lock in sweetness and vibrant colour.'],
  ['Crispy Home-Style Oven Chips', 'cat-frozen', 'Frozen Potatoes', 'Kinangop Freeze', '1 kg Pack', '1kg', 210, 320, 285, 31, 10, IMG_PRODUCE, { t: true }, 'Pre-cut Kenyan potato fries ready to air-fry or bake crisp in 18 minutes.'],

  // Home and kitchen essentials (3)
  ['Natural Woven Market Tote Bag', 'cat-home', 'Eco Bags', 'Kiondo Craft', 'Large', '350g', 380, 580, null, 21, 6, IMG_HOUSEHOLD, { f: true }, 'Handwoven sisal grocery tote with leather handles for reusable market trips.'],
  ['Stainless Steel Insulated Flask', 'cat-home', 'Drinkware', 'HomeCraft KE', '750ml', '480g', 620, 950, 840, 24, 6, IMG_HOUSEHOLD, { n: true }, 'Double-wall vacuum flask keeping tea hot for 12 hours or water chilled all day.'],
  ['Airtight Glass Food Storage Set', 'cat-home', 'Kitchen Storage', 'HomeCraft KE', 'Set of 3', '1.4kg', 820, 1250, null, 16, 5, IMG_HOUSEHOLD, { f: true }, 'Borosilicate glass pantry and meal-prep containers with snap-lock silicone lids.'],

  // Furniture (6) — Nationwide Kenya freight delivery
  ['Olive Velvet 3-Seater Sofa', 'cat-furniture', 'Living Room', 'Savanna Living', '1 Piece', '52kg', 34000, 48500, 44900, 9, 2, IMG_FURNITURE, { f: true, b: true }, 'Deep-seated kiln-dried hardwood sofa upholstered in stain-resistant olive velvet. Insured freight delivery across Kenya.'],
  ['Solid Mvule Oak Coffee Table', 'cat-furniture', 'Living Room', 'Savanna Living', '1 Piece', '18kg', 9500, 14800, null, 14, 3, IMG_FURNITURE, { n: true }, 'Hand-finished Kenyan hardwood coffee table with rounded corners and lower storage shelf.'],
  ['Ergonomic Mesh Office Chair', 'cat-furniture', 'Office Furniture', 'WorkPro KE', '1 Piece', '13kg', 7800, 12500, 10900, 19, 4, IMG_FURNITURE, { t: true, b: true }, 'Breathable lumbar-support office chair with adjustable armrests, tilt lock, and heavy-duty casters.'],
  ['6-Seater Hardwood Dining Table Set', 'cat-furniture', 'Dining Room', 'Savanna Living', '7-Piece Set', '68kg', 39000, 56000, null, 6, 2, IMG_FURNITURE, { f: true }, 'Family-sized solid timber dining table paired with six cushioned upright chairs. Dispatched countrywide.'],
  ['Queen Size Platform Bed Frame (5×6)', 'cat-furniture', 'Bedroom', 'Rift Timber Craft', '1 Piece', '44kg', 21000, 31500, 28900, 8, 2, IMG_FURNITURE, { n: true }, 'Modern low-profile hardwood queen bed frame with reinforced slatted base for orthopedic support.'],
  ['Modern Floating TV Console Unit', 'cat-furniture', 'Living Room', 'WorkPro KE', '1 Piece (160cm)', '22kg', 8200, 13400, null, 11, 3, IMG_FURNITURE, {}, 'Minimalist walnut-finish media console with concealed cable routing and soft-close storage drawers.'],

  // Electronics (7) — Nationwide Kenya courier & freight delivery
  ['55" 4K UHD Smart LED TV', 'cat-electronics', 'Televisions', 'VisionPlus KE', '1 Unit', '14kg', 33000, 44900, 41500, 12, 3, IMG_ELECTRONICS, { f: true, b: true }, 'Frameless 55-inch 4K HDR smart television with built-in Wi-Fi, YouTube, Netflix, and Dolby Audio. 2-year warranty.'],
  ['250L Double-Door Inverter Fridge', 'cat-electronics', 'Major Appliances', 'Von Kenya', '1 Unit', '46kg', 36500, 48995, null, 7, 2, IMG_ELECTRONICS, { f: true, n: true }, 'Energy-saving frost-free double-door refrigerator with rapid cooling and stabilizer-free inverter compressor.'],
  ['23L Digital Microwave Oven', 'cat-electronics', 'Kitchen Appliances', 'Ramtons', '1 Unit', '12kg', 8600, 12400, 11200, 18, 4, IMG_ELECTRONICS, { b: true }, '800W stainless-trim digital microwave with defrost presets, child lock, and quick-reheat buttons.'],
  ['Heavy-Duty Countertop Blender (1200W)', 'cat-electronics', 'Kitchen Appliances', 'NutriBlend KE', '1 Unit', '3.8kg', 4200, 6800, 5950, 24, 5, IMG_ELECTRONICS, { t: true }, 'Commercial-grade stainless steel blades with 2L BPA-free jar for smoothies, nut butters, and crushing ice.'],
  ['14" Core i5 Business Laptop (16GB / 512GB)', 'cat-electronics', 'Computers', 'ThinkLine', '1 Unit', '1.6kg', 48000, 64900, 59900, 10, 2, IMG_ELECTRONICS, { f: true, t: true }, 'Slim FHD anti-glare laptop powered by 12th Gen Intel Core i5, 16GB RAM, and 512GB NVMe SSD. Ships insured nationwide.'],
  ['128GB 5G Dual-SIM Smartphone', 'cat-electronics', 'Mobile Phones', 'NovaMobile', '1 Unit', '350g', 17500, 24900, null, 21, 5, IMG_ELECTRONICS, { n: true, b: true }, 'AMOLED 120Hz display smartphone with 50MP triple camera, 5000mAh fast-charge battery, and dual SIM 5G.'],
  ['Wireless Noise-Cancelling Headphones', 'cat-electronics', 'Audio', 'SoundWave Pro', '1 Unit', '420g', 5400, 8900, 7900, 28, 6, IMG_ELECTRONICS, {}, 'Over-ear Bluetooth 5.3 headphones with active noise cancellation, 40-hour battery life, and clear mic.'],

  // Phones & Tablets (6) — High-demand Kenyan market prices with transparent anti-overcharge discounts
  ['Samsung Galaxy A15 5G (128GB)', 'cat-phones', 'Smartphones', 'Samsung', '1 Unit', '200g', 17200, 24500, 21499, 24, 5, IMG_3D_PHONES, { f: true, b: true, t: true }, '6.5" Super AMOLED 90Hz smartphone with 50MP camera, 5000mAh fast-charge battery, and East Africa warranty.'],
  ['Xiaomi Redmi Note 13 (256GB)', 'cat-phones', 'Smartphones', 'Xiaomi', '1 Unit', '190g', 18800, 26500, 23200, 19, 4, IMG_3D_PHONES, { b: true, n: true }, '120Hz AMOLED display, 108MP triple camera, 33W fast charging, and generous 256GB storage.'],
  ['Tecno Spark 20 Pro (256GB)', 'cat-phones', 'Smartphones', 'Tecno', '1 Unit', '205g', 14200, 20500, 17900, 32, 6, IMG_3D_PHONES, { b: true }, 'Popular Kenyan student & everyday smartphone featuring 8GB+8GB RAM, 108MP camera, and dual speakers.'],
  ['Apple iPhone 13 (128GB Unlocked)', 'cat-phones', 'Smartphones', 'Apple', '1 Unit', '174g', 58500, 76000, 68900, 9, 2, IMG_3D_PHONES, { f: true, t: true }, 'Factory-unlocked 6.1" Super Retina XDR smartphone with A15 Bionic chip and cinematic dual-camera system.'],
  ['Infinix Hot 40 Pro (256GB)', 'cat-phones', 'Smartphones', 'Infinix', '1 Unit', '199g', 13900, 19900, 17200, 26, 6, IMG_3D_PHONES, { n: true }, 'Smooth 120Hz gaming-ready display with Helio G99 processor and 5000mAh all-day battery.'],
  ['Samsung Galaxy Tab A9+ Student Tablet (11")', 'cat-phones', 'Tablets', 'Samsung', '1 Unit', '480g', 23500, 32500, 28400, 15, 3, IMG_3D_PHONES, { f: true }, '11-inch FHD+ tablet tailored for Kenyan university coursework, e-books, Zoom lectures, and family use.'],

  // Laptops & Computing (6) — University, school & office laptops shipped insured nationwide
  ['HP Pavilion 15 Core i5 (16GB / 512GB)', 'cat-laptops', 'Laptops', 'HP', '1 Unit', '1.75kg', 54000, 74900, 66900, 14, 3, IMG_3D_LAPTOPS, { f: true, b: true }, '15.6" FHD laptop with 12th Gen Intel Core i5, 16GB RAM, and 512GB SSD. Built for university & remote work.'],
  ['Lenovo ThinkPad E14 Core i5 (16GB / 512GB)', 'cat-laptops', 'Laptops', 'Lenovo', '1 Unit', '1.64kg', 59000, 81500, 72900, 11, 2, IMG_3D_LAPTOPS, { f: true, t: true }, 'Military-grade durable ThinkPad keyboard, FHD anti-glare display, rapid charge, and business security.'],
  ['Dell Latitude 5420 Student & Pro (16GB / 512GB)', 'cat-laptops', 'Laptops', 'Dell', '1 Unit', '1.4kg', 44500, 61000, 53900, 16, 3, IMG_3D_LAPTOPS, { b: true }, 'Certified reliable 14" compact laptop ideal for Kenyan university students, coding, and accounting software.'],
  ['Apple MacBook Air M2 (13.6" 256GB)', 'cat-laptops', 'Laptops', 'Apple', '1 Unit', '1.24kg', 102000, 134000, 119900, 7, 2, IMG_3D_LAPTOPS, { f: true, n: true }, 'Silent fanless M2 performance with 18-hour battery life and Liquid Retina display. Insured countrywide delivery.'],
  ['HP ProBook 450 G9 Core i7 (16GB / 512GB)', 'cat-laptops', 'Laptops', 'HP', '1 Unit', '1.74kg', 68000, 92000, 81900, 8, 2, IMG_3D_LAPTOPS, { t: true }, 'High-speed Intel Core i7 productivity machine for engineering, design, SMEs, and school labs.'],
  ['Epson EcoTank L3250 Wi-Fi Campus Printer', 'cat-laptops', 'Printers', 'Epson', '1 Unit', '3.9kg', 18200, 26500, 22900, 12, 3, IMG_3D_LAPTOPS, { n: true }, 'Refillable ink-tank all-in-one print/scan/copy Wi-Fi printer delivering ultra-low cost per page for schools & homes.'],

  // Accessories (6) — Fast-moving mobile, laptop & campus tech essentials
  ['20,000mAh Fast-Charge Power Bank (22.5W)', 'cat-accessories', 'Power Banks', 'Oraimo Style', '1 Unit', '410g', 1650, 2900, 2350, 48, 10, IMG_3D_ACCESSORIES, { b: true, f: true }, 'High-capacity dual-USB and USB-C PD fast-charging power bank built for long commutes and campus days.'],
  ['65W GaN USB-C Fast Laptop & Phone Charger', 'cat-accessories', 'Chargers', 'VoltCore KE', '1 Unit', '165g', 1400, 2500, 1990, 39, 8, IMG_3D_ACCESSORIES, { n: true }, 'Compact Gallium Nitride fast wall charger that safely powers laptops, tablets, and smartphones simultaneously.'],
  ['True Wireless Earbuds Pro (ANC)', 'cat-accessories', 'Audio', 'SoundWave Pro', '1 Unit', '95g', 1950, 3400, 2790, 44, 10, IMG_3D_ACCESSORIES, { b: true, t: true }, 'Clear calls, deep bass, touch controls, and 30-hour total battery life with pocket charging case.'],
  ['Water-Resistant 15.6" Laptop Backpack', 'cat-accessories', 'Bags', 'CampusPack KE', '1 Unit', '680g', 1500, 2750, 2190, 35, 8, IMG_3D_ACCESSORIES, { f: true, b: true }, 'Padded shock-proof laptop compartment, anti-theft pocket, and USB pass-through port for students & commuters.'],
  ['Bluetooth Smart Watch Series 9 (AMOLED)', 'cat-accessories', 'Wearables', 'PulseFit KE', '1 Unit', '110g', 2800, 4800, 3890, 29, 6, IMG_3D_ACCESSORIES, { t: true, n: true }, 'Heart-rate, SpO2, sleep tracking, step counter, and crisp Bluetooth calling with 7-day battery.'],
  ['5-in-1 USB-C Hub & 4K HDMI Adapter', 'cat-accessories', 'Adapters', 'TechLink KE', '1 Unit', '85g', 1150, 2100, 1690, 33, 8, IMG_3D_ACCESSORIES, {}, 'Aluminum USB-C hub adding 4K HDMI, three USB 3.0 ports, and SD card reader for modern ultrabooks.'],

  // Sports & Fitness (6) — Schools, clubs, gyms & Kenyan youth athletes
  ['Match-Grade Size 5 Football', 'cat-sports', 'Team Sports', 'ProKick KE', '1 Ball', '430g', 1150, 2100, 1690, 42, 10, IMG_3D_SPORTS, { f: true, b: true }, 'Thermo-bonded all-weather Size 5 football engineered for Kenyan schools, academies, and turf matches.'],
  ['Official Indoor/Outdoor Basketball (Size 7)', 'cat-sports', 'Team Sports', 'HoopMaster', '1 Ball', '620g', 1350, 2450, 1950, 30, 8, IMG_3D_SPORTS, { b: true }, 'Deep-channel high-grip composite leather basketball built for school courts and outdoor play.'],
  ['Non-Slip TPE Yoga & Exercise Mat (8mm)', 'cat-sports', 'Fitness', 'ActiveKenya', '1 Mat + Strap', '950g', 950, 1800, 1390, 38, 8, IMG_3D_SPORTS, { n: true }, 'Extra-cushion eco-friendly exercise mat with alignment lines and carry strap for home or studio workouts.'],
  ['Adjustable Cast-Iron Dumbbell Set (20kg)', 'cat-sports', 'Strength', 'IronFlex KE', '20kg Pair', '20kg', 3400, 5600, 4750, 14, 4, IMG_3D_SPORTS, { f: true, t: true }, 'Heavy-duty threaded steel dumbbells with rubber-grip bars and spin-lock collars for home strength training.'],
  ['Breathable Running Shoes (Unisex)', 'cat-sports', 'Footwear', 'StrideKE', '1 Pair (EU 38–45)', '640g', 2200, 3950, 3290, 27, 6, IMG_3D_SPORTS, { t: true }, 'Lightweight cushioned mesh running trainers designed for track training, morning jogs, and gym sessions.'],
  ['Stainless Gym Shaker & Speed Jump Rope Kit', 'cat-sports', 'Training Gear', 'ActiveKenya', '2-Piece Kit', '420g', 680, 1300, 990, 46, 10, IMG_3D_SPORTS, { n: true }, 'Leak-proof 700ml shaker bottle paired with a tangle-free bearing jump rope for school PE and cardio.'],

  // Power Cables & Electricals (8) — Value, Middle & High-Class
  ['3-Way Switched Power Extension Cable (2m)', 'cat-cables', 'Extension Cords', 'KenVolt Basic', '1 Unit', '420g', 420, 750, 650, 85, 20, IMG_3D_CABLES, { b: true }, 'Affordable 3-pin Type G extension cord with child-safe shutters and thermal fuse for everyday home use.'],
  ['3-Pin Laptop & Desktop AC Power Cord (1.8m)', 'cat-cables', 'Device Power Cords', 'PowerLink KE', '1 Cord', '240g', 280, 550, 480, 110, 25, IMG_3D_CABLES, { b: true }, 'Heavy-insulated UK/Kenya 3-pin kettle and cloverleaf laptop power cable compatible with HP, Dell & Lenovo adapters.'],
  ['100W Braided USB-C Fast Power Cable (2m)', 'cat-cables', 'USB Power Cables', 'Anker Style KE', '1 Cable', '90g', 620, 1250, 1050, 74, 15, IMG_3D_CABLES, { t: true, n: true }, 'E-marker certified braided Type-C to Type-C charging & power delivery cable for laptops, tablets, and 5G phones.'],
  ['6-Way Surge Protector Extension Strip (3m)', 'cat-cables', 'Surge Protectors', 'VoltGuard KE', '1 Unit', '780g', 1650, 2950, 2550, 48, 10, IMG_3D_CABLES, { f: true, b: true }, 'Individual switches, neon power indicators, and spike surge protection for TVs, fridges, routers, and home offices.'],
  ['Heavy-Duty 30m Power Cable Reel (13A)', 'cat-cables', 'Extension Reels', 'KenVolt Pro', '30m Drum', '4.2kg', 3400, 5400, 4790, 22, 5, IMG_3D_CABLES, { f: true, t: true }, 'Open-drum thermal-cutout power extension reel ideal for events, workshops, compounds, and outdoor sound setups.'],
  ['Pure Copper Twin & Earth Wiring Cable (2.5mm²)', 'cat-cables', 'Electrical Wiring', 'East Africa Cables', '100m Roll', '11kg', 5900, 8400, 7650, 16, 4, IMG_3D_CABLES, { b: true }, 'KEBS-grade 2.5mm² PVC-insulated pure copper ring-main cable roll for residential and commercial electrical installations.'],
  ['Solar DC Twin Power Cable Roll (6mm²)', 'cat-cables', 'Solar & Backup', 'SolarMax KE', '50m Roll', '7.5kg', 6800, 9900, 8990, 14, 4, IMG_3D_CABLES, { n: true }, 'UV-resistant double-insulated tinned copper DC cable rated for rooftop solar panels and inverter backup banks.'],
  ['Industrial 3-Phase Generator Power Cable (25m)', 'cat-cables', 'Industrial Cables', 'KenVolt Pro', '25m Armoured', '14kg', 12900, 18500, 16900, 9, 3, IMG_3D_CABLES, { f: true }, 'Weatherproof heavy-gauge industrial armoured generator feeder cable built for commercial estates, schools, and stages.'],

  // Music & Band Equipment (8) — Value, Middle & High-Class (Schools, Churches, Studios & Bands)
  ['Entry Acoustic Guitar Starter Pack (38")', 'cat-music', 'Guitars', 'RhythmKE', '1 Guitar + Bag', '2.4kg', 3100, 4900, 4390, 26, 6, IMG_3D_MUSIC, { b: true, n: true }, 'Warm-tone spruce student acoustic guitar with gig bag, strap, spare strings, and picks — great for beginners.'],
  ['Wired Dynamic Stage Microphone & XLR Cable', 'cat-music', 'Microphones', 'StagePro KE', '1 Mic + 5m Cable', '680g', 1450, 2600, 2190, 45, 10, IMG_3D_MUSIC, { b: true }, 'Cardioid metal-body vocal microphone with crisp feedback rejection for classrooms, meetings, and worship teams.'],
  ['61-Key Portable Digital Band Keyboard', 'cat-music', 'Keyboards', 'Yamaha Style KE', '1 Keyboard + Stand', '5.8kg', 14200, 22500, 19900, 14, 4, IMG_3D_MUSIC, { f: true, t: true }, 'Velocity-sensitive 61-key synthesizer keyboard with 300+ tones, rhythms, sustain input, and X-frame stand.'],
  ['Dual UHF Wireless Microphone System', 'cat-music', 'Microphones', 'Savanna Sound', '2 Mics + Receiver', '2.1kg', 8400, 13900, 12400, 18, 4, IMG_3D_MUSIC, { f: true, b: true }, 'Long-range interference-free dual handheld UHF wireless microphones ideal for MCs, school assemblies, and bands.'],
  ['15-Inch Active PA Band Speaker (400W RMS)', 'cat-music', 'PA Systems', 'Savanna Sound', '1 Speaker', '18kg', 18500, 27900, 24900, 11, 3, IMG_3D_MUSIC, { f: true, t: true }, 'Bi-amplified Bluetooth/XLR active stage speaker delivering clear punchy sound for live bands, churches, and halls.'],
  ['Marching Snare & Brass Band Starter Kit', 'cat-music', 'School Band Gear', 'Kenya Brass Co.', '3-Piece Kit', '8.5kg', 21500, 32900, 29500, 8, 2, IMG_3D_MUSIC, { n: true }, 'Durable chrome marching snare drum with harness carrier, practice sticks, and student trumpet built for school bands.'],
  ['Complete 5-Piece Acoustic Drum Kit', 'cat-music', 'Drums', 'StagePro KE', 'Full 5-Piece Set', '34kg', 44500, 68500, 61900, 6, 2, IMG_3D_MUSIC, { f: true }, 'Full-size poplar shell acoustic drum set with bass drum, snare, toms, brass cymbals, pedals, stands, and throne.'],
  ['Pro 12-Channel Band Mixer & Dual Amp Rig', 'cat-music', 'Live Sound Rigs', 'Savanna Sound', 'Complete Rig', '26kg', 52000, 76500, 69900, 5, 2, IMG_3D_MUSIC, { f: true, t: true }, '12-channel digital effects mixing console paired with dual 600W power amplifier rack for concerts, churches & studios.'],

  // Cross-Category Tiered High-Demand Upgrades (8) — Low, Middle & High Class Balance
  ['Everyday Fortified Maize Flour Economy Pack', 'cat-cereals-dry', 'Maize Flour', 'Unga Ltd', '500g Pack', '500g', 32, 48, 45, 160, 40, IMG_PANTRY, { b: true }, 'Single-meal budget fortified white maize flour pack tailored for students and everyday affordable households.'],
  ['Economy Pure Vegetable Cooking Oil (500ml)', 'cat-cereals-dry', 'Cooking Oils', 'FreshFri', '500ml Pouch', '500ml', 110, 155, 140, 125, 30, IMG_PANTRY, { b: true }, 'Convenient pocket-friendly 500ml vegetable cooking oil pouch for daily Kenyan cooking needs.'],
  ['Digital Rapid-Air Fryer (4.5L Family Size)', 'cat-electronics', 'Small Appliances', 'Nunix Pro', '1 Unit', '4.8kg', 4800, 7900, 6950, 22, 6, IMG_ELECTRONICS, { t: true, b: true }, 'Oil-free crisp frying with digital touchscreen presets, dishwasher-safe basket, and 1-year warranty.'],
  ['Hot, Cold & Normal Water Dispenser', 'cat-electronics', 'Home Appliances', 'Mika KE', '1 Unit', '14kg', 7800, 13995, 9995, 16, 4, IMG_ELECTRONICS, { f: true }, 'Freestanding top-loading stainless tank water dispenser ideal for middle-class homes, offices, and schools.'],
  ['Executive Orthopaedic King Mattress (6x6)', 'cat-furniture', 'Bedroom', 'Savanna Living', '1 Mattress', '28kg', 21500, 34900, 30900, 10, 3, IMG_FURNITURE, { f: true }, 'High-density pocket-spring orthopaedic king mattress engineered for luxury comfort and spinal support.'],
  ['Barista Pro Espresso & Cappuccino Maker', 'cat-home', 'Coffee Makers', 'BrewMaster KE', '1 Unit', '6.2kg', 16800, 26500, 23900, 9, 2, IMG_HOUSEHOLD, { n: true, t: true }, '15-bar stainless steel espresso machine with milk frother wand for executive kitchens and boardrooms.'],
  ['Flagship 65-Inch 4K OLED Smart TV', 'cat-electronics', 'Televisions', 'LG / Sony Class', '1 Unit', '24kg', 79000, 118000, 105900, 6, 2, IMG_ELECTRONICS, { f: true, t: true }, 'Cinema-grade 65-inch 4K OLED ultra-thin television with Dolby Atmos audio, voice remote, and 2-year warranty.'],
  ['Premium 4-Door Inverter French Fridge (520L)', 'cat-electronics', 'Major Appliances', 'Samsung / Hisense', '1 Unit', '88kg', 69000, 99500, 89900, 5, 2, IMG_ELECTRONICS, { f: true }, 'Ultra-quiet digital inverter side-by-side fridge with water dispenser and multi-air-flow cooling for executive homes.'],

  // School Uniforms (6) — Primary & Secondary Kenyan Schools
  ['Crisp White Cotton School Shirts (2-Pack)', 'cat-uniforms', 'Shirts', 'KenyaWear School', '2-Pack (Sizes 28–42)', '460g', 620, 980, 850, 75, 15, IMG_UNIFORMS, { b: true, f: true }, 'Breathable poly-cotton non-iron white button-down school shirts tailored for primary and secondary students across Kenya.'],
  ['Navy Blue Knit V-Neck School Sweater', 'cat-uniforms', 'Sweaters', 'KenyaWear School', '1 Sweater (Sizes 26–42)', '520g', 780, 1250, 1090, 58, 12, IMG_UNIFORMS, { b: true, n: true }, 'Soft warm acrylic-wool blend V-neck pullover knit resistant to pilling, ideal for chilly Nairobi and highland mornings.'],
  ['Tailored Grey School Trousers / Pleated Skirt', 'cat-uniforms', 'Trousers & Skirts', 'KenyaWear School', '1 Piece (Sizes 26–40)', '440g', 680, 1100, 950, 64, 15, IMG_UNIFORMS, { b: true }, 'Durable crease-resistant grey school trousers and pleated skirts with reinforced seams for daily term wear.'],
  ['Maroon & Green Striped Tie + Socks Kit', 'cat-uniforms', 'Accessories', 'CampusPride KE', '1 Tie + 3 Pairs Socks', '260g', 340, 590, 490, 92, 20, IMG_UNIFORMS, { n: true }, 'Classic striped woven school tie paired with three cushioned knee-high cotton school socks.'],
  ['Genuine Leather Lace-Up School Shoes', 'cat-uniforms', 'School Shoes', 'Toughees Class KE', '1 Pair (EU 32–44)', '890g', 1450, 2350, 2050, 44, 10, IMG_UNIFORMS, { f: true, t: true }, 'Polish-friendly full-grain black leather school shoes with sturdy slip-resistant rubber soles built to last multiple terms.'],
  ['Complete Boarding School Uniform Starter Bundle', 'cat-uniforms', 'Uniform Bundles', 'KenyaWear School', '8-Piece Full Set', '2.8kg', 3850, 5950, 5290, 24, 6, IMG_UNIFORMS, { f: true, n: true }, 'Full back-to-school kit: 2 white shirts, 1 navy sweater, 2 trousers/skirts, 1 tie, 3 sock pairs & 1 pair of black leather shoes. Eligible for Lipa Mdogo Mdogo.'],

  // Lab Test Apparatus (6) — Schools, Universities & Science Labs
  ['Borosilicate Glass Beaker Set (5-Piece)', 'cat-lab', 'Glassware', 'EduSci Lab KE', '50ml–1000ml Set', '1.1kg', 1350, 2200, 1890, 38, 8, IMG_LAB, { b: true, f: true }, 'Heat-resistant 3.3 borosilicate laboratory beakers with clear graduation marks for chemistry practicals and titration tests.'],
  ['Test Tube & Wooden Rack Kit (12 Tubes)', 'cat-lab', 'Test Kits', 'EduSci Lab KE', '12 Tubes + Rack + Brush', '780g', 790, 1350, 1150, 46, 10, IMG_LAB, { b: true }, 'Standard borosilicate glass test tubes with cork stoppers, sturdy hardwood drying rack, tube clamp, and cleaning brush.'],
  ['Erlenmeyer Flask & Measuring Cylinder Set', 'cat-lab', 'Glassware', 'EduSci Lab KE', '4-Piece Set', '1.3kg', 1550, 2490, 2150, 32, 6, IMG_LAB, { n: true }, 'Precision conical flasks (100ml, 250ml) paired with tall graduated cylinders for accurate school and college lab measurements.'],
  ['Vernier Caliper & Safety Goggles Lab Kit', 'cat-lab', 'Physics & Safety', 'EduSci Lab KE', '3-Piece Kit', '540g', 980, 1650, 1390, 42, 10, IMG_LAB, { t: true }, 'Stainless precision vernier caliper, anti-fog chemical splash safety goggles, and insulated nitrile lab gloves.'],
  ['Student Compound Optical Microscope (40x–1000x)', 'cat-lab', 'Microscopes', 'OptiLab Edu KE', '1 Microscope + Slides', '3.4kg', 8900, 13500, 11900, 14, 3, IMG_LAB, { f: true, t: true }, 'All-metal optical compound microscope with revolving objective turret, fine focus knobs, mirror & LED illuminator, plus 10 prepared slides. Eligible for Lipa Mdogo Mdogo.'],
  ['Complete KCSE Chemistry & Physics Lab Starter Kit', 'cat-lab', 'Complete Lab Kits', 'EduSci Lab KE', '28-Piece School Kit', '5.8kg', 6200, 9450, 8490, 18, 4, IMG_LAB, { f: true, n: true }, 'Classroom-ready practical test apparatus kit covering beakers, flasks, burette stand, test tubes, tripod, thermometer, caliper & goggles. Eligible for Lipa Mdogo Mdogo.'],

  // Books & Textbooks (6) — Primary, Secondary, University & Storybooks
  ['200-Page A4 Exercise Books (Pack of 12)', 'cat-books', 'Exercise Books', 'Highland Paper KE', '12 Books (Ruled/Squared)', '3.6kg', 780, 1290, 1090, 96, 20, IMG_BOOKS, { b: true, f: true }, 'Smooth bright-white A4 school exercise books with durable stitched covers—mix of single-lined, squared, and graph books.'],
  ['Mathematical Geometry Set & Scientific Calculator', 'cat-books', 'Math & Stationery', 'EduDesk KE', '2-Piece Exam Kit', '380g', 1050, 1690, 1450, 68, 15, IMG_BOOKS, { b: true }, 'Metal tin precision geometry set paired with a dual-power scientific calculator approved for Kenyan national exams.'],
  ['English & Kiswahili Dictionary Pair', 'cat-books', 'Reference Books', 'Highland Books KE', '2 Hardcover Books', '1.8kg', 1180, 1890, 1650, 44, 10, IMG_BOOKS, { n: true }, 'Essential bilingual reference set featuring an English Student Dictionary and Kamusi ya Kiswahili Sanifu for homes and schools.'],
  ['Secondary Science & Maths Revision Bundle', 'cat-books', 'Revision Guides', 'Kenya Scholars Press', '4-Book Set', '2.4kg', 1850, 2950, 2590, 36, 8, IMG_BOOKS, { f: true, t: true }, 'Up-to-date revision workbooks covering Mathematics, Physics, Chemistry, and Biology with worked past-paper answers.'],
  ['Illustrated Children’s Storybooks Set (6 Books)', 'cat-books', 'Storybooks', 'Savanna Readers', '6-Book Gift Set', '1.4kg', 1120, 1790, 1490, 52, 10, IMG_BOOKS, { n: true, t: true }, 'Colourful reading collection of East African fables, adventures, and early-reader tales ideal for gifts and school libraries.'],
  ['Full Term 1 Textbook & Encyclopedia Study Pack', 'cat-books', 'Textbook Bundles', 'Kenya Scholars Press', '10-Book Hardcover Pack', '6.5kg', 4400, 6850, 5990, 20, 5, IMG_BOOKS, { f: true, b: true }, 'Comprehensive study bundle combining core curriculum textbooks, world atlas, encyclopedia, dictionary, and spiral notebooks. Eligible for Lipa Mdogo Mdogo.'],

  // Smart Televisions (6) — 32" to 65" + Mounting Accessories
  ['32" Frameless HD Android Smart TV', 'cat-smart-tvs', '32-Inch TVs', 'Vitron / VisionPlus Class', '1 Smart TV', '4.6kg', 10200, 14900, 12990, 34, 6, IMG_SMART_TVS, { b: true, f: true }, 'Crisp 32-inch frameless HD Smart TV with built-in YouTube, Netflix, Wi-Fi, 2x HDMI, USB & digital decoder. Eligible for Lipa Mdogo Mdogo.'],
  ['43" Full HD Frameless Google Smart TV', 'cat-smart-tvs', '43-Inch TVs', 'TCL / Hisense Class', '1 Smart TV', '7.8kg', 19500, 27900, 24500, 22, 5, IMG_SMART_TVS, { b: true, t: true }, 'Vibrant 43-inch 1080p frameless Google TV with voice remote, Chromecast built-in, Dolby Audio & 2-year warranty. Eligible for Lipa Mdogo Mdogo.'],
  ['50" 4K UHD HDR Smart TV', 'cat-smart-tvs', '50-Inch TVs', 'Hisense / Skyworth Class', '1 Smart TV', '11.2kg', 29800, 41500, 36900, 16, 4, IMG_SMART_TVS, { f: true, n: true }, 'Ultra-sharp 50-inch 4K UHD smart television with HDR10, low-lag game mode, Bluetooth audio & sleek bezel-less design. Eligible for Lipa Mdogo Mdogo.'],
  ['55" QLED 4K Cinema Smart TV', 'cat-smart-tvs', '55-Inch TVs', 'Samsung / TCL Class', '1 Smart TV', '14.5kg', 41500, 56900, 49900, 11, 3, IMG_SMART_TVS, { f: true, t: true }, 'Quantum Dot 55-inch 4K Smart TV delivering vivid cinema color, Dolby Atmos sound, and fast streaming apps. Eligible for Lipa Mdogo Mdogo.'],
  ['65" Flagship 4K Crystal Smart TV', 'cat-smart-tvs', '65-Inch TVs', 'Samsung / LG Class', '1 Smart TV', '21.8kg', 62500, 84500, 75900, 7, 2, IMG_SMART_TVS, { f: true }, 'Expansive 65-inch 4K living-room flagship Smart TV with AI upscaling, multi-HDMI eARC, and insured nationwide delivery. Eligible for Lipa Mdogo Mdogo.'],
  ['Heavy-Duty Full-Motion TV Wall Mount & HDMI Kit', 'cat-smart-tvs', 'Accessories', 'MountPro KE', 'Fits 32"–75" TVs', '2.8kg', 1250, 2200, 1790, 56, 12, IMG_SMART_TVS, { b: true }, 'Powder-coated steel swivel TV wall bracket rated up to 50kg paired with a braided 3m 4K HDMI 2.1 cable.'],

  // Woofers & Home Theatre / Hoofers (6) — 2.1, 3.1, 5.1, Towers & Soundbars
  ['Compact 2.1 Bluetooth Sub-Woofer (Hoofer)', 'cat-woofers', '2.1 Woofers', 'Sayona / Amtec Class', '3-Piece System', '3.8kg', 2950, 4650, 3990, 48, 10, IMG_WOOFERS, { b: true, f: true }, 'Punchy deep-bass 2.1 channel woofer/hoofer with Bluetooth, USB, SD card, FM radio, LED display & remote control.'],
  ['3.1 Channel Digital Woofer System (FM/USB/BT)', 'cat-woofers', '3.1 Woofers', 'Vitron / Sayona Class', '4-Piece System', '6.2kg', 4600, 6950, 5990, 32, 6, IMG_WOOFERS, { b: true, n: true }, 'High-clarity 3.1 subwoofer (hoofer) with three surround satellite speakers, heavy bass control & wireless Bluetooth pairing. Eligible for Lipa Mdogo Mdogo.'],
  ['5.1 Surround Home Theatre Woofer Rig', 'cat-woofers', '5.1 Home Theatre', 'Sony / LG Class', '6-Piece Surround Rig', '11.4kg', 13900, 20500, 17900, 16, 4, IMG_WOOFERS, { f: true, t: true }, 'Immersive 5.1 channel home theatre subwoofer system with front/rear tallboy speakers, center bar, HDMI ARC & remote. Eligible for Lipa Mdogo Mdogo.'],
  ['Tallboy Dual-Woofer Party Tower Speaker', 'cat-woofers', 'Tower Speakers', 'BassKing Pro KE', 'Twin Tower Set', '16.5kg', 11800, 17500, 15200, 14, 3, IMG_WOOFERS, { f: true, t: true }, 'Room-shaking dual 8" floor-standing Bluetooth woofer towers with karaoke mic inputs, RGB party accents & FM tuner. Eligible for Lipa Mdogo Mdogo.'],
  ['Dolby Soundbar + Wireless Subwoofer Bundle', 'cat-woofers', 'Soundbars', 'Samsung / JBL Class', '2-Piece Bundle', '7.6kg', 12400, 18900, 16400, 18, 4, IMG_WOOFERS, { n: true }, 'Sleek cinema TV soundbar paired with a wireless matte-black bass subwoofer (hoofer) for clutter-free living rooms. Eligible for Lipa Mdogo Mdogo.'],
  ['Portable Rechargeable Heavy-Bass Hoofer', 'cat-woofers', 'Portable Woofers', 'SoundWave Pro KE', '1 Trolley Speaker + Mic', '5.4kg', 4200, 6450, 5490, 26, 6, IMG_WOOFERS, { b: true }, 'Cordless rechargeable bass hoofer on wheels with telescopic handle, wireless microphone & 8-hour battery life. Eligible for Lipa Mdogo Mdogo.'],

  // Cyber Café Electronics (6) — Complete Bureau, Printing & Networking Gear
  ['Core i5 Cyber Workstation PC + 22" Monitor', 'cat-cyber-cafe', 'Desktop PCs', 'HP / Dell Class', 'Full Desk Set', '9.8kg', 21500, 29900, 26500, 18, 4, IMG_CYBER_CAFE, { f: true, b: true }, 'Refurbished business-grade Intel Core i5 desktop (16GB RAM, 512GB SSD), 22" FHD monitor, keyboard & mouse ready for cyber cafés & offices. Eligible for Lipa Mdogo Mdogo.'],
  ['Multifunction Laser Printer, Copier & Scanner', 'cat-cyber-cafe', 'Printers & Copiers', 'Canon / HP Class', '1 Unit (Wi-Fi/Duplex)', '11.5kg', 24500, 34900, 30900, 12, 3, IMG_CYBER_CAFE, { f: true, t: true }, 'High-speed monochrome laser multifunction printer with ADF scanner, duplex printing, network port & low cost per page. Eligible for Lipa Mdogo Mdogo.'],
  ['A3/A4 Thermal Laminator & Spiral Binding Kit', 'cat-cyber-cafe', 'Finishing Machines', 'Fellowes / CyberPro', '2-Machine Bundle', '5.2kg', 5800, 8950, 7890, 22, 5, IMG_CYBER_CAFE, { b: true, n: true }, 'Quick warm-up A3/A4 heavy-duty pouch laminator paired with a 21-hole steel spiral comb binding machine for cyber bureaux. Eligible for Lipa Mdogo Mdogo.'],
  ['High-Speed Document Scanner & Guillotine Cutter', 'cat-cyber-cafe', 'Scanners & Cutters', 'CyberTech KE', '2-Piece Bureau Kit', '4.4kg', 7900, 11800, 10200, 15, 4, IMG_CYBER_CAFE, { n: true }, 'Flatbed/ADF ID & document scanner paired with a heavy-base A4 steel paper guillotine cutter for passports, flyers & reports. Eligible for Lipa Mdogo Mdogo.'],
  ['Dual-Band Gigabit Wi-Fi Router & 8-Port Switch', 'cat-cyber-cafe', 'Networking', 'TP-Link Class KE', '2-Piece Network Kit', '1.4kg', 4100, 6450, 5650, 28, 6, IMG_CYBER_CAFE, { b: true }, 'High-throughput AC1200 dual-band Wi-Fi router plus an unmanaged 8-port Gigabit Ethernet switch for stable multi-PC cyber cafés. Eligible for Lipa Mdogo Mdogo.'],
  ['1200VA Line-Interactive UPS Power Backup', 'cat-cyber-cafe', 'UPS & Power Backup', 'APC / Eaton Class', '1 UPS Unit', '8.2kg', 6800, 9950, 8790, 24, 5, IMG_CYBER_CAFE, { f: true, b: true }, 'Automatic voltage regulation (AVR) 1200VA UPS safeguarding cyber PCs, routers, and printers against surges and outages. Eligible for Lipa Mdogo Mdogo.'],
];

const NON_PERISHABLE_CATEGORIES = new Set([
  'cat-clean',
  'cat-home',
  'cat-furniture',
  'cat-electronics',
  'cat-phones',
  'cat-laptops',
  'cat-accessories',
  'cat-sports',
  'cat-cables',
  'cat-music',
  'cat-uniforms',
  'cat-lab',
  'cat-books',
  'cat-smart-tvs',
  'cat-woofers',
  'cat-cyber-cafe',
  'cat-energy',
  'cat-fashion',
  'cat-auto-office',
  'cat-wellness',
]);
const SHORT_EXPIRY_CATEGORIES = new Set(['cat-produce', 'cat-meat-fish', 'cat-bakery', 'cat-dairy-eggs']);

export function buildSeedProducts(): AdminProduct[] {
  const categoryMap = new Map(INITIAL_CATEGORIES.map((c) => [c.id, c]));
  const seenNames = new Set(PRODUCT_SPECS.map((s) => s[0].trim().toLowerCase()));
  const baseCount = PRODUCT_SPECS.length;
  const combinedSpecs: ProductTuple[] = [
    ...PRODUCT_SPECS,
    ...CATALOGUE_2027_SPECS.filter((spec) => {
      const key = spec[0].trim().toLowerCase();
      if (seenNames.has(key)) return false;
      seenNames.add(key);
      return true;
    }),
  ];
  return combinedSpecs.map((spec, idx) => {
    const [
      name,
      catId,
      subcategory,
      brand,
      unit,
      weight,
      buyingPrice,
      sellingPrice,
      discountedPrice,
      availableQuantity,
      minStockLevel,
      imageUrl,
      flags,
      description,
    ] = spec;
    const cat = categoryMap.get(catId)!;
    const supplier = CATEGORY_SUPPLIER_MAP[catId] ?? { id: 'sup-3', name: 'Unga & Mwea Staples Distributors' };
    const sku = generateSku(cat.slug, idx + 1);
    const barcode = `6161100${String(10000 + idx * 17).slice(-5)}${(idx + 3) % 10}`;
    const nboShare = Math.round(availableQuantity * 0.55);
    const ksiShare = Math.round(availableQuantity * 0.25);
    const hmbShare = Math.max(0, availableQuantity - nboShare - ksiShare);
    const expiryDate = NON_PERISHABLE_CATEGORIES.has(catId)
      ? null
      : new Date(
          Date.now() + (SHORT_EXPIRY_CATEGORIES.has(catId) ? 0.5 : 8) * 30 * 86400_000
        )
          .toISOString()
          .slice(0, 10);

    const sellingPriceVal = spec[7];
    // Apply fair anti-overcharge discount (~8-12%) to any item without an explicit discount price, keeping healthy margin
    const safeMinFloor = Math.round(buyingPrice * 1.06);
    const fairDiscount =
      discountedPrice !== null && discountedPrice < sellingPriceVal
        ? discountedPrice
        : Math.max(safeMinFloor, Math.round((sellingPriceVal * 0.9) / 5) * 5);
    const finalDiscountedPrice = fairDiscount < sellingPriceVal ? fairDiscount : null;

    return {
      id: `prod-${String(idx + 1).padStart(3, '0')}`,
      sku,
      barcode,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      description,
      imageUrl: resolveGroceryImage({ categoryId: cat.id, subcategory, name }) ?? imageUrl,
      categoryId: cat.id,
      categoryName: cat.name,
      categorySlug: cat.slug,
      subcategory,
      brand,
      buyingPrice,
      sellingPrice,
      discountedPrice: finalDiscountedPrice,
      availableQuantity,
      minStockLevel,
      unit,
      weight,
      expiryDate,
      status: availableQuantity === 0 ? 'out_of_stock' : 'active',
      featured: Boolean(flags.f),
      bestSeller: Boolean(flags.b),
      newArrival: Boolean(flags.n),
      trending: Boolean(flags.t),
      supplierId: supplier.id,
      supplierName: supplier.name,
      branchId: BRANCH_IDS[0],
      variations: [
        { id: `v-${idx}-std`, label: unit, priceDelta: 0, stock: availableQuantity, skuSuffix: 'STD' },
        { id: `v-${idx}-fam`, label: `Family Pack (2× ${unit})`, priceDelta: Math.round(sellingPrice * 0.9), stock: Math.max(0, Math.floor(availableQuantity / 2)), skuSuffix: 'FAM' },
      ],
      branchStock: {
        [BRANCH_IDS[0]]: nboShare,
        [BRANCH_IDS[1]]: ksiShare,
        [BRANCH_IDS[2]]: hmbShare,
      },
      rating: Number((4.3 + ((idx * 7) % 7) * 0.1).toFixed(1)),
      reviewCount: 4 + ((idx * 11) % 32),
      audienceTags: getProductAudienceTags({ categoryId: cat.id }),
      platformSource: idx >= baseCount ? 'Indicative 2027 Market Estimate' : 'Kenya Verified Market Rate',
      marketTier: classifyMarketTier({ categoryId: cat.id, sellingPrice, discountedPrice: finalDiscountedPrice, name }),
      isDemoData: true,
    };
  });
}

export function buildSeedState(hashFn: (pw: string) => string): DatabaseState {
  const products = buildSeedProducts();
  const now = Date.now();
  const isoAgo = (days: number, hours = 0) =>
    new Date(now - (days * 86400_000 + hours * 3600_000)).toISOString();

  const branches: Branch[] = [
    { id: 'br-nbo-kil', name: 'Nairobi Kilimani Flagship', code: 'NBO-KIL', county: 'Nairobi', town: 'Nairobi', address: 'Argwings Kodhek Rd, Kilimani', phone: '+254701313210', hours: '7:00 AM – 9:30 PM', active: true },
    { id: 'br-nbo-wst', name: 'Nairobi Westlands Hub', code: 'NBO-WST', county: 'Nairobi', town: 'Nairobi', address: 'Woodvale Grove, Westlands', phone: '+254701313210', hours: '7:00 AM – 9:30 PM', active: true },
    { id: 'br-nbo-krn', name: 'Nairobi Karen & Lang’ata Hub', code: 'NBO-KRN', county: 'Nairobi', town: 'Nairobi', address: 'Karen Shopping Centre, Lang’ata Rd', phone: '+254701313210', hours: '7:30 AM – 9:00 PM', active: true },
  ];

  const zones: DeliveryZone[] = [...NAIROBI_15_ZONES, ...KENYA_EXTENDED_ZONES].map((z) => ({
    ...z,
    neighbourhoods: z.neighbourhoods ? [...z.neighbourhoods] : undefined,
  }));
  const locations: DeliveryLocation[] = buildSeedLocations();

  const suppliers: Supplier[] = [
    { id: 'sup-1', name: 'Limuru & Kiambu Growers Co-op', contactName: 'Mary Njeri', phone: '+254722101010', email: 'orders@limurugrowers.co.ke', category: 'Fresh Fruits & Vegetables', leadTimeDays: 1, balanceKES: 48500 },
    { id: 'sup-2', name: 'Rift Valley Dairy Direct', contactName: 'Peter Kiprop', phone: '+254722202020', email: 'supply@riftdairy.co.ke', category: 'Dairy Products', leadTimeDays: 1, balanceKES: 92000 },
    { id: 'sup-3', name: 'Unga & Mwea Staples Distributors', contactName: 'Grace Wambui', phone: '+254722303030', email: 'dispatch@mweastaples.co.ke', category: 'Rice, Cereals & Oils', leadTimeDays: 2, balanceKES: 135000 },
    { id: 'sup-4', name: 'GreenHome Botanical Supplies Ltd', contactName: 'David Omondi', phone: '+254722404040', email: 'trade@greenhome.co.ke', category: 'Household & Personal Care', leadTimeDays: 3, balanceKES: 34200 },
    ...EXTENDED_SUPPLIERS.map((s) => ({ ...s })),
  ];

  const riders: Rider[] = [
    { id: 'rid-1', name: 'Samuel Otieno', phone: '+254712301001', vehicle: 'Honda Boxer 150', plateNumber: 'KMFG 214A', branchId: 'br-nbo-kil', status: 'On Delivery', activeDeliveries: 1, completedDeliveries: 142 },
    { id: 'rid-2', name: 'Brian Mwangi', phone: '+254712301002', vehicle: 'Electric Cargo Bike', plateNumber: 'KMGN 882B', branchId: 'br-nbo-wst', status: 'Available', activeDeliveries: 0, completedDeliveries: 98 },
    { id: 'rid-3', name: 'Kevin Onyango', phone: '+254712301003', vehicle: 'TVS HLX 150', plateNumber: 'KMEE 405C', branchId: 'br-nbo-krn', status: 'Available', activeDeliveries: 0, completedDeliveries: 76 },
    { id: 'rid-4', name: 'John Ochieng', phone: '+254712301004', vehicle: 'Honda Boxer 125', plateNumber: 'KMFF 119D', branchId: 'br-nbo-kil', status: 'Available', activeDeliveries: 0, completedDeliveries: 64 },
  ];

  const promotions: Promotion[] = [
    { id: 'promo-1', code: 'KARIBU10', title: 'Karibu 10% Off', description: '10% off any grocery order of KSh 1,000 or more.', type: 'percentage', value: 10, minSpend: 1000, maxUses: 500, usedCount: 18, startsAt: '2026-01-01T00:00:00Z', expiresAt: '2027-12-31T23:59:59Z', active: true },
    { id: 'promo-2', code: 'FRESH200', title: 'KSh 200 Fresh Basket Bonus', description: 'Save KSh 200 when spending KSh 1,800 or more.', type: 'fixed', value: 200, minSpend: 1800, maxUses: 250, usedCount: 11, startsAt: '2026-01-01T00:00:00Z', expiresAt: '2027-12-31T23:59:59Z', active: true },
    { id: 'promo-3', code: 'FREEDEL', title: 'Free Doorstep Delivery', description: 'Zero delivery fee on orders above KSh 1,200.', type: 'free_delivery', value: 0, minSpend: 1200, maxUses: 300, usedCount: 7, startsAt: '2026-01-01T00:00:00Z', expiresAt: '2027-12-31T23:59:59Z', active: true },
    { id: 'promo-4', code: 'WEEKEND15', title: 'Weekend Stock-Up 15%', description: '15% off pantry stock-ups above KSh 3,500.', type: 'percentage', value: 15, minSpend: 3500, maxUses: 150, usedCount: 4, startsAt: '2026-01-01T00:00:00Z', expiresAt: '2027-12-31T23:59:59Z', active: true },
  ];

  const customers: StoredCustomer[] = [
    {
      id: 'cust-1',
      fullName: 'Amina Hassan',
      email: 'amina.demo@doorstep.co.ke',
      phone: '+254722555111',
      role: 'customer',
      passwordHash: hashFn('Customer123!'),
      addresses: [
        { id: 'addr-1', label: 'Home — Kilimani', zoneId: 'z-nbo-kil', county: 'Nairobi', town: 'Nairobi', estate: 'Kilimani', streetAddress: 'Ole Dume Rd, Apt 4B', landmark: 'Near Quickmart junction', phone: '+254722555111', isDefault: true },
      ],
      wishlistIds: ['prod-001', 'prod-020', 'prod-028'],
      marketingOptIn: true,
      smsOptIn: true,
      loyaltyPoints: 420,
      verified: true,
      createdAt: isoAgo(42),
    },
    {
      id: 'cust-2',
      fullName: 'Daniel Njoroge',
      email: 'daniel.demo@doorstep.co.ke',
      phone: '+254711222333',
      role: 'customer',
      passwordHash: hashFn('Customer123!'),
      addresses: [
        { id: 'addr-2', label: 'Office — Westlands', zoneId: 'z-nbo-wst', county: 'Nairobi', town: 'Nairobi', estate: 'Westlands', streetAddress: 'Waiyaki Way, Suite 6', landmark: 'Opposite Delta Corner', phone: '+254711222333', isDefault: true },
      ],
      wishlistIds: ['prod-034'],
      marketingOptIn: false,
      smsOptIn: true,
      loyaltyPoints: 280,
      verified: true,
      createdAt: isoAgo(28),
    },
  ];

  // Seed staff accounts start with login locked (empty passwordHash) until an administrator sets a strong password
  const staff: StoredStaff[] = [
    { id: 'stf-1', fullName: 'Esther Kamau', email: 'admin@doorstep.co.ke', phone: '+254700900101', role: 'Super Administrator', branchId: 'br-nbo-kil', active: true, lastActiveAt: isoAgo(0, 1), passwordHash: '' },
    { id: 'stf-2', fullName: 'Joseph Momanyi', email: 'manager.westlands@doorstep.co.ke', phone: '+254700900102', role: 'General Manager', branchId: 'br-nbo-wst', active: true, lastActiveAt: isoAgo(0, 3), passwordHash: '' },
    { id: 'stf-3', fullName: 'Faith Akinyi', email: 'inventory@doorstep.co.ke', phone: '+254700900103', role: 'Inventory Manager', branchId: 'br-nbo-kil', active: true, lastActiveAt: isoAgo(0, 4), passwordHash: '' },
    { id: 'stf-4', fullName: 'Mark Kibet', email: 'cashier@doorstep.co.ke', phone: '+254700900104', role: 'Cashier', branchId: 'br-nbo-kil', active: true, lastActiveAt: isoAgo(0, 2), passwordHash: '' },
    { id: 'stf-5', fullName: 'Beatrice Muthoni', email: 'finance@doorstep.co.ke', phone: '+254700900105', role: 'Accountant', branchId: 'br-nbo-kil', active: true, lastActiveAt: isoAgo(1), passwordHash: '' },
    { id: 'stf-6', fullName: 'Samuel Otieno', email: 'rider1@doorstep.co.ke', phone: '+254712301001', role: 'Delivery Rider', branchId: 'br-nbo-kil', active: true, lastActiveAt: isoAgo(0, 1), passwordHash: '' },
  ];

  const makeOrderItem = (p: AdminProduct, qty: number) => {
    const unitPrice = p.discountedPrice ?? p.sellingPrice;
    return {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      variationLabel: p.unit,
      unit: p.unit,
      quantity: qty,
      unitPrice,
      buyingPrice: p.buyingPrice,
      lineTotal: unitPrice * qty,
      imageUrl: p.imageUrl,
    };
  };

  const o1Items = [makeOrderItem(products[0], 2), makeOrderItem(products[19], 1), makeOrderItem(products[33], 2), makeOrderItem(products[38], 1)];
  const o2Items = [makeOrderItem(products[10], 2), makeOrderItem(products[17], 4), makeOrderItem(products[24], 1), makeOrderItem(products[27], 1)];
  const o3Items = [makeOrderItem(products[6], 3), makeOrderItem(products[14], 2), makeOrderItem(products[34], 2)];
  const o4Items = [makeOrderItem(products[40], 2), makeOrderItem(products[41], 1), makeOrderItem(products[44], 1), makeOrderItem(products[18], 3)];
  const o5Items = [makeOrderItem(products[2], 3), makeOrderItem(products[22], 2), makeOrderItem(products[26], 1), makeOrderItem(products[30], 1)];
  const o6Items = [makeOrderItem(products[1], 4), makeOrderItem(products[12], 1), makeOrderItem(products[35], 2)];

  const sumItems = (arr: ReturnType<typeof makeOrderItem>[]) => arr.reduce((s, i) => s + i.lineTotal, 0);
  const sumCost = (arr: ReturnType<typeof makeOrderItem>[]) => arr.reduce((s, i) => s + i.buyingPrice * i.quantity, 0);

  const orders: Order[] = [
    {
      id: 'ord-1001', orderNumber: 'ODS-2026-1001', source: 'online', branchId: 'br-nbo-kil', customerId: 'cust-1',
      customerName: 'Amina Hassan', customerEmail: 'amina.demo@doorstep.co.ke', customerPhone: '+254722555111',
      zoneId: 'z-nbo-kil', zoneName: 'Kilimani, Kileleshwa & Lavington', deliveryAddress: 'Ole Dume Rd, Apt 4B',
      landmark: 'Near Quickmart junction', deliveryDate: isoAgo(0).slice(0, 10), timeSlot: '2:00 PM – 4:00 PM',
      deliveryInstructions: 'Call at the gate.', contactBeforeArrival: true,
      items: o1Items, subtotal: sumItems(o1Items), discountAmount: 234, promoCode: 'KARIBU10',
      deliveryFee: 200, taxAmount: Math.round(((sumItems(o1Items) - 234) * 0.16) / 1.16),
      totalAmount: sumItems(o1Items) - 234 + 200, costOfGoodsSold: sumCost(o1Items),
      paymentMethod: 'mpesa', paymentStatus: 'Successful', paymentReference: 'SIM-MPESA-SJB7X2K',
      orderStatus: 'Out for delivery', riderId: 'rid-1', riderName: 'Samuel Otieno',
      deliveryConfirmationCode: '4821', deliveryProofNote: null,
      activity: [
        { at: isoAgo(0, 4), status: 'Pending', note: 'Demo order placed online', actor: 'Amina Hassan' },
        { at: isoAgo(0, 3), status: 'Paid', note: 'M-Pesa sandbox reference confirmed', actor: 'Payment Gateway (Sandbox)' },
        { at: isoAgo(0, 2), status: 'Packed', note: 'Packed at Nairobi Kilimani Flagship', actor: 'Faith Akinyi' },
        { at: isoAgo(0, 1), status: 'Out for delivery', note: 'Dispatched with rider Samuel Otieno', actor: 'Esther Kamau' },
      ],
      createdAt: isoAgo(0, 4), isDemoData: true,
    },
    {
      id: 'ord-1002', orderNumber: 'ODS-2026-1002', source: 'online', branchId: 'br-nbo-wst', customerId: 'cust-2',
      customerName: 'Daniel Njoroge', customerEmail: 'daniel.demo@doorstep.co.ke', customerPhone: '+254711222333',
      zoneId: 'z-nbo-wst', zoneName: 'Westlands, Parklands & Spring Valley', deliveryAddress: 'Waiyaki Way, Suite 6',
      landmark: 'Opposite Delta Corner', deliveryDate: isoAgo(1).slice(0, 10), timeSlot: '10:00 AM – 12:00 PM',
      deliveryInstructions: 'Leave with reception desk.', contactBeforeArrival: true,
      items: o2Items, subtotal: sumItems(o2Items), discountAmount: 0, promoCode: null,
      deliveryFee: 220, taxAmount: Math.round((sumItems(o2Items) * 0.16) / 1.16),
      totalAmount: sumItems(o2Items) + 220, costOfGoodsSold: sumCost(o2Items),
      paymentMethod: 'mpesa', paymentStatus: 'Successful', paymentReference: 'SIM-MPESA-KLA9M1Q',
      orderStatus: 'Delivered', riderId: 'rid-2', riderName: 'Brian Mwangi',
      deliveryConfirmationCode: '7194', deliveryProofNote: 'Code verified by recipient.',
      activity: [
        { at: isoAgo(1, 5), status: 'Confirmed', note: 'Demo order confirmed', actor: 'Daniel Njoroge' },
        { at: isoAgo(1, 2), status: 'Delivered', note: 'Delivered & confirmed with PIN', actor: 'Brian Mwangi' },
      ],
      createdAt: isoAgo(1, 5), isDemoData: true,
    },
    {
      id: 'ord-1003', orderNumber: 'ODS-2026-1003', source: 'online', branchId: 'br-nbo-krn', customerId: null,
      customerName: 'Mercy Awuor', customerEmail: 'mercy.demo@doorstep.co.ke', customerPhone: '+254728445566',
      zoneId: 'z-nbo-karen', zoneName: 'Karen, Lang’ata & Hardy', deliveryAddress: 'Karen Plains Rd, House 14',
      landmark: 'Near Karen Shopping Centre', deliveryDate: isoAgo(2).slice(0, 10), timeSlot: '4:00 PM – 6:00 PM',
      deliveryInstructions: 'Cash ready at doorstep.', contactBeforeArrival: true,
      items: o3Items, subtotal: sumItems(o3Items), discountAmount: 0, promoCode: null,
      deliveryFee: 260, taxAmount: Math.round((sumItems(o3Items) * 0.16) / 1.16),
      totalAmount: sumItems(o3Items) + 260, costOfGoodsSold: sumCost(o3Items),
      paymentMethod: 'cod', paymentStatus: 'Successful', paymentReference: 'COD-COL-1003',
      orderStatus: 'Delivered', riderId: 'rid-3', riderName: 'Kevin Onyango',
      deliveryConfirmationCode: '3308', deliveryProofNote: 'Cash collected by rider.',
      activity: [
        { at: isoAgo(2, 6), status: 'Confirmed', note: 'Cash on delivery order placed', actor: 'Mercy Awuor' },
        { at: isoAgo(2, 2), status: 'Delivered', note: 'Cash collected & receipt issued', actor: 'Kevin Onyango' },
      ],
      createdAt: isoAgo(2, 6), isDemoData: true,
    },
    {
      id: 'ord-1004', orderNumber: 'ODS-2026-1004', source: 'online', branchId: 'br-nbo-wst', customerId: null,
      customerName: 'Dennis Nyabuti', customerEmail: 'dennis.demo@doorstep.co.ke', customerPhone: '+254720998877',
      zoneId: 'z-nbo-run', zoneName: 'Runda, Gigiri & Muthaiga', deliveryAddress: 'Runda Grove, House 9',
      landmark: 'Blue gate after junction', deliveryDate: isoAgo(3).slice(0, 10), timeSlot: '12:00 PM – 2:00 PM',
      deliveryInstructions: 'Ring bell twice.', contactBeforeArrival: false,
      items: o4Items, subtotal: sumItems(o4Items), discountAmount: 0, promoCode: null,
      deliveryFee: 240, taxAmount: Math.round((sumItems(o4Items) * 0.16) / 1.16),
      totalAmount: sumItems(o4Items) + 240, costOfGoodsSold: sumCost(o4Items),
      paymentMethod: 'bank_transfer', paymentStatus: 'Pending', paymentReference: 'KCB-DEMO-88421',
      orderStatus: 'Preparing', riderId: null, riderName: null,
      deliveryConfirmationCode: '9542', deliveryProofNote: null,
      activity: [
        { at: isoAgo(3, 4), status: 'Pending', note: 'Bank transfer reference submitted for verification', actor: 'Dennis Nyabuti' },
        { at: isoAgo(3, 2), status: 'Preparing', note: 'Stock reserved while awaiting accountant verification', actor: 'Joseph Momanyi' },
      ],
      createdAt: isoAgo(3, 4), isDemoData: true,
    },
    {
      id: 'ord-1005', orderNumber: 'ODS-2026-1005', source: 'pos', branchId: 'br-nbo-kil', customerId: null,
      customerName: 'Walk-in POS Customer', customerEmail: 'pos@doorstep.co.ke', customerPhone: '+254700000000',
      zoneId: 'z-nbo-kil', zoneName: 'In-Store Pickup', deliveryAddress: 'Nairobi Kilimani Flagship Counter 1',
      landmark: 'POS Register', deliveryDate: isoAgo(4).slice(0, 10), timeSlot: 'Immediate',
      deliveryInstructions: '', contactBeforeArrival: false,
      items: o5Items, subtotal: sumItems(o5Items), discountAmount: 0, promoCode: null,
      deliveryFee: 0, taxAmount: Math.round((sumItems(o5Items) * 0.16) / 1.16),
      totalAmount: sumItems(o5Items), costOfGoodsSold: sumCost(o5Items),
      paymentMethod: 'mpesa', paymentStatus: 'Successful', paymentReference: 'SIM-POS-77211',
      orderStatus: 'Delivered', riderId: null, riderName: null,
      deliveryConfirmationCode: '0000', deliveryProofNote: 'Completed at Counter 1',
      activity: [
        { at: isoAgo(4, 2), status: 'Delivered', note: 'Walk-in POS sale completed', actor: 'Mark Kibet' },
      ],
      createdAt: isoAgo(4, 2), isDemoData: true,
    },
    {
      id: 'ord-1006', orderNumber: 'ODS-2026-1006', source: 'online', branchId: 'br-nbo-kil', customerId: 'cust-1',
      customerName: 'Amina Hassan', customerEmail: 'amina.demo@doorstep.co.ke', customerPhone: '+254722555111',
      zoneId: 'z-nbo-kil', zoneName: 'Kilimani, Kileleshwa & Lavington', deliveryAddress: 'Ole Dume Rd, Apt 4B',
      landmark: 'Near Quickmart junction', deliveryDate: isoAgo(6).slice(0, 10), timeSlot: '10:00 AM – 12:00 PM',
      deliveryInstructions: '', contactBeforeArrival: true,
      items: o6Items, subtotal: sumItems(o6Items), discountAmount: 0, promoCode: null,
      deliveryFee: 200, taxAmount: Math.round((sumItems(o6Items) * 0.16) / 1.16),
      totalAmount: sumItems(o6Items) + 200, costOfGoodsSold: sumCost(o6Items),
      paymentMethod: 'mpesa', paymentStatus: 'Successful', paymentReference: 'SIM-MPESA-PLK490A',
      orderStatus: 'Delivered', riderId: 'rid-1', riderName: 'Samuel Otieno',
      deliveryConfirmationCode: '6102', deliveryProofNote: 'Signed at apartment gate.',
      activity: [
        { at: isoAgo(6, 5), status: 'Confirmed', note: 'Demo order placed online', actor: 'Amina Hassan' },
        { at: isoAgo(6, 2), status: 'Delivered', note: 'Delivered successfully', actor: 'Samuel Otieno' },
      ],
      createdAt: isoAgo(6, 5), isDemoData: true,
    },
    ...buildNationwideSampleOrders(products),
  ];

  const payments: PaymentRecord[] = orders.map((o, i) => ({
    id: `pay-${1001 + i}`,
    orderId: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    method: o.paymentMethod,
    amount: o.totalAmount,
    status: o.paymentStatus,
    reference: o.paymentReference ?? `REF-${1001 + i}`,
    phoneNumber: o.customerPhone,
    channelNote: o.paymentMethod === 'mpesa' ? 'Daraja Sandbox Simulation (Demo)' : o.paymentMethod === 'bank_transfer' ? 'Manual Bank Reference Verification' : 'Cash Collected on Delivery',
    verifiedBy: o.paymentStatus === 'Successful' ? 'System (Demo)' : undefined,
    createdAt: o.createdAt,
    isDemoData: true,
  }));

  const stockMovements: StockMovement[] = [
    { id: 'mv-1', productId: products[0].id, productName: products[0].name, sku: products[0].sku, branchId: 'br-nbo-kil', type: 'receive', quantityDelta: 40, note: 'Morning delivery from Limuru Growers', actor: 'Faith Akinyi', createdAt: isoAgo(1, 6) },
    { id: 'mv-2', productId: products[16].id, productName: products[16].name, sku: products[16].sku, branchId: 'br-nbo-wst', type: 'damage', quantityDelta: -2, note: 'Cold-chain packaging tear reported', actor: 'Faith Akinyi', createdAt: isoAgo(2, 2) },
    { id: 'mv-3', productId: products[33].id, productName: products[33].name, sku: products[33].sku, branchId: 'br-nbo-kil', type: 'sale', quantityDelta: -2, note: 'Order ODS-2026-1001', actor: 'Order Engine', createdAt: isoAgo(0, 4) },
    { id: 'mv-4', productId: products[19].id, productName: products[19].name, sku: products[19].sku, branchId: 'br-nbo-krn', type: 'receive', quantityDelta: 24, note: 'Restock from Kiambu Poultry', actor: 'Faith Akinyi', createdAt: isoAgo(3, 1) },
  ];

  const supportTickets: SupportTicket[] = [
    {
      id: 'tkt-1',
      ticketNumber: 'SUP-2026-101',
      customerName: 'Amina Hassan',
      customerEmail: 'amina.demo@doorstep.co.ke',
      customerPhone: '+254722555111',
      orderNumber: 'ODS-2026-1001',
      category: 'Delivery',
      subject: 'Update drop-off instruction',
      message: 'Please ask the rider to call 5 minutes before reaching Ole Dume Rd gate.',
      status: 'Resolved',
      adminReply: 'Noted! Samuel Otieno has been updated and will call ahead.',
      createdAt: isoAgo(0, 2),
    },
    {
      id: 'tkt-2',
      ticketNumber: 'SUP-2026-102',
      customerName: 'Dennis Nyabuti',
      customerEmail: 'dennis.demo@doorstep.co.ke',
      customerPhone: '+254720998877',
      orderNumber: 'ODS-2026-1004',
      category: 'Order Issue',
      subject: 'Confirm bank transfer reference',
      message: 'I submitted KCB-DEMO-88421 for my Runda delivery. Kindly confirm receipt.',
      status: 'Open',
      createdAt: isoAgo(2, 5),
    },
  ];

  const expenses: OperatingExpense[] = [
    { id: 'exp-1', category: 'Delivery & Fuel', description: 'Rider fuel & e-bike charging (sample batch)', amount: 750, date: isoAgo(3).slice(0, 10), recordedBy: 'Beatrice Muthoni' },
    { id: 'exp-2', category: 'Packaging', description: 'Kraft paper delivery bags & produce punnets', amount: 420, date: isoAgo(2).slice(0, 10), recordedBy: 'Faith Akinyi' },
    { id: 'exp-3', category: 'Utilities & Rent', description: 'Daily cold-room power allocation', amount: 380, date: isoAgo(1).slice(0, 10), recordedBy: 'Beatrice Muthoni' },
  ];

  const reviews: ProductReview[] = [
    { id: 'rev-1', productId: products[0].id, customerName: 'Amina Hassan', rating: 5, comment: 'Ripe just right and zero bruising inside the box.', verifiedPurchase: true, createdAt: isoAgo(5), moderated: true },
    { id: 'rev-2', productId: products[33].id, customerName: 'Daniel Njoroge', rating: 5, comment: 'Genuine aromatic Pishori rice, cooks fluffy every time.', verifiedPurchase: true, createdAt: isoAgo(8), moderated: true },
    { id: 'rev-3', productId: products[19].id, customerName: 'Mercy Awuor', rating: 4, comment: 'Fresh farm eggs with sturdy packaging.', verifiedPurchase: true, createdAt: isoAgo(4), moderated: true },
  ];

  const auditLogs: AuditLog[] = [
    { id: 'aud-1', actor: 'Esther Kamau', role: 'Super Administrator', action: 'SYSTEM_SEED', entity: 'Database', details: 'Loaded Kenyan demonstration catalogue (52 products, 16 categories, 3 branches).', createdAt: isoAgo(7) },
    { id: 'aud-2', actor: 'Faith Akinyi', role: 'Inventory Manager', action: 'STOCK_RECEIVE', entity: products[0].sku, details: 'Received 40 units of Muranga Hass Avocados at Kilimani.', createdAt: isoAgo(1, 6) },
    { id: 'aud-3', actor: 'Esther Kamau', role: 'Super Administrator', action: 'RIDER_ASSIGN', entity: 'ODS-2026-1001', details: 'Assigned delivery to Samuel Otieno.', createdAt: isoAgo(0, 1) },
  ];

  return {
    version: 1,
    categories: INITIAL_CATEGORIES,
    products,
    reviews,
    branches,
    zones,
    locations,
    suppliers,
    riders,
    promotions,
    customers,
    staff,
    orders,
    payments,
    stockMovements,
    supportTickets,
    expenses,
    bankAccounts: DEFAULT_BANK_ACCOUNTS.map((b) => ({ ...b })),
    auditLogs,
    hirePurchasePlans: buildDemoHirePurchasePlans(products, branches, zones),
    idempotencyMap: {},
    demoCleared: false,
    security: defaultSecurityState(),
  };
}

export function buildNationwideSampleOrders(products: AdminProduct[]): Order[] {
  const now = Date.now();
  const isoAgo = (days: number, hours = 0) =>
    new Date(now - (days * 86400_000 + hours * 3600_000)).toISOString();

  const findByName = (part: string) =>
    products.find((p) => p.name.toLowerCase().includes(part.toLowerCase()));

  const mkItem = (p: AdminProduct | undefined, qty: number) => {
    if (!p) return null;
    const unitPrice = p.discountedPrice ?? p.sellingPrice;
    return {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      variationLabel: p.unit,
      unit: p.unit,
      quantity: qty,
      unitPrice,
      buyingPrice: p.buyingPrice,
      lineTotal: unitPrice * qty,
      imageUrl: p.imageUrl,
    };
  };

  const sumItems = (arr: NonNullable<ReturnType<typeof mkItem>>[]) => arr.reduce((s, i) => s + i.lineTotal, 0);
  const sumCost = (arr: NonNullable<ReturnType<typeof mkItem>>[]) => arr.reduce((s, i) => s + i.buyingPrice * i.quantity, 0);

  const specs: Array<{
    id: string;
    orderNumber: string;
    branchId: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    county: string;
    zoneId: string;
    zoneName: string;
    neighbourhood: string;
    deliveryAddress: string;
    landmark: string;
    daysAgo: number;
    timeSlot: string;
    deliveryFee: number;
    paymentMethod: 'mpesa' | 'bank_transfer' | 'cod';
    paymentStatus: 'Successful' | 'Pending';
    paymentReference: string;
    orderStatus: Order['orderStatus'];
    pin: string;
    note: string;
    items: Array<ReturnType<typeof mkItem>>;
  }> = [
    {
      id: 'ord-1007', orderNumber: 'ODS-2026-1007', branchId: 'br-nbo-kil',
      customerName: 'Hassan Salim', customerEmail: 'hassan.mba@doorstep.co.ke', customerPhone: '+254722881100',
      county: 'Mombasa', zoneId: 'z-mba-nyali', zoneName: 'Mombasa CBD, Nyali and Bamburi',
      neighbourhood: 'Nyali', deliveryAddress: 'Links Road, Villa 12', landmark: 'Nyali Centre',
      daysAgo: 1, timeSlot: '24 – 48 hrs (insured freight)', deliveryFee: 0,
      paymentMethod: 'bank_transfer', paymentStatus: 'Successful', paymentReference: 'KCB-RTGS-MBA904',
      orderStatus: 'Out for delivery', pin: '2841', note: 'Dispatched via insured coastal freight carrier.',
      items: [mkItem(findByName('3-Seater Sofa'), 1), mkItem(findByName('Coffee Table'), 1)],
    },
    {
      id: 'ord-1008', orderNumber: 'ODS-2026-1008', branchId: 'br-nbo-wst',
      customerName: 'Lilian Achieng', customerEmail: 'lilian.ksm@doorstep.co.ke', customerPhone: '+254714223344',
      county: 'Kisumu', zoneId: 'z-ksm-milimani', zoneName: 'Kisumu CBD, Milimani and Mamboleo',
      neighbourhood: 'Milimani', deliveryAddress: 'Tom Mboya Estate, House 7', landmark: 'Mega City Mall Kisumu',
      daysAgo: 2, timeSlot: '24 – 48 hrs (insured freight)', deliveryFee: 0,
      paymentMethod: 'mpesa', paymentStatus: 'Successful', paymentReference: 'SIM-MPESA-KSM552',
      orderStatus: 'Delivered', pin: '5190', note: 'Delivered & signed in Milimani, Kisumu.',
      items: [mkItem(findByName('55" 4K UHD Smart'), 1), mkItem(findByName('TV Console'), 1)],
    },
    {
      id: 'ord-1009', orderNumber: 'ODS-2026-1009', branchId: 'br-nbo-wst',
      customerName: 'Peter Kariuki', customerEmail: 'peter.nkr@doorstep.co.ke', customerPhone: '+254725667788',
      county: 'Nakuru', zoneId: 'z-nkr-milimani', zoneName: 'Nakuru CBD, Milimani and Naivasha',
      neighbourhood: 'Milimani', deliveryAddress: 'State House Road, Plot 19', landmark: 'Westside Mall Nakuru',
      daysAgo: 3, timeSlot: 'Next day (courier / freight)', deliveryFee: 0,
      paymentMethod: 'bank_transfer', paymentStatus: 'Successful', paymentReference: 'KCB-PESA-NKR318',
      orderStatus: 'Delivered', pin: '7412', note: 'Bank transfer verified and delivered to Nakuru.',
      items: [mkItem(findByName('Double-Door Inverter Fridge'), 1)],
    },
    {
      id: 'ord-1010', orderNumber: 'ODS-2026-1010', branchId: 'br-nbo-wst',
      customerName: 'Sharon Cherotich', customerEmail: 'sharon.eld@doorstep.co.ke', customerPhone: '+254721990011',
      county: 'Uasin Gishu', zoneId: 'z-ug-eldoret', zoneName: 'Eldoret CBD and Elgon View',
      neighbourhood: 'Elgon View', deliveryAddress: 'Kipkaren Close, Gate 3', landmark: 'Rupa’s Mall Eldoret',
      daysAgo: 4, timeSlot: '24 – 48 hrs (insured freight)', deliveryFee: 0,
      paymentMethod: 'mpesa', paymentStatus: 'Successful', paymentReference: 'SIM-MPESA-ELD701',
      orderStatus: 'Delivered', pin: '8834', note: 'Express air/road courier delivered to Eldoret.',
      items: [mkItem(findByName('Core i5 Business Laptop'), 1), mkItem(findByName('Noise-Cancelling Headphones'), 1)],
    },
    {
      id: 'ord-1011', orderNumber: 'ODS-2026-1011', branchId: 'br-nbo-wst',
      customerName: 'George Kamande', customerEmail: 'george.kbu@doorstep.co.ke', customerPhone: '+254720334455',
      county: 'Kiambu', zoneId: 'z-kbu-thika', zoneName: 'Thika, Juja and Ruiru',
      neighbourhood: 'Ruiru', deliveryAddress: 'Eastern Bypass, Mugutha Court 5', landmark: 'Ruiru Town Commercial Hub',
      daysAgo: 5, timeSlot: 'Same day / Next day (courier)', deliveryFee: 0,
      paymentMethod: 'mpesa', paymentStatus: 'Successful', paymentReference: 'SIM-MPESA-KBU412',
      orderStatus: 'Delivered', pin: '6209', note: 'Delivered & assembled by regional van crew.',
      items: [mkItem(findByName('Ergonomic Mesh Office Chair'), 2), mkItem(findByName('Digital Microwave Oven'), 1)],
    },
    {
      id: 'ord-1012', orderNumber: 'ODS-2026-1012', branchId: 'br-nbo-kil',
      customerName: 'Ruth Mwendwa', customerEmail: 'ruth.mck@doorstep.co.ke', customerPhone: '+254729556677',
      county: 'Machakos', zoneId: 'z-mck-syokimau', zoneName: 'Syokimau, Athi River and Machakos',
      neighbourhood: 'Syokimau', deliveryAddress: 'Katani Road, Maisonette 22', landmark: 'Gateway Mall Syokimau',
      daysAgo: 1, timeSlot: 'Same day / Next day (courier)', deliveryFee: 0,
      paymentMethod: 'bank_transfer', paymentStatus: 'Pending', paymentReference: 'KCB-EFT-MCK619',
      orderStatus: 'Preparing', pin: '3905', note: 'Dining set reserved awaiting Finance bank confirmation.',
      items: [mkItem(findByName('Dining Table Set'), 1)],
    },
  ];

  const results: Order[] = [];
  for (const s of specs) {
    const validItems = s.items.filter((x): x is NonNullable<typeof x> => Boolean(x));
    if (validItems.length === 0) continue;
    const subtotal = sumItems(validItems);
    const totalAmount = subtotal + s.deliveryFee;
    results.push({
      id: s.id,
      orderNumber: s.orderNumber,
      source: 'online',
      branchId: s.branchId,
      customerId: null,
      customerName: s.customerName,
      customerEmail: s.customerEmail,
      customerPhone: s.customerPhone,
      county: s.county,
      zoneId: s.zoneId,
      zoneName: s.zoneName,
      neighbourhood: s.neighbourhood,
      deliveryAddress: s.deliveryAddress,
      landmark: s.landmark,
      deliveryDate: isoAgo(s.daysAgo).slice(0, 10),
      timeSlot: s.timeSlot,
      deliveryInstructions: 'Call recipient 30 mins before freight arrival.',
      contactBeforeArrival: true,
      items: validItems,
      subtotal,
      discountAmount: 0,
      promoCode: null,
      deliveryFee: s.deliveryFee,
      taxAmount: Math.round((subtotal * 0.16) / 1.16),
      totalAmount,
      costOfGoodsSold: sumCost(validItems),
      paymentMethod: s.paymentMethod,
      paymentStatus: s.paymentStatus,
      paymentReference: s.paymentReference,
      bankAccountId: s.paymentMethod === 'bank_transfer' ? 'bank-kcb-demo' : undefined,
      bankName: s.paymentMethod === 'bank_transfer' ? 'KCB Bank Kenya' : undefined,
      bankAccountNumber: s.paymentMethod === 'bank_transfer' ? '1280 0445 99' : undefined,
      orderStatus: s.orderStatus,
      riderId: null,
      riderName: s.orderStatus === 'Delivered' || s.orderStatus === 'Out for delivery' ? 'Nationwide Freight Partner' : null,
      deliveryConfirmationCode: s.pin,
      deliveryProofNote: s.orderStatus === 'Delivered' ? 'Signed waybill on delivery.' : null,
      activity: [
        { at: isoAgo(s.daysAgo, 4), status: 'Pending', note: `Nationwide order placed for ${s.county} County`, actor: s.customerName },
        { at: isoAgo(s.daysAgo, 1), status: s.orderStatus, note: s.note, actor: 'Dispatch Desk' },
      ],
      createdAt: isoAgo(s.daysAgo, 4),
      isDemoData: true,
    });
  }
  return results;
}

export function buildDemoHirePurchasePlans(
  products: AdminProduct[],
  branches: Branch[],
  zones: DeliveryZone[]
): HirePurchasePlan[] {
  const now = Date.now();
  const isoDaysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const laptop = products.find((p) => p.categoryId === 'cat-laptops') ?? products.find((p) => p.categoryId === 'cat-electronics');
  const sofa = products.find((p) => p.categoryId === 'cat-furniture');
  const br = branches[0] ?? { id: 'br-nbo-kil', name: 'Nairobi Kilimani Flagship' };
  const zone = zones.find((z) => z.id === 'z-nbo-kil') ?? zones[0];
  const plans: HirePurchasePlan[] = [];

  if (laptop) {
    const startIso = isoDaysAgo(70); // Month 1 & Month 2 due dates already passed -> Month 2 is overdue demo!
    const q = calculateHirePurchaseQuote({
      items: [{ product: laptop, quantity: 1 }],
      termMonths: 5,
      startDateIso: startIso,
    });
    const depPaid = q.depositAmount;
    const m1Paid = q.schedule[0].amountDue;
    const totalPaid = depPaid + m1Paid;
    const balAfterDep = q.totalHirePurchasePrice - depPaid;
    const balAfterM1 = balAfterDep - m1Paid;
    const applied = applyVerifiedTotalToSchedule({
      totalHirePurchasePrice: q.totalHirePurchasePrice,
      depositAmount: q.depositAmount,
      totalPaid,
      schedule: q.schedule,
      nowIso: new Date(now).toISOString(),
    });
    plans.push({
      id: 'hp-demo-1',
      quoteNumber: 'HPQ-2026-1001',
      customerId: 'cust-1',
      customerName: 'Amina Hassan',
      customerEmail: 'amina.hassan@example.co.ke',
      customerPhone: '+254712345678',
      items: q.items,
      termMonths: 5,
      markupRate: q.markupRate,
      cashSubtotal: q.cashSubtotal,
      markupAmount: q.markupAmount,
      deliveryFee: 0,
      totalHirePurchasePrice: q.totalHirePurchasePrice,
      depositRate: q.depositRate,
      depositAmount: q.depositAmount,
      balanceAfterDeposit: q.balanceAfterDeposit,
      monthlyInstalmentAmount: q.monthlyInstalmentAmount,
      totalPaid,
      remainingBalance: applied.remainingBalance,
      fulfillment: 'pickup',
      zoneId: zone?.id ?? null,
      zoneName: zone?.name ?? null,
      branchId: br.id,
      branchName: br.name,
      deliveryAddress: null,
      releasePolicy: q.releasePolicy,
      status: 'Active',
      hasOverdue: applied.hasOverdue,
      nextDueDate: applied.nextDueDate,
      quoteExpiresAt: isoDaysAgo(-14),
      schedule: applied.updatedSchedule,
      payments: [
        {
          id: 'hpp-demo-1a',
          receiptNumber: 'HPR-2026-5001',
          planId: 'hp-demo-1',
          quoteNumber: 'HPQ-2026-1001',
          type: 'deposit',
          method: 'mpesa',
          amount: depPaid,
          balanceBefore: q.totalHirePurchasePrice,
          balanceAfter: balAfterDep,
          reference: 'UGK492HP01',
          status: 'Verified',
          note: 'First deposit verified to reserve stock.',
          recordedBy: 'Esther Kamau',
          verifiedBy: 'Esther Kamau',
          createdAt: startIso,
          verifiedAt: startIso,
        },
        {
          id: 'hpp-demo-1b',
          receiptNumber: 'HPR-2026-5002',
          planId: 'hp-demo-1',
          quoteNumber: 'HPQ-2026-1001',
          type: 'instalment',
          method: 'bank_transfer',
          amount: m1Paid,
          balanceBefore: balAfterDep,
          balanceAfter: balAfterM1,
          reference: 'KCB-HPQ-1001-M1',
          status: 'Verified',
          note: 'Month 1 instalment cleared.',
          recordedBy: 'Esther Kamau',
          verifiedBy: 'Esther Kamau',
          createdAt: isoDaysAgo(40),
          verifiedAt: isoDaysAgo(40),
        },
      ],
      receipts: [
        {
          receiptNumber: 'HPR-2026-5001',
          planId: 'hp-demo-1',
          quoteNumber: 'HPQ-2026-1001',
          paymentId: 'hpp-demo-1a',
          paymentType: 'deposit',
          customerName: 'Amina Hassan',
          customerEmail: 'amina.hassan@example.co.ke',
          customerPhone: '+254712345678',
          itemsSummary: `1x ${laptop.name}`,
          termMonths: 5,
          method: 'mpesa',
          reference: 'UGK492HP01',
          amountPaid: depPaid,
          balanceBefore: q.totalHirePurchasePrice,
          balanceAfter: balAfterDep,
          totalHirePurchasePrice: q.totalHirePurchasePrice,
          totalPaidToDate: depPaid,
          isFullyCleared: false,
          nextDueDate: q.schedule[0].dueDate,
          releasePolicy: q.releasePolicy,
          issuedAt: startIso,
        },
        {
          receiptNumber: 'HPR-2026-5002',
          planId: 'hp-demo-1',
          quoteNumber: 'HPQ-2026-1001',
          paymentId: 'hpp-demo-1b',
          paymentType: 'instalment',
          customerName: 'Amina Hassan',
          customerEmail: 'amina.hassan@example.co.ke',
          customerPhone: '+254712345678',
          itemsSummary: `1x ${laptop.name}`,
          termMonths: 5,
          method: 'bank_transfer',
          reference: 'KCB-HPQ-1001-M1',
          amountPaid: m1Paid,
          balanceBefore: balAfterDep,
          balanceAfter: balAfterM1,
          totalHirePurchasePrice: q.totalHirePurchasePrice,
          totalPaidToDate: totalPaid,
          isFullyCleared: false,
          nextDueDate: q.schedule[1].dueDate,
          releasePolicy: q.releasePolicy,
          issuedAt: isoDaysAgo(40),
        },
      ],
      emailLogs: [
        {
          id: 'hpe-demo-1',
          type: 'quote_created',
          recipientEmail: 'amina.hassan@example.co.ke',
          subject: 'Lipa Mdogo Mdogo Quote HPQ-2026-1001 (5-Month Plan)',
          deliveryMode: 'preview',
          previewSummary: `Quote issued for 1x ${laptop.name} (${q.termMonths} months).`,
          sentAt: startIso,
        },
      ],
      createdAt: startIso,
      updatedAt: isoDaysAgo(40),
      isDemoData: true,
    });
  }

  if (sofa) {
    const startIso = isoDaysAgo(125);
    const q = calculateHirePurchaseQuote({
      items: [{ product: sofa, quantity: 1 }],
      termMonths: 4,
      startDateIso: startIso,
    });
    const applied = applyVerifiedTotalToSchedule({
      totalHirePurchasePrice: q.totalHirePurchasePrice,
      depositAmount: q.depositAmount,
      totalPaid: q.totalHirePurchasePrice,
      schedule: q.schedule,
      nowIso: isoDaysAgo(2),
    });
    plans.push({
      id: 'hp-demo-2',
      quoteNumber: 'HPQ-2026-1002',
      customerId: null,
      customerName: 'Daniel Mwangi',
      customerEmail: 'daniel.mwangi@example.co.ke',
      customerPhone: '+254722889911',
      items: q.items,
      termMonths: 4,
      markupRate: q.markupRate,
      cashSubtotal: q.cashSubtotal,
      markupAmount: q.markupAmount,
      deliveryFee: 0,
      totalHirePurchasePrice: q.totalHirePurchasePrice,
      depositRate: q.depositRate,
      depositAmount: q.depositAmount,
      balanceAfterDeposit: q.balanceAfterDeposit,
      monthlyInstalmentAmount: q.monthlyInstalmentAmount,
      totalPaid: q.totalHirePurchasePrice,
      remainingBalance: 0,
      fulfillment: 'pickup',
      zoneId: zone?.id ?? null,
      zoneName: zone?.name ?? null,
      branchId: br.id,
      branchName: br.name,
      deliveryAddress: null,
      releasePolicy: q.releasePolicy,
      status: 'Cleared',
      hasOverdue: false,
      nextDueDate: null,
      quoteExpiresAt: isoDaysAgo(111),
      schedule: applied.updatedSchedule,
      payments: [
        {
          id: 'hpp-demo-2a',
          receiptNumber: 'HPR-2026-5003',
          planId: 'hp-demo-2',
          quoteNumber: 'HPQ-2026-1002',
          type: 'final_clearance',
          method: 'bank_transfer',
          amount: q.totalHirePurchasePrice,
          balanceBefore: q.totalHirePurchasePrice,
          balanceAfter: 0,
          reference: 'EQUITY-CLR-1002',
          status: 'Verified',
          note: 'Full 4-month Lipa Mdogo Mdogo balance cleared — ready for collection.',
          recordedBy: 'Esther Kamau',
          verifiedBy: 'Esther Kamau',
          createdAt: isoDaysAgo(2),
          verifiedAt: isoDaysAgo(2),
        },
      ],
      receipts: [
        {
          receiptNumber: 'HPR-2026-5003',
          planId: 'hp-demo-2',
          quoteNumber: 'HPQ-2026-1002',
          paymentId: 'hpp-demo-2a',
          paymentType: 'final_clearance',
          customerName: 'Daniel Mwangi',
          customerEmail: 'daniel.mwangi@example.co.ke',
          customerPhone: '+254722889911',
          itemsSummary: `1x ${sofa.name}`,
          termMonths: 4,
          method: 'bank_transfer',
          reference: 'EQUITY-CLR-1002',
          amountPaid: q.totalHirePurchasePrice,
          balanceBefore: q.totalHirePurchasePrice,
          balanceAfter: 0,
          totalHirePurchasePrice: q.totalHirePurchasePrice,
          totalPaidToDate: q.totalHirePurchasePrice,
          isFullyCleared: true,
          nextDueDate: null,
          releasePolicy: q.releasePolicy,
          issuedAt: isoDaysAgo(2),
        },
      ],
      emailLogs: [
        {
          id: 'hpe-demo-2',
          type: 'fully_cleared',
          recipientEmail: 'daniel.mwangi@example.co.ke',
          subject: 'Fully Cleared! Official Receipt HPR-2026-5003 (HPQ-2026-1002)',
          deliveryMode: 'preview',
          previewSummary: `Full clearance confirmed for 1x ${sofa.name}. Ready for pickup at ${br.name}.`,
          sentAt: isoDaysAgo(2),
        },
      ],
      createdAt: startIso,
      updatedAt: isoDaysAgo(2),
      clearedAt: isoDaysAgo(2),
      isDemoData: true,
    });
  }

  return plans;
}

