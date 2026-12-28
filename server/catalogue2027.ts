// Comprehensive Kenya 2027 Catalogue Expansion (Categories A–L)
// All wholesale & retail prices here are clearly marked indicative KES market estimates
// so they never overwrite verified Naivas reference rates or admin-edited items.

export const IMG_ENERGY = '/src/assets/images/cat_energy_solar_1798443885638.jpg';
export const IMG_FASHION = '/src/assets/images/cat_fashion_lifestyle_1798443885745.jpg';
export const IMG_AUTO_OFFICE = '/src/assets/images/cat_auto_business_1798443885750.jpg';
export const IMG_WELLNESS = '/src/assets/images/cat_health_wellness_1798443886546.jpg';

const IMG_PRODUCE = '/src/assets/images/cat_fresh_produce_1797751074930.jpg';
const IMG_DAIRY_BAKERY = '/src/assets/images/cat_dairy_bakery_1797751075199.jpg';
const IMG_PANTRY = '/src/assets/images/cat_pantry_grains_1797751075599.jpg';
const IMG_MEAT_BEV = '/src/assets/images/cat_meat_beverages_1797751077143.jpg';
const IMG_HOUSEHOLD = '/src/assets/images/cat_household_care_1797751076525.jpg';
const IMG_FURNITURE = '/src/assets/images/cat_furniture_home_1797756664486.jpg';
const IMG_ELECTRONICS = '/src/assets/images/cat_3d_electronics_bundle_1797846858251.jpg';
const IMG_3D_PHONES = '/src/assets/images/cat_3d_phones_1797846854326.jpg';
const IMG_3D_ACCESSORIES = '/src/assets/images/cat_3d_accessories_1797846856253.jpg';
const IMG_3D_SPORTS = '/src/assets/images/cat_3d_sports_1797846856886.jpg';
const IMG_3D_CABLES = '/src/assets/images/cat_3d_power_cables_1797848467375.jpg';
const IMG_UNIFORMS = '/src/assets/images/cat_school_uniforms_1798022523622.jpg';
const IMG_BOOKS = '/src/assets/images/cat_books_textbooks_1798022525934.jpg';
const IMG_CYBER_CAFE = '/src/assets/images/cat_cyber_cafe_electronics_1798022781046.jpg';

export type ExpansionProductTuple = [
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

/**
 * 180+ distinct fast-moving Kenyan consumer items spanning all 12 Master Prompt sections (A–L)
 * for January–March 2027. Combined with existing 152 products = 330+ live SKUs across 30 aisles.
 */
export const CATALOGUE_2027_SPECS: ExpansionProductTuple[] = [
  // A. Groceries & Food Essentials — Maize/Wheat Flour, Rice, Sugar, Oil, Pulses, Pasta, Cereals, Tea/Coffee, Dairy, Snacks, Water (34)
  ['Jogoo Maize Meal (5kg Family Bale)', 'cat-cereals-dry', 'Maize Flour', 'Unga Ltd', '5kg Bag', '5kg', 345, 430, 410, 80, 18, IMG_PANTRY, { b: true }, 'Value-sized 5kg fortified white maize meal ideal for monthly Kenyan family cooking and smooth ugali.'],
  ['Soko Maize Meal (2kg)', 'cat-cereals-dry', 'Maize Flour', 'Capwell Industries', '2kg Packet', '2kg', 132, 175, 165, 120, 25, IMG_PANTRY, { b: true }, 'Fine-milled fortified sifted maize flour trusted across Kenyan kitchens for quick, nutritious meals.'],
  ['Exe All-Purpose Wheat Flour (2kg)', 'cat-cereals-dry', 'Wheat Flour', 'Unga Ltd', '2kg Packet', '2kg', 148, 198, 188, 110, 24, IMG_PANTRY, { b: true }, 'Soft enriched wheat flour for chapati, mandazi, pancakes, and everyday home baking.'],
  ['Ajab Home Baking Wheat Flour (1kg)', 'cat-cereals-dry', 'Wheat Flour', 'Bakhresa KE', '1kg Packet', '1kg', 78, 108, 99, 130, 25, IMG_PANTRY, {}, 'Everyday 1kg self-baking wheat flour suited for compact households and quick breakfasts.'],
  ['Mwea Sindano White Rice (2kg)', 'cat-cereals-dry', 'Rice', 'Mwea Select', '2kg Bag', '2kg', 250, 340, 315, 75, 16, IMG_PANTRY, { b: true }, 'Clean long-grain Kenyan Sindano rice that cooks fluffy for stews, biryani, and lunchboxes.'],
  ['Daawat Basmati Aromatic Rice (2kg)', 'cat-cereals-dry', 'Rice', 'Daawat', '2kg Pack', '2kg', 385, 520, 485, 55, 12, IMG_PANTRY, { f: true }, 'Extra-long aged aromatic basmati rice grains ideal for pilau, biryani, and family occasions.'],
  ['Kabras Brown Table Sugar (2kg)', 'cat-cereals-dry', 'Sugar', 'Kabras Sugar', '2kg Packet', '2kg', 255, 330, 315, 140, 30, IMG_PANTRY, { b: true }, 'Locally milled unbleached brown crystal sugar for tea, porridge, and home baking.'],
  ['Mumias White Sugar (1kg)', 'cat-cereals-dry', 'Sugar', 'Mumias Select', '1kg Packet', '1kg', 135, 178, 169, 125, 25, IMG_PANTRY, {}, 'Fine white cane sugar packed airtight for clean pantry storage and sweetening beverages.'],
  ['Elianto Pure Corn Cooking Oil (2L)', 'cat-cereals-dry', 'Cooking Oils', 'Bidco Africa', '2L Jerrycan', '1.9kg', 510, 665, 625, 65, 15, IMG_PANTRY, { f: true, b: true }, 'Cholesterol-free golden corn cooking oil formulated for frying, sautéing, and baking.'],
  ['Rina Vegetable Cooking Oil (1L)', 'cat-cereals-dry', 'Cooking Oils', 'Kapa Oil', '1L Bottle', '950g', 225, 298, 279, 95, 20, IMG_PANTRY, { b: true }, 'Clear vitamin-fortified everyday vegetable cooking oil for balanced family meal prep.'],
  ['Kensalt Iodised Fine Table Salt (1kg)', 'cat-cereals-dry', 'Salt & Seasoning', 'Kensalt', '1kg Pack', '1kg', 34, 52, 48, 200, 40, IMG_PANTRY, { b: true }, 'Free-flowing iodised Kenyan sea salt sealed fresh for cooking and table seasoning.'],
  ['Yellow Beans (Rosecoco Grade 1) 1kg', 'cat-cereals-dry', 'Beans & Pulses', 'Highland Harvest', '1kg Pack', '1kg', 138, 195, 180, 90, 20, IMG_PANTRY, { b: true }, 'Fast-cooking sorted Kenyan Rosecoco yellow beans packed rich in plant protein for githeri and stew.'],
  ['Ndengu Green Grams (1kg)', 'cat-cereals-dry', 'Beans & Pulses', 'Makueni Dryland', '1kg Pack', '1kg', 142, 205, 189, 85, 18, IMG_PANTRY, { b: true }, 'Clean sorted green grams ideal for chapati stew, pilau sides, and healthy weekday dinners.'],
  ['Red Split Lentils (Kamande) 1kg', 'cat-cereals-dry', 'Beans & Pulses', 'Highland Harvest', '1kg Pack', '1kg', 185, 260, 245, 70, 15, IMG_PANTRY, {}, 'Protein-packed red lentils that cook rapidly without soaking for soups and curries.'],
  ['Santa Maria Spaghetti Pasta (400g x 3)', 'cat-cereals-dry', 'Pasta', 'Santa Maria', '3-Pack Bundle', '1.2kg', 255, 360, 330, 80, 18, IMG_PANTRY, { b: true }, 'Durum wheat spaghetti trio that cooks firm al dente for quick weeknight meals.'],
  ['Ranee Elbow Macaroni (500g)', 'cat-cereals-dry', 'Pasta', 'Ranee Foods', '500g Pack', '500g', 82, 120, 110, 95, 20, IMG_PANTRY, {}, 'Quick-boil macaroni pasta great for family casseroles, salads, and school lunch prep.'],
  ['Weetabix Wholegrain Breakfast Cereal (450g)', 'cat-cereals-dry', 'Breakfast Cereals', 'Weetabix EA', '450g Box', '450g', 280, 385, 360, 62, 12, IMG_PANTRY, { f: true }, 'Nutritious fibre-rich wholewheat breakfast biscuits fortified with iron and B vitamins.'],
  ['Proctor & Allan Cornflakes (500g)', 'cat-cereals-dry', 'Breakfast Cereals', 'Proctor & Allan', '500g Box', '500g', 240, 335, 310, 68, 15, IMG_PANTRY, { b: true }, 'Crispy golden toasted cornflakes ideal with chilled milk or yoghurt for busy mornings.'],
  ['Ketepa Pride Black Tea Bags (100s)', 'cat-bev', 'Tea', 'Ketepa', '100 Tea Bags', '250g', 195, 275, 255, 110, 22, IMG_MEAT_BEV, { b: true }, 'Classic brisk Kenyan highland black tea bags delivering rich aroma in every cup.'],
  ['Sasini Loose Leaf Kericho Tea (500g)', 'cat-bev', 'Tea', 'Sasini', '500g Pack', '500g', 180, 255, 239, 90, 20, IMG_MEAT_BEV, {}, 'Pure Kericho loose-leaf tea perfect for traditional Kenyan spiced chai and milk tea.'],
  ['Dormans Instant Classic Coffee (100g)', 'cat-bev', 'Coffee', 'Dormans', '100g Jar', '100g', 295, 420, 390, 58, 12, IMG_MEAT_BEV, { f: true }, 'Smooth medium-roast East African instant coffee sealed in a reusable glass jar.'],
  ['Nescafé Classic Sachets (20-Pack)', 'cat-bev', 'Coffee', 'Nescafé', '20 x 2g Strip', '40g', 165, 235, 219, 100, 20, IMG_MEAT_BEV, { b: true }, 'Single-serve coffee sachets suited for campuses, office desks, and travel kits.'],
  ['Dasani Pure Drinking Water (1.5L x 6)', 'cat-bev', 'Water', 'Dasani KE', '6-Bottle Pack', '9kg', 295, 420, 390, 85, 18, IMG_MEAT_BEV, { b: true }, 'Purified crisp still drinking water conveniently shrink-wrapped for home and office delivery.'],
  ['Keringet Sparkling Mineral Water (1L x 6)', 'cat-bev', 'Water', 'Keringet', '6-Bottle Pack', '6kg', 440, 610, 569, 48, 10, IMG_MEAT_BEV, {}, 'Naturally filtered Rift Valley sparkling mineral water for dining and hospitality.'],
  ['Del Monte Tropical Mixed Juice (1L)', 'cat-bev', 'Juices', 'Del Monte KE', '1L Carton', '1kg', 165, 235, 215, 92, 20, IMG_MEAT_BEV, { b: true }, 'Rich refreshing fruit juice blend packed in easy-pour Tetra Pak cartons.'],
  ['Coca-Cola Zero Sugar Soda (2L)', 'cat-bev', 'Soft Drinks', 'Coca-Cola KE', '2L Bottle', '2kg', 148, 210, 195, 100, 22, IMG_MEAT_BEV, {}, 'Refreshing zero-sugar sparkling cola bottle ideal for gatherings and family meals.'],
  ['Tuzo Long Life Milk (500ml x 12)', 'cat-dairy-eggs', 'UHT Milk', 'Brookside', '12-Carton Case', '6kg', 620, 820, 779, 55, 12, IMG_DAIRY_BAKERY, { b: true, f: true }, 'Value 12-pack carton of homogenised UHT milk for monthly household and office restock.'],
  ['Daima Drinking Yoghurt Strawberry (500ml)', 'cat-dairy-eggs', 'Yoghurt', 'Sameer / Daima', '500ml Bottle', '500ml', 95, 138, 125, 70, 15, IMG_DAIRY_BAKERY, {}, 'Creamy chilled strawberry drinking yoghurt great for school breaks and snacks.'],
  ['Manji Digestive Wholemeal Biscuits (400g)', 'cat-snacks', 'Biscuits', 'House of Manji', '400g Pack', '400g', 145, 210, 195, 88, 18, IMG_PANTRY, { b: true }, 'Crisp golden wheat digestive biscuits perfect with afternoon tea or school snacks.'],
  ['Nuvita Marie Biscuits Value Pack (6 x 100g)', 'cat-snacks', 'Biscuits', 'Nuvita', '6-Pack Bundle', '600g', 180, 255, 235, 95, 20, IMG_PANTRY, {}, 'Light crispy classic Marie biscuits multipack ideal for kids and office pantries.'],
  ['Royco Mchuzi Mix Beef (200g)', 'cat-cereals-dry', 'Cooking Ingredients', 'Unilever KE', '200g Can', '200g', 130, 185, 175, 115, 24, IMG_PANTRY, { b: true }, 'Kenya’s favourite savoury seasoning blend that thickens and flavours everyday stews.'],
  ['Peptang Tomato Sauce (400g Squeeze)', 'cat-cereals-dry', 'Cooking Ingredients', 'Premier Foods', '400g Bottle', '400g', 120, 175, 160, 88, 18, IMG_PANTRY, {}, 'Rich thick tomato ketchup in an easy squeeze bottle for fries, snacks, and wraps.'],
  ['Canned Baked Beans in Tomato Sauce (400g)', 'cat-cereals-dry', 'Canned Foods', 'Kenya Orchards', '400g Tin', '400g', 110, 165, 150, 76, 16, IMG_PANTRY, {}, 'Ready-to-heat tender haricot beans simmered in tangy tomato sauce for quick breakfasts.'],
  ['Tropical Heat Salted Potato Crisps (200g)', 'cat-snacks', 'Packaged Snacks', 'Tropical Heat', '200g Pouch', '200g', 148, 215, 199, 78, 16, IMG_PANTRY, { t: true }, 'Crunchy kettle-style Kenyan potato crisps lightly seasoned with sea salt.'],

  // B. Fruits & Vegetables — Complete Fresh Market Selection (12)
  ['Shangi Irish Potatoes (2kg Net)', 'cat-produce', 'Potatoes', 'Nyandarua Farms', '2kg Net', '2kg', 125, 195, 179, 85, 20, IMG_PRODUCE, { b: true }, 'Freshly harvested versatile Kenyan Shangi potatoes ideal for chips, mashing, and mukimo.'],
  ['Fresh Green Cabbage (Medium Head)', 'cat-produce', 'Vegetables', 'Kinangop Growers', '1 Head (~1.4kg)', '1.4kg', 45, 80, 69, 95, 20, IMG_PRODUCE, { b: true }, 'Crisp leafy green cabbage head perfect for stir-fry, coleslaw, and family meals.'],
  ['Tender Baby Spinach Bundle', 'cat-produce', 'Leafy Greens', 'Limuru Greens', 'Bundle (~400g)', '400g', 28, 55, 49, 100, 22, IMG_PRODUCE, { b: true }, 'Washed dark-green spinach leaves packed with iron and harvested fresh each morning.'],
  ['Mixed Bell Peppers (Capsicum)', 'cat-produce', 'Vegetables', 'Naivasha Farms', '500g Pack', '500g', 85, 145, 129, 55, 12, IMG_PRODUCE, { n: true }, 'Crunchy green, red, and yellow capsicums adding fresh sweetness to stews and salads.'],
  ['Crisp English Cucumbers (2-Pack)', 'cat-produce', 'Vegetables', 'Kajiado Harvest', '2 Pieces', '600g', 55, 95, 85, 65, 14, IMG_PRODUCE, {}, 'Cool hydrating cucumbers ideal for kachumbari, salads, and infused water.'],
  ['Fresh Red Gala Apples (1kg)', 'cat-produce', 'Fruits', 'Orchard Select', '1kg Pack', '1kg', 210, 320, 289, 52, 12, IMG_PRODUCE, { f: true }, 'Sweet crisp red apples chilled for lunchboxes, snacking, and healthy fruit bowls.'],
  ['Whole Sweet Watermelon (~4kg)', 'cat-produce', 'Fruits', 'Makueni Growers', '1 Whole Fruit', '4kg', 165, 265, 239, 36, 8, IMG_PRODUCE, { b: true }, 'Juicy sun-ripened Kenyan watermelon ideal for refreshing slices and fresh juice.'],
  ['Fresh Seeded Lemons (500g Net)', 'cat-produce', 'Citrus Fruits', 'Taita Harvest', '500g Net', '500g', 58, 105, 95, 78, 16, IMG_PRODUCE, {}, 'Tangy aromatic Kenyan lemons for hot dawa, marinades, salads, and teas.'],
  ['Green Cooking Bananas (Matoke)', 'cat-produce', 'Vegetables', 'Kisii Orchards', '1.5kg Bunch', '1.5kg', 95, 155, 139, 60, 14, IMG_PRODUCE, {}, 'Plump firm green bananas perfect for rich stewed matoke and steamed dishes.'],
  ['Ripe Red Pawpaw (Papaya)', 'cat-produce', 'Seasonal Fruits', 'Machakos Farms', '1 Whole (~1.5kg)', '1.5kg', 85, 145, 129, 44, 10, IMG_PRODUCE, {}, 'Naturally sweet vitamin-rich tropical pawpaw ideal for breakfast platters.'],
  ['Fresh Green French Beans (Mishiri)', 'cat-produce', 'Vegetables', 'Meru Fresh', '500g Pack', '500g', 62, 110, 99, 58, 12, IMG_PRODUCE, {}, 'Trimmed tender crisp French beans ready for steaming, sautéing, and stir-fries.'],
  ['Red Sweet Potatoes (1.5kg Bag)', 'cat-produce', 'Root Vegetables', 'Kigumo Growers', '1.5kg Bag', '1.5kg', 95, 155, 139, 66, 14, IMG_PRODUCE, { n: true }, 'Naturally sweet highland red potatoes perfect for healthy breakfasts and roasting.'],

  // C. Personal Care & Beauty — Lotions, Oils, Haircare, Soaps, Hygiene, Fragrance (17)
  ['Vaseline Blue Seal Petroleum Jelly (250ml)', 'cat-beauty', 'Petroleum Jelly', 'Vaseline', '250ml Jar', '260g', 148, 215, 199, 95, 20, IMG_HOUSEHOLD, { b: true }, 'Triple-purified protective skin petroleum jelly locking in moisture all day.'],
  ['Nivea Nourishing Cocoa Body Lotion (400ml)', 'cat-beauty', 'Body Lotions', 'Nivea', '400ml Bottle', '420g', 435, 595, 549, 68, 14, IMG_HOUSEHOLD, { f: true, b: true }, 'Deep 48-hour cocoa butter and Vitamin E moisture lotion leaving skin smooth and radiant.'],
  ['Bio-Oil Multi-Use Skincare Oil (125ml)', 'cat-beauty', 'Body Oils', 'Bio-Oil', '125ml Bottle', '145g', 690, 960, 895, 36, 8, IMG_HOUSEHOLD, { t: true }, 'Lightweight botanical body oil helping nourish dry skin and maintain even skin tone.'],
  ['TCB Naturals Hair Food & Sheen Oil (250g)', 'cat-beauty', 'Hair Oils', 'TCB Naturals', '250g Jar', '260g', 220, 320, 295, 74, 16, IMG_HOUSEHOLD, { b: true }, 'Coconut and shea hair treatment food nourishing natural and braided hair.'],
  ['Garnier Fructis Moisturising Shampoo (400ml)', 'cat-beauty', 'Shampoos', 'Garnier', '400ml Bottle', '430g', 395, 560, 515, 52, 12, IMG_HOUSEHOLD, {}, 'Strengthening fruit-extract shampoo gently cleansing scalp and dry strands.'],
  ['Cantu Shea Butter Leave-In Conditioner (453g)', 'cat-beauty', 'Conditioners', 'Cantu', '453g Tub', '480g', 680, 950, 879, 40, 8, IMG_HOUSEHOLD, { t: true }, 'Rich sulphate-free shea butter conditioning cream reducing breakage and frizz.'],
  ['Geisha Aloe & Honey Bathing Soap (6-Pack)', 'cat-beauty', 'Bathing Soaps', 'Unilever KE', '6 x 125g Bars', '750g', 330, 460, 429, 98, 20, IMG_HOUSEHOLD, { b: true }, 'Long-lasting family bathing bar soap value pack enriched with natural aloe and honey.'],
  ['Dettol Antiseptic Original Soap (4-Pack)', 'cat-beauty', 'Bathing Soaps', 'Reckitt KE', '4 x 110g Bars', '440g', 310, 430, 399, 86, 18, IMG_HOUSEHOLD, {}, 'Fresh pine-scented everyday protection soap leaving skin clean and invigorated.'],
  ['Simple Micellar Gentle Facial Cleanser (150ml)', 'cat-beauty', 'Facial Care', 'Simple', '150ml Tube', '165g', 440, 625, 579, 42, 10, IMG_HOUSEHOLD, { n: true }, 'Soap-free foaming facial wash suited for sensitive everyday skin routines.'],
  ['SPF 50+ Broad Spectrum Sunscreen Lotion (100ml)', 'cat-beauty', 'Sunscreen', 'Nivea Sun Class', '100ml Tube', '115g', 780, 1150, 1049, 34, 8, IMG_HOUSEHOLD, { n: true }, 'Non-greasy lightweight UV protection lotion formulated for daily outdoor Kenyan sun.'],
  ['Rexona 48h MotionSense Roll-On (50ml)', 'cat-beauty', 'Deodorants', 'Rexona', '50ml Roll-On', '85g', 195, 290, 265, 88, 18, IMG_HOUSEHOLD, { b: true }, 'Long-lasting sweat and odour protection roll-on deodorant with fresh clean scent.'],
  ['Colgate Charcoal Toothbrush Trio (Medium)', 'cat-beauty', 'Oral Care', 'Colgate', '3-Piece Pack', '70g', 165, 250, 229, 94, 20, IMG_HOUSEHOLD, {}, 'Slim charcoal-infused bristles providing thorough plaque removal and gum comfort.'],
  ['Always Ultra Sanitary Pads (16s Twin Pack)', 'cat-beauty', 'Sanitary Products', 'Always', '2 x 8 Pads', '190g', 230, 330, 305, 110, 24, IMG_HOUSEHOLD, { b: true }, 'Soft absorbent winged sanitary towels delivering dependable day and night protection.'],
  ['Kotex Natural Cotton Liners (32-Pack)', 'cat-beauty', 'Sanitary Products', 'Kotex', '32 Liners Box', '110g', 180, 265, 245, 76, 16, IMG_HOUSEHOLD, {}, 'Breathable fragrance-free daily pantyliners wrapped for freshness on the go.'],
  ['Everyday Eau de Toilette Body Mist (200ml)', 'cat-beauty', 'Perfumes', 'Victoria / Body Mist KE', '200ml Spray', '230g', 460, 690, 629, 54, 12, IMG_HOUSEHOLD, { t: true }, 'Crisp floral-citrus everyday fragrance mist ideal for work, campus, and gifting.'],
  ['Rosewater & Vitamin C Glowing Serum (30ml)', 'cat-beauty', 'Skincare', 'RadiantKE', '30ml Dropper', '80g', 490, 750, 689, 44, 10, IMG_HOUSEHOLD, { n: true }, 'Hydrating daily brightening face serum blending Vitamin C with soothing rosewater.'],
  ['Matte Lip Gloss & Compact Powder Starter Duo', 'cat-beauty', 'Makeup', 'Zaron / Classic KE', '2-Piece Kit', '95g', 520, 795, 725, 42, 10, IMG_HOUSEHOLD, {}, 'Oil-control pressed powder paired with smudge-resistant neutral matte lip gloss.'],

  // D. Household Cleaning & Hygiene (15)
  ['Omo Fast Action Washing Powder (2kg)', 'cat-clean', 'Washing Powder', 'Unilever KE', '2kg Bag', '2kg', 515, 690, 649, 78, 16, IMG_HOUSEHOLD, { b: true, f: true }, 'Enzyme-powered laundry detergent powder tackling tough collar, mud, and school uniform stains.'],
  ['Ariel Automatic Liquid Detergent (1.5L)', 'cat-clean', 'Liquid Detergents', 'P&G KE', '1.5L Bottle', '1.55kg', 620, 845, 790, 54, 12, IMG_HOUSEHOLD, { f: true }, 'Concentrated front/top-load washing machine liquid removing stubborn stains at low temp.'],
  ['Sunlight Lemon Dishwashing Liquid (750ml)', 'cat-clean', 'Dishwashing', 'Unilever KE', '750ml Bottle', '790g', 180, 260, 239, 98, 20, IMG_HOUSEHOLD, { b: true }, 'Grease-cutting concentrated lemon dish soap gentle on hands and sparkling on utensils.'],
  ['Jik Regular Household Bleach (750ml)', 'cat-clean', 'Bleach & Disinfectants', 'Reckitt KE', '750ml Bottle', '790g', 142, 210, 195, 92, 20, IMG_HOUSEHOLD, { b: true }, 'Multi-purpose stain-removal and surface disinfecting bleach for white uniforms and bathrooms.'],
  ['Dettol Surface Disinfectant Pine (500ml)', 'cat-clean', 'Bleach & Disinfectants', 'Reckitt KE', '500ml Bottle', '530g', 360, 510, 479, 64, 14, IMG_HOUSEHOLD, {}, 'Trusted concentrated disinfectant liquid for mopping floors, kitchens, and washrooms.'],
  ['Harpic Power Plus Toilet Cleaner (500ml)', 'cat-clean', 'Toilet Cleaners', 'Reckitt KE', '500ml Bottle', '540g', 210, 298, 275, 84, 18, IMG_HOUSEHOLD, { b: true }, 'Thick clinging gel removing limescale and odours from ceramic toilets effortlessly.'],
  ['Downy Fresh Fabric Softener (800ml)', 'cat-clean', 'Fabric Softeners', 'P&G KE', '800ml Pouch', '830g', 240, 345, 319, 68, 15, IMG_HOUSEHOLD, {}, 'Long-lasting soft fresh fragrance keeping bedsheets, towels, and uniforms easy to iron.'],
  ['Heavy-Duty Black Garbage Bags (30 Rolls/Pack)', 'cat-clean', 'Garbage Bags', 'CleanHome KE', '20 Large Bags', '480g', 145, 225, 199, 86, 18, IMG_HOUSEHOLD, {}, 'Tear-resistant tie-handle waste bin liners suitable for homes, offices, and cafés.'],
  ['Hard-Bristle Floor Scrub Brush & Dustpan', 'cat-clean', 'Cleaning Tools', 'CleanHome KE', '2-Piece Set', '680g', 280, 430, 389, 52, 12, IMG_HOUSEHOLD, {}, 'Ergonomic long-handle scrubbing brush paired with rubber-lip dustpan for quick sweeping.'],
  ['Microfibre Spin Mop & Bucket System', 'cat-clean', 'Cleaning Tools', 'HomeEase KE', '1 Bucket + 2 Heads', '2.1kg', 1290, 1950, 1749, 34, 8, IMG_HOUSEHOLD, { f: true }, '360-degree hands-free wringing spin mop keeping tiled and terrazzo floors spotless.'],
  ['Soft-Grip Kitchen Sponges & Scourers (6-Pack)', 'cat-clean', 'Cleaning Tools', 'ScrubMax', '6-Pack', '160g', 95, 155, 139, 110, 24, IMG_HOUSEHOLD, {}, 'Dual-sided absorbent foam sponges with tough scouring backing for sufurias and pans.'],
  ['Velvex Premium Toilet Tissue (10-Roll Pack)', 'cat-clean', 'Paper Products', 'Chandaria', '10 Rolls (2-Ply)', '1.3kg', 320, 440, 409, 105, 22, IMG_HOUSEHOLD, { b: true, f: true }, 'Soft quilted 2-ply tissue rolls packed hygienic for homes, schools, and offices.'],
  ['Fay Kitchen Paper Towels (2 Jumbo Rolls)', 'cat-clean', 'Paper Products', 'Kim-Fay', '2 Jumbo Rolls', '580g', 210, 305, 285, 82, 18, IMG_HOUSEHOLD, {}, 'Highly absorbent perforated kitchen towels ideal for wiping spills and draining food.'],
  ['Air Wick Lavender Air Freshener Spray (300ml)', 'cat-clean', 'Air Fresheners', 'Reckitt KE', '300ml Spray', '340g', 240, 355, 329, 72, 16, IMG_HOUSEHOLD, {}, 'Odour-neutralising room mist releasing calm lavender freshness across living spaces.'],
  ['Antibacterial Liquid Handwash Pump (500ml)', 'cat-clean', 'Handwashing', 'Lifebuoy / Protex', '500ml Pump', '530g', 195, 285, 265, 90, 20, IMG_HOUSEHOLD, { b: true }, 'Foaming moisturising handwash pump suited for kitchen sinks, washrooms, and offices.'],

  // E. Baby & Children's Products (11)
  ['Pampers Active Baby Diapers Size 4 (44s)', 'cat-baby', 'Baby Diapers', 'Pampers', '44-Count Pack', '1.4kg', 1120, 1490, 1390, 62, 14, IMG_HOUSEHOLD, { b: true, f: true }, 'Leak-guard breathable baby diapers offering up to 12 hours of dry overnight comfort.'],
  ['Softcare Baby Diapers Size 3 (52s Value)', 'cat-baby', 'Baby Diapers', 'Softcare', '52-Count Pack', '1.5kg', 840, 1150, 1069, 74, 16, IMG_HOUSEHOLD, { b: true }, 'Affordable cotton-soft absorbent baby diapers gentle on delicate newborn and toddler skin.'],
  ['Unscented Pure Water Baby Wipes (3 x 80s)', 'cat-baby', 'Baby Wipes', 'Huggies / Softcare', '240 Wipes Pack', '1.1kg', 460, 650, 599, 80, 18, IMG_HOUSEHOLD, { b: true }, 'Alcohol-free thick wipes moisturised with purified water for gentle daily diaper changes.'],
  ['Johnson’s Soft Baby Lotion (300ml)', 'cat-baby', 'Baby Skincare', 'Johnson’s', '300ml Bottle', '320g', 340, 480, 449, 64, 14, IMG_HOUSEHOLD, {}, 'Hypoallergenic mild baby lotion keeping delicate skin hydrated and soft after baths.'],
  ['Cussons Baby Mild & Gentle Soap (4-Pack)', 'cat-baby', 'Baby Bath', 'Cussons Baby', '4 x 75g Bars', '300g', 220, 315, 290, 72, 16, IMG_HOUSEHOLD, {}, 'Dermatologist-tested gentle bar soap formulated with chamomile extract for babies.'],
  ['Tear-Free Baby Shampoo & Wash (250ml)', 'cat-baby', 'Baby Bath', 'Johnson’s', '250ml Bottle', '275g', 295, 425, 395, 58, 12, IMG_HOUSEHOLD, {}, 'No-more-tears mild hair and body cleanser suitable for daily newborn bath time.'],
  ['BPA-Free Anti-Colic Feeding Bottles (2-Pack)', 'cat-baby', 'Feeding', 'BabyCare KE', '2 x 260ml Bottles', '280g', 520, 780, 719, 46, 10, IMG_HOUSEHOLD, { n: true }, 'Ergonomic wide-neck feeding bottles with slow-flow silicone teats and leakproof caps.'],
  ['100% Cotton Newborn Romper Set (5-Piece)', 'cat-baby', 'Baby Clothing', 'TinySteps KE', '5-Piece (0–12 mo)', '420g', 950, 1450, 1299, 38, 8, IMG_UNIFORMS, { n: true }, 'Breathable snap-button soft cotton bodysuits designed for comfort in warm and cool days.'],
  ['Plush Fleece Baby Receiving Blanket', 'cat-baby', 'Baby Bedding', 'TinySteps KE', '1 Blanket (100x120cm)', '520g', 620, 950, 869, 44, 10, IMG_FURNITURE, {}, 'Ultra-soft warm baby fleece wrap ideal for naps, travel strollers, and gifting.'],
  ['Wooden Alphabet & Number Educational Puzzle', 'cat-baby', 'Toys', 'KidSmart KE', '2-Board Set', '650g', 540, 850, 779, 42, 10, IMG_BOOKS, { n: true }, 'Smooth rounded wooden learning blocks supporting early literacy and counting at home.'],
  ['Leakproof Insulated School Lunchbox & Spoon', 'cat-baby', 'School Lunchboxes', 'KiddoPack KE', '3-Compartment Box', '410g', 480, 750, 679, 78, 16, IMG_BOOKS, { b: true, f: true }, 'BPA-free snap-lock bento school lunchbox keeping meals separated and fresh all day.'],

  // F. Back-to-School January 2027 Priority Additions (14)
  ['Ergonomic Padded Primary School Backpack', 'cat-uniforms', 'School Bags', 'CampusPack KE', '1 Bag (Water-Resistant)', '620g', 980, 1550, 1390, 64, 14, IMG_3D_ACCESSORIES, { b: true, f: true }, 'Lightweight padded-strap school bag with dual bottle pockets and spacious book compartments.'],
  ['Breathable Black School Sports Shoes (PE)', 'cat-uniforms', 'Sports Shoes', 'StrideKE', '1 Pair (EU 30–43)', '580g', 1120, 1790, 1590, 52, 12, IMG_3D_SPORTS, { b: true }, 'Flexible non-marking athletic trainers ideal for school games, PE classes, and running.'],
  ['White Ankle School Socks (5-Pair Value Pack)', 'cat-uniforms', 'School Socks', 'CampusPride KE', '5 Pairs (Cotton)', '280g', 280, 480, 429, 98, 20, IMG_UNIFORMS, { b: true }, 'Thick cushioned breathable school socks built to hold shape through frequent washing.'],
  ['Tailored Navy School Blazer / Rain Jacket', 'cat-uniforms', 'Outerwear', 'KenyaWear School', '1 Piece (Sizes 28–42)', '650g', 1480, 2350, 2090, 34, 8, IMG_UNIFORMS, {}, 'Smart durable school blazer option protecting students cleanly in cool or breezy weather.'],
  ['BIC Cristal Blue Ballpoint Pens (Box of 50)', 'cat-books', 'Stationery', 'BIC EA', '50-Pen Box', '360g', 490, 720, 669, 92, 20, IMG_BOOKS, { b: true }, 'Reliable smooth-writing blue pens box ideal for terms, offices, and exam prep.'],
  ['HB Graphite Pencils with Eraser (Pack of 12)', 'cat-books', 'Stationery', 'Faber / Nataraj Class', '12-Pencil Pack', '120g', 120, 195, 179, 120, 25, IMG_BOOKS, { b: true }, 'Break-resistant hexagonal writing pencils pre-sharpened for primary and drawing classes.'],
  ['Stainless Ruler, Erasers & Sharpener Trio', 'cat-books', 'Stationery', 'EduDesk KE', '5-Piece Kit', '140g', 145, 240, 215, 105, 22, IMG_BOOKS, {}, '30cm steel ruler paired with dust-free soft erasers and dual-hole metal sharpeners.'],
  ['Wax Crayons & Coloured Pencils Art Set', 'cat-books', 'Art Supplies', 'KidSmart KE', '24-Piece Art Kit', '260g', 240, 395, 359, 78, 16, IMG_BOOKS, { n: true }, 'Vibrant non-toxic wax crayons and shading pencils for CBC creative art projects.'],
  ['A4 Hardcover Drawing & Sketch Book (60pg)', 'cat-books', 'Art Supplies', 'Highland Paper KE', '1 Book (120gsm)', '420g', 195, 310, 279, 74, 16, IMG_BOOKS, {}, 'Thick bleed-resistant sketch pages bound cleanly for school art and technical drawing.'],
  ['Clear Expanding Document Files & Folders (10s)', 'cat-books', 'Files & Folders', 'EduDesk KE', '10-Pack (A4)', '450g', 340, 540, 489, 82, 18, IMG_AUTO_OFFICE, {}, 'Snap-button water-resistant A4 plastic envelopes keeping homework and certificates safe.'],
  ['Term 1 Complete Student Stationery Bundle', 'cat-books', 'Stationery Bundles', 'Highland Paper KE', '24-Piece Kit', '2.1kg', 1120, 1750, 1549, 48, 10, IMG_BOOKS, { f: true, b: true }, 'One-click pack: 8 A4 books, 10 pens, 6 pencils, geometry set, ruler, eraser & sharpener.'],
  ['Insulated 750ml Stainless School Water Bottle', 'cat-books', 'Water Bottles', 'ActiveKenya', '750ml Bottle', '320g', 490, 790, 699, 68, 15, IMG_WELLNESS, { b: true, f: true }, 'Double-wall leakproof drinking bottle keeping water cool across full school days.'],
  ['3-Piece School Lunchbox, Bottle & Bag Combo', 'cat-books', 'Back-to-School Combos', 'KiddoPack KE', '3-Piece Set', '980g', 1420, 2190, 1949, 42, 10, IMG_BOOKS, { f: true, n: true }, 'Matching lunch bag, leakproof 3-compartment bento box, and flip-top water bottle.'],
  ['Primary School Reading & Spelling Flashcards', 'cat-books', 'Learning Aids', 'Savanna Readers', '100-Card Set', '290g', 320, 520, 469, 54, 12, IMG_BOOKS, {}, 'Durable laminated English and Kiswahili phonics flashcards aiding early readers.'],

  // G. Electronics & Mobile Accessories Additions (11)
  ['Shockproof Clear Silicone Phone Cover', 'cat-accessories', 'Phone Covers', 'CaseShield KE', 'Universal / Popular Models', '65g', 180, 350, 299, 130, 25, IMG_3D_PHONES, { b: true }, 'Slim air-cushion bumper protective phone case guarding cameras and corners from drops.'],
  ['9H Tempered Glass Screen Protector (2-Pack)', 'cat-accessories', 'Screen Protectors', 'CaseShield KE', '2-Pack + Wipes', '55g', 160, 320, 269, 140, 28, IMG_3D_PHONES, { b: true }, 'Bubble-free scratch-resistant glass film keeping smartphone screens crystal clear.'],
  ['MicroSD Memory Card (128GB High-Speed)', 'cat-accessories', 'Storage', 'SanDisk Class', '128GB + Adapter', '25g', 950, 1550, 1390, 62, 14, IMG_3D_ACCESSORIES, { b: true }, 'Class 10 fast read/write memory card for phones, tablets, cameras, and dashcams.'],
  ['USB 3.2 Metal Flash Disk (64GB)', 'cat-accessories', 'Storage', 'Kingston / SanDisk Class', '64GB Keyring Drive', '30g', 520, 890, 790, 78, 16, IMG_3D_ACCESSORIES, { b: true }, 'Compact durable flash drive ideal for university assignments, cyber cafés, and backups.'],
  ['Portable Bluetooth Mini Speaker (Water-Resist)', 'cat-accessories', 'Audio', 'JBL / SoundWave Class', '1 Speaker', '360g', 1150, 1890, 1649, 48, 10, IMG_3D_ACCESSORIES, { t: true }, 'Punchy pocket wireless speaker with 10-hour battery life and clear speakerphone mic.'],
  ['Magnetic Adjustable Desk Phone Stand', 'cat-accessories', 'Mounts & Stands', 'TechLink KE', '1 Stand', '180g', 390, 690, 599, 64, 14, IMG_3D_ACCESSORIES, {}, 'Foldable aluminum phone holder ideal for video calls, study streams, and desk charging.'],
  ['Wireless Optical Mouse & Slim Keyboard Combo', 'cat-accessories', 'Computer Accessories', 'Logitech Class', '2-Piece Set', '590g', 1150, 1850, 1649, 46, 10, IMG_CYBER_CAFE, { b: true }, 'Quiet 2.4GHz cordless keyboard and mouse combo boosting home office and student comfort.'],
  ['20W USB-C Fast Wall Charger Adapter', 'cat-accessories', 'Chargers', 'VoltCore KE', '1 Adapter (UK 3-Pin)', '95g', 520, 950, 829, 88, 18, IMG_3D_CABLES, { b: true }, 'Certified 20W PD fast wall brick rapidly topping up Android phones and iPhones safely.'],
  ['3-in-1 Nylon Braided Charging Cable (1.5m)', 'cat-accessories', 'Cables', 'TechLink KE', 'USB-C / Micro / Lightning', '70g', 280, 520, 449, 110, 22, IMG_3D_CABLES, { b: true }, 'Universal tangle-free multi-device charging cable suited for families and travel kits.'],
  ['12W LED Energy-Saving Light Bulbs (4-Pack)', 'cat-energy', 'LED Bulbs', 'Philips / Osram Class', '4 Bulbs (B22/E27)', '290g', 420, 690, 619, 98, 20, IMG_ENERGY, { b: true }, 'Bright cool-white LED bulbs reducing monthly electricity usage up to 80%.'],
  ['Budget Dual-SIM 4G Android Smartphone (64GB)', 'cat-phones', 'Smartphones', 'Itel / Tecno Class', '1 Phone', '185g', 8600, 11900, 10790, 26, 6, IMG_3D_PHONES, { b: true }, 'Reliable everyday 4G Android handset with 5000mAh battery and clear HD screen. Eligible for Lipa Mdogo Mdogo.'],

  // H. Home, Kitchen & Living (18)
  ['Heavy-Duty Aluminium Sufuria Set (5-Piece)', 'cat-home', 'Cookware', 'Ramtons / Classic KE', '5 Nested Pots', '3.8kg', 2150, 3250, 2890, 38, 8, IMG_HOUSEHOLD, { b: true, f: true }, 'Classic thick-base Kenyan sufurias distributing heat evenly for ugali, rice, and stews.'],
  ['Melamine Unbreakable Dinnerware Set (16-Piece)', 'cat-home', 'Plates & Cups', 'TableJoy KE', 'Plates, Bowls & Mugs', '2.9kg', 1650, 2550, 2290, 36, 8, IMG_HOUSEHOLD, {}, 'Chip-resistant everyday family dinner set safe for indoor and outdoor serving.'],
  ['Stainless Steel Kitchen Knife Set (6-Piece)', 'cat-home', 'Utensils', 'ChefPro KE', '6-Piece Block Set', '1.1kg', 890, 1450, 1290, 48, 10, IMG_HOUSEHOLD, {}, 'Sharp ergonomic chef, utility, and paring knives with tidy countertop block.'],
  ['Bamboo Anti-Slip Chopping Board (Large)', 'cat-home', 'Utensils', 'GreenHome KE', '1 Board (38x28cm)', '820g', 420, 690, 619, 64, 14, IMG_HOUSEHOLD, {}, 'Thick eco-friendly bamboo cutting board gentle on knife blades with juice groove.'],
  ['Airtight Food Storage Containers (10-Piece)', 'cat-home', 'Storage', 'LockFresh KE', '10 Assorted Tubs', '1.4kg', 950, 1520, 1349, 54, 12, IMG_HOUSEHOLD, { b: true }, 'BPA-free snap-lid pantry jars keeping flour, rice, sugar, and leftovers dry and pest-free.'],
  ['Vacuum Stainless Thermos Flask (2L)', 'cat-home', 'Flasks', 'ThermosPro KE', '2L Pump Flask', '1.1kg', 1120, 1750, 1549, 46, 10, IMG_HOUSEHOLD, { b: true }, 'Double-walled insulated steel flask keeping tea or hot water steaming for up to 18 hours.'],
  ['1.8L Stainless Cordless Electric Kettle', 'cat-home', 'Small Appliances', 'Nunix / Ramtons Class', '1 Kettle', '1.1kg', 950, 1490, 1349, 60, 12, IMG_ELECTRONICS, { b: true, f: true }, 'Fast-boil automatic shut-off electric kettle ideal for homes, hostels, and offices.'],
  ['1.8L Automatic Rice Cooker & Steamer', 'cat-home', 'Small Appliances', 'Mika / Ramtons Class', '1 Cooker', '2.3kg', 2350, 3490, 3149, 32, 6, IMG_ELECTRONICS, { n: true }, 'Non-stick inner pot rice cooker with keep-warm mode and vegetable steaming basket.'],
  ['4-Burner Table-Top Gas Cooker (Auto-Ignite)', 'cat-home', 'Cooking Appliances', 'Roch / Ramtons Class', '1 Cooker', '6.4kg', 3450, 5150, 4649, 24, 5, IMG_ELECTRONICS, { f: true }, 'Stainless steel 4-burner LPG gas stove with strong cast pan supports and instant ignition.'],
  ['3-Tier Steel Kitchen & Pantry Storage Rack', 'cat-furniture', 'Home Organization', 'Savanna Living', '1 Rack (Wheeled)', '4.2kg', 1950, 2990, 2690, 28, 6, IMG_FURNITURE, {}, 'Sturdy breathable mesh rolling cart organising fruits, vegetables, spices, or toiletries.'],
  ['Perforated Plastic Laundry Basket (50L)', 'cat-home', 'Home Organization', 'Kenpoly Class', '1 Basket', '1.1kg', 480, 760, 679, 58, 12, IMG_HOUSEHOLD, {}, 'Durable vented family laundry hamper with comfortable reinforced carry handles.'],
  ['100% Cotton 6x6 Bedsheet & Pillowcase Set', 'cat-home', 'Bedding', 'SoftNest KE', '1 Sheet + 2 Cases', '1.3kg', 1450, 2250, 1990, 46, 10, IMG_FURNITURE, { b: true }, 'Breathable fade-resistant woven cotton bedsheet set for cool restful sleep.'],
  ['Heavy Warm Mink Fleece Blanket (King)', 'cat-home', 'Bedding', 'SoftNest KE', '1 Blanket (200x240cm)', '2.4kg', 1850, 2890, 2590, 36, 8, IMG_FURNITURE, { f: true }, 'Plush double-layer fleece blanket built for cold Nairobi, Nakuru, and highland nights.'],
  ['Hypoallergenic Hollow-Fibre Pillows (Pair)', 'cat-home', 'Bedding', 'SoftNest KE', '2 Pillows', '1.2kg', 780, 1250, 1099, 54, 12, IMG_FURNITURE, {}, 'Fluffy neck-supporting sleeping pillows encased in crisp breathable cotton covers.'],
  ['Blackout Eyelet Living Room Curtains (Pair)', 'cat-home', 'Curtains', 'HomeStyle KE', '2 Panels (1.5x2.4m)', '1.8kg', 1650, 2650, 2349, 34, 8, IMG_FURNITURE, { n: true }, 'Thick thermal-lined window drapes providing privacy, style, and daytime shade.'],
  ['4x6 High-Density Foam Mattress (6")', 'cat-furniture', 'Bedroom', 'Vitafoam / Superfoam Class', '1 Mattress', '11kg', 4900, 7450, 6790, 20, 4, IMG_FURNITURE, { f: true }, 'Supportive medium-firm student and guest foam mattress wrapped in quilted fabric. Eligible for Lipa Mdogo Mdogo.'],
  ['Stackable Heavy-Duty Plastic Chairs (4-Pack)', 'cat-furniture', 'Furniture', 'Kenpoly Class', '4 Chairs', '9.6kg', 2750, 4150, 3749, 30, 6, IMG_FURNITURE, { b: true }, 'Weatherproof armless patio and events chairs moulded for reliable daily seating.'],
  ['Ergonomic Mesh Study & Office Chair', 'cat-furniture', 'Office Furniture', 'Savanna Living', '1 Swivel Chair', '10.5kg', 6200, 9200, 8290, 18, 4, IMG_FURNITURE, { f: true, t: true }, 'Breathable lumbar-support mesh chair with adjustable height suited for remote work and study. Eligible for Lipa Mdogo Mdogo.'],

  // I. Energy & Practical Household Equipment (10)
  ['Portable Solar Home Lighting Kit (3 LED Bulbs)', 'cat-energy', 'Solar Lighting', 'SolarMax KE', 'Panel + Battery + 3 Bulbs', '2.1kg', 2350, 3550, 3190, 42, 8, IMG_ENERGY, { f: true, b: true }, 'Complete plug-and-play solar lighting system with phone charging USB port and bright bulbs.'],
  ['USB Rechargeable Camping & Emergency Lantern', 'cat-energy', 'Solar Lamps', 'VoltLite KE', '1 Lantern', '420g', 620, 990, 889, 68, 14, IMG_ENERGY, { b: true }, 'Long-run 360-degree LED lantern ideal for power outages, rural homes, and outdoor events.'],
  ['Heavy-Duty Aluminium Rechargeable Torch', 'cat-energy', 'Torches', 'VoltLite KE', '1 Torch + Cable', '340g', 540, 890, 789, 72, 16, IMG_ENERGY, {}, 'High-lumen zoomable spotlight torch with water-resistant casing and power-saving modes.'],
  ['100W Monocrystalline Rooftop Solar Panel', 'cat-energy', 'Solar Panels', 'SolarMax KE', '1 Panel (12V)', '7.4kg', 5900, 8450, 7690, 18, 4, IMG_ENERGY, { f: true }, 'High-efficiency tempered-glass solar module designed for Kenya backup lighting and DC setups. Eligible for Lipa Mdogo Mdogo.'],
  ['1000W Pure Sine Wave Power Inverter', 'cat-energy', 'Inverters & Backup', 'SolarMax KE', '12V to 230V AC', '3.6kg', 7800, 11400, 10290, 14, 3, IMG_ENERGY, { t: true }, 'Clean-power inverter protecting laptops, TVs, Wi-Fi routers, and lights during grid outages. Eligible for Lipa Mdogo Mdogo.'],
  ['Portable 300Wh Solar Power Station', 'cat-energy', 'Power Stations', 'EcoPower KE', '1 Battery Station', '4.1kg', 16900, 23900, 21490, 10, 2, IMG_ENERGY, { f: true, n: true }, 'Compact lithium power backup running laptops, routers, fans & lamps silently anywhere. Eligible for Lipa Mdogo Mdogo.'],
  ['Alkaline AA & AAA Batteries Combo (24-Pack)', 'cat-energy', 'Batteries', 'Duracell / Energizer Class', '12 AA + 12 AAA', '440g', 520, 820, 739, 86, 18, IMG_ENERGY, { b: true }, 'Leak-resistant long-life dry cells for remotes, clocks, torches, and wireless mice.'],
  ['Rechargeable 12" Oscillating Desk Fan', 'cat-energy', 'Fans', 'Nunix / Mika Class', '1 Fan (AC/DC)', '2.8kg', 2950, 4450, 3990, 28, 6, IMG_ENERGY, { t: true }, 'Quiet multi-speed cordless fan with built-in emergency LED night light and USB output.'],
  ['Individual-Switch 4-Way Surge Extension (3m)', 'cat-energy', 'Surge Protectors', 'VoltGuard KE', '1 Strip', '610g', 1150, 1850, 1649, 64, 14, IMG_3D_CABLES, { b: true }, 'Reliable voltage spike protection strip suited for refrigerators, TVs, and workstations.'],
  ['6000mAh Solar Clip-On Study Lamp', 'cat-energy', 'Solar Lamps', 'VoltLite KE', '1 Desk Lamp', '390g', 780, 1250, 1120, 56, 12, IMG_ENERGY, { n: true }, 'Eye-care dimmable rechargeable LED reading lamp suited for students and power cuts.'],

  // J. Fashion & Lifestyle (14)
  ['Men’s Breathable Cotton Polo Shirt (2-Pack)', 'cat-fashion', 'Men’s Clothing', 'Savanna Wear KE', '2-Pack (M–XXL)', '480g', 950, 1550, 1390, 54, 12, IMG_FASHION, { b: true }, 'Smart-casual soft pique cotton polo shirts tailored for warm Kenyan days and office Fridays.'],
  ['Men’s Classic Stretch Slim-Fit Jeans', 'cat-fashion', 'Men’s Clothing', 'Savanna Wear KE', '1 Pair (W30–W38)', '620g', 1180, 1890, 1690, 48, 10, IMG_FASHION, {}, 'Comfortable mid-weight indigo denim jeans with subtle stretch and reinforced stitching.'],
  ['Women’s Casual Printed Midi Dress', 'cat-fashion', 'Women’s Clothing', 'AfroChic KE', '1 Dress (S–XXL)', '360g', 1120, 1850, 1649, 44, 10, IMG_FASHION, { f: true, t: true }, 'Vibrant breathable cotton-blend East African inspired dress suited for office and weekend wear.'],
  ['Women’s Tailored High-Waist Office Blouse', 'cat-fashion', 'Women’s Clothing', 'AfroChic KE', '1 Blouse (S–XL)', '240g', 720, 1190, 1049, 52, 12, IMG_FASHION, {}, 'Crisp lightweight wrinkle-friendly blouse effortlessly pairing with skirts or trousers.'],
  ['Children’s Weekend Cotton Tee & Shorts Set', 'cat-fashion', 'Kids’ Clothing', 'TinySteps KE', '2-Piece Set (3–10 yrs)', '310g', 620, 990, 889, 56, 12, IMG_FASHION, {}, 'Play-ready soft breathable cotton outfit set washed for lasting bright colours.'],
  ['Minimalist White Everyday Sneakers (Unisex)', 'cat-fashion', 'Footwear', 'StrideKE', '1 Pair (EU 36–45)', '760g', 1550, 2490, 2190, 42, 10, IMG_FASHION, { b: true, f: true }, 'Clean wipe-easy faux-leather low-top sneakers with cushioned insoles for all-day comfort.'],
  ['Handcrafted Kenyan Leather Flat Sandals', 'cat-fashion', 'Footwear', 'Coastal Craft KE', '1 Pair (EU 36–44)', '420g', 850, 1390, 1249, 48, 10, IMG_FASHION, { n: true }, 'Durable stitched genuine leather open sandals crafted for sunny everyday walking.'],
  ['Structured Everyday Tote Handbag', 'cat-fashion', 'Handbags', 'AfroChic KE', '1 Bag + Inner Pouch', '680g', 1350, 2190, 1949, 36, 8, IMG_FASHION, { t: true }, 'Roomy zippered faux-leather work and travel tote comfortably fitting tablets and notebooks.'],
  ['Genuine Leather Bifold Wallet & Belt Gift Set', 'cat-fashion', 'Accessories', 'Coastal Craft KE', '2-Piece Box Set', '380g', 950, 1550, 1390, 46, 10, IMG_FASHION, { b: true }, 'Classic stitched leather wallet and reversible waist belt ideal for personal use or gifting.'],
  ['Classic Stainless Analog Wristwatch', 'cat-fashion', 'Watches', 'TempoKE', '1 Watch (Water-Resist)', '140g', 1250, 2050, 1849, 38, 8, IMG_FASHION, {}, 'Minimalist everyday dress watch with crisp luminous dial and durable mineral glass.'],
  ['Adjustable Cotton Baseball Cap (Unisex)', 'cat-fashion', 'Accessories', 'StrideKE', '1 Cap', '120g', 290, 490, 439, 74, 16, IMG_FASHION, {}, 'Lightweight sun-shielding twill cap with breathable eyelets and metal strap buckle.'],
  ['Gold-Tone Minimalist Stud & Hoop Set', 'cat-fashion', 'Jewelry', 'Savanna Glow KE', '6-Pair Set', '85g', 420, 690, 619, 58, 12, IMG_FASHION, {}, 'Hypoallergenic everyday lightweight earrings complementing office and festive outfits.'],
  ['Breathable Track Jacket & Joggers Set', 'cat-fashion', 'Sportswear', 'ActiveKenya', '2-Piece Suit (S–XXL)', '780g', 1850, 2950, 2649, 34, 8, IMG_FASHION, { t: true }, 'Moisture-wicking athletic tracksuit ideal for gym mornings, campus walks, and travel.'],
  ['Waterproof Hooded Commuter Raincoat', 'cat-fashion', 'Rainwear', 'WeatherSafe KE', '1 Coat (Adult)', '460g', 780, 1290, 1149, 62, 14, IMG_FASHION, { b: true }, 'Foldable seam-sealed hooded raincoat keeping commuters dry during rainy seasons.'],

  // K. Automotive & Business Essentials (12)
  ['Dashboard Suction Car Phone Holder', 'cat-auto-office', 'Car Accessories', 'AutoEase KE', '1 Mount (360°)', '210g', 420, 750, 669, 64, 14, IMG_AUTO_OFFICE, { b: true }, 'Strong locking suction mount keeping smartphones steady on rough Kenyan roads for maps.'],
  ['Car Wash Shampoo & Microfibre Cloth Kit', 'cat-auto-office', 'Car Care', 'AutoEase KE', '1L Wash + 3 Towels', '1.25kg', 690, 1150, 1020, 52, 12, IMG_AUTO_OFFICE, {}, 'pH-neutral foaming vehicle shampoo paired with scratch-free drying microfibre cloths.'],
  ['Foldable Boot Storage Organizer (3-Section)', 'cat-auto-office', 'Car Accessories', 'AutoEase KE', '1 Organizer', '890g', 950, 1550, 1390, 38, 8, IMG_AUTO_OFFICE, {}, 'Collapsible non-slip trunk caddy tidying shopping bags, tools, and roadside gear.'],
  ['Boda/Motorbike Rain Suit & Grip Gloves', 'cat-auto-office', 'Motorbike Gear', 'RiderSafe KE', '3-Piece Kit', '920g', 1290, 2050, 1849, 44, 10, IMG_AUTO_OFFICE, { b: true }, 'Heavy-duty waterproof jacket/trouser suit paired with anti-slip reflective riding gloves.'],
  ['High-Visibility Safety Reflective Vest (EN)', 'cat-auto-office', 'Safety Gear', 'RiderSafe KE', '1 Vest (Adult)', '140g', 220, 390, 349, 110, 24, IMG_AUTO_OFFICE, { b: true }, 'Bright neon-yellow reflective strip safety jacket essential for motorists, riders, and sites.'],
  ['46-Piece Compact Home & Car Hand Toolkit', 'cat-auto-office', 'Toolkits', 'ProFix KE', '1 Blow-Moulded Case', '2.1kg', 1450, 2350, 2090, 34, 8, IMG_AUTO_OFFICE, { f: true }, 'Chrome-vanadium ratchet, sockets, screwdriver bits, and hex keys for quick home or car fixes.'],
  ['A4 White Printing Paper 80gsm (5-Ream Box)', 'cat-auto-office', 'Office Paper', 'PaperOne / JK Class', '2,500 Sheets', '12.5kg', 2150, 2890, 2690, 55, 12, IMG_AUTO_OFFICE, { b: true, f: true }, 'Jam-free bright white multipurpose copy paper carton suited for cyber cafés, schools & offices.'],
  ['A4 White Printing Paper 80gsm (Single Ream)', 'cat-auto-office', 'Office Paper', 'PaperOne / JK Class', '500 Sheets', '2.5kg', 460, 620, 579, 120, 25, IMG_AUTO_OFFICE, { b: true }, 'Crisp high-opacity 80gsm ream delivering clean duplex laser and inkjet prints.'],
  ['Brown Packaging Tape Rolls (6-Pack)', 'cat-auto-office', 'Packaging', 'PackRight KE', '6 x 48mm x 100m', '960g', 520, 820, 739, 78, 16, IMG_AUTO_OFFICE, {}, 'Strong adhesive carton-sealing tape built for e-commerce fulfilment and moving boxes.'],
  ['Corrugated Shipping Cartons (10-Pack Medium)', 'cat-auto-office', 'Packaging', 'PackRight KE', '10 Boxes (40x30x30cm)', '4.2kg', 850, 1350, 1199, 44, 10, IMG_AUTO_OFFICE, {}, 'Double-wall sturdy kraft dispatch boxes protecting fragile online orders nationwide.'],
  ['All-Surface Office Desk & Screen Wipes (100s)', 'cat-auto-office', 'Office Cleaning', 'CleanHome KE', '1 Tub', '380g', 280, 450, 399, 68, 14, IMG_AUTO_OFFICE, {}, 'Anti-static lint-free cleaning wipes keeping keyboards, monitors, and counters hygienic.'],
  ['Heavy-Duty Stapler, Staples & Binder Clips Set', 'cat-auto-office', 'Office Stationery', 'EduDesk KE', '4-Piece Desk Kit', '460g', 440, 720, 649, 62, 14, IMG_AUTO_OFFICE, {}, 'Reliable steel desktop stapler with 2,000 staples, assorted binder clips, and highlighter.'],

  // L. Health, Wellness & Fitness Essentials (8) — Clearly distinguish ordinary goods vs regulated health items
  ['Compact Home & Car First-Aid Kit (42-Piece)', 'cat-wellness', 'First Aid', 'SafeCare KE', '1 Hard Case', '680g', 950, 1490, 1349, 48, 10, IMG_WELLNESS, { f: true, b: true }, 'Essential household and road safety kit with bandages, plasters, antiseptic wipes, and scissors. (Basic first-aid supplies; not a prescription medicine.)'],
  ['Digital Clinical Oral Thermometer (Fast-Read)', 'cat-wellness', 'Wellness Devices', 'SafeCare KE', '1 Unit', '75g', 290, 490, 439, 72, 16, IMG_WELLNESS, { b: true }, 'Memory-recall water-resistant digital body thermometer with fever alert tone. (Regulated health monitoring device.)'],
  ['Alcohol-Based Hand Sanitizer Gel (500ml Pump)', 'cat-wellness', 'Hygiene', 'Dettol / PureHand', '500ml Bottle', '480g', 295, 450, 409, 86, 18, IMG_WELLNESS, { b: true }, '70% alcohol quick-dry hand sanitising gel enriched with soothing aloe vera for homes & offices.'],
  ['Thick 10mm High-Density Exercise Mat + Strap', 'cat-wellness', 'Fitness', 'ActiveKenya', '1 Mat (183x61cm)', '1.1kg', 1050, 1690, 1490, 44, 10, IMG_WELLNESS, { n: true }, 'Joint-cushioning non-slip workout and stretching mat ideal for home fitness and recovery.'],
  ['Fabric Loop Resistance Bands (5-Level Set)', 'cat-wellness', 'Fitness', 'ActiveKenya', '5 Bands + Bag', '320g', 620, 1050, 939, 54, 12, IMG_WELLNESS, { t: true }, 'No-roll progressive strength bands supporting squats, mobility work, and physiotherapy exercises.'],
  ['Insulated 1L Stainless Sports Water Bottle', 'cat-wellness', 'Hydration', 'ActiveKenya', '1 Litre Bottle', '420g', 680, 1120, 999, 64, 14, IMG_WELLNESS, { b: true }, 'Sweat-free vacuum insulated flask keeping water chilled 24 hours during workouts or commutes.'],
  ['Soft Cotton Gym & Face Towel Trio', 'cat-wellness', 'Personal Hygiene', 'SoftNest KE', '3-Pack Towels', '560g', 540, 890, 799, 58, 12, IMG_WELLNESS, {}, 'Quick-dry absorbent 100% cotton workout and bath hand towels built for daily laundering.'],
  ['Digital Bathroom Body Weight Scale (Glass)', 'cat-wellness', 'Wellness Devices', 'ActiveKenya', '1 Scale (Max 180kg)', '1.5kg', 1120, 1790, 1590, 34, 8, IMG_WELLNESS, {}, 'Tempered glass step-on backlit digital scale supporting everyday family wellness tracking.'],
];
