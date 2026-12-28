import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BABY_IMAGES,
  BEAUTY_IMAGES,
  CLEANING_IMAGES,
  GROCERY_IMAGES,
  PRODUCE_IMAGES,
  resolveBabyImage,
  resolveBeautyImage,
  resolveCleaningImage,
  resolveGroceryImage,
  resolveProduceImage,
} from './groceryMedia';

test('resolveGroceryImage maps all 20 Category A grocery sub-types to dedicated Kenyan photos', () => {
  const cases: Array<[string, string, string, string]> = [
    ['cat-cereals-dry', 'Maize Flour', 'Jogoo Maize Meal (5kg Family Bale)', GROCERY_IMAGES.maizeFlour],
    ['cat-cereals-dry', 'Wheat Flour', 'Exe All-Purpose Wheat Flour (2kg)', GROCERY_IMAGES.wheatFlour],
    ['cat-cereals-dry', 'Rice', 'Mwea Pishori Aromatic Rice', GROCERY_IMAGES.rice],
    ['cat-cereals-dry', 'Sugar', 'Kabras Brown Table Sugar (2kg)', GROCERY_IMAGES.sugar],
    ['cat-cereals-dry', 'Cooking Oils', 'Elianto Pure Corn Cooking Oil (2L)', GROCERY_IMAGES.cookingOil],
    ['cat-cereals-dry', 'Salt & Seasoning', 'Kensalt Iodised Fine Table Salt (1kg)', GROCERY_IMAGES.salt],
    ['cat-cereals-dry', 'Beans & Pulses', 'Yellow Beans (Rosecoco Grade 1) 1kg', GROCERY_IMAGES.beans],
    ['cat-cereals-dry', 'Beans & Pulses', 'Ndengu Green Grams (1kg)', GROCERY_IMAGES.greenGrams],
    ['cat-cereals-dry', 'Beans & Pulses', 'Red Split Lentils (Kamande) 1kg', GROCERY_IMAGES.redLentils],
    ['cat-cereals-dry', 'Pasta', 'Santa Maria Spaghetti Pasta (400g x 3)', GROCERY_IMAGES.pasta],
    ['cat-cereals-dry', 'Breakfast Cereals', 'Weetabix Wholegrain Breakfast Cereal (450g)', GROCERY_IMAGES.breakfastCereals],
    ['cat-bev', 'Tea', 'Ketepa Pride Black Tea Bags (100s)', GROCERY_IMAGES.teaCoffee],
    ['cat-bev', 'Coffee', 'Dormans Instant Classic Coffee (100g)', GROCERY_IMAGES.teaCoffee],
    ['cat-dairy-eggs', 'Fresh Milk', 'Brookside Fresh Whole Milk', GROCERY_IMAGES.milkDairy],
    ['cat-bakery', 'Sliced Bread', 'Festive White Sliced Bread', GROCERY_IMAGES.bread],
    ['cat-snacks', 'Biscuits', 'Manji Digestive Wholemeal Biscuits (400g)', GROCERY_IMAGES.biscuits],
    ['cat-cereals-dry', 'Cooking Ingredients', 'Royco Mchuzi Mix Beef (200g)', GROCERY_IMAGES.cookingIngredients],
    ['cat-cereals-dry', 'Canned Foods', 'Canned Baked Beans in Tomato Sauce (400g)', GROCERY_IMAGES.cannedFoods],
    ['cat-snacks', 'Packaged Snacks', 'Tropical Heat Salted Potato Crisps (200g)', GROCERY_IMAGES.packagedSnacks],
    ['cat-bev', 'Water', 'Dasani Pure Drinking Water (1.5L x 6)', GROCERY_IMAGES.drinkingWater],
    ['cat-bev', 'Juices', 'Cold-Pressed Passion & Mango Juice', GROCERY_IMAGES.juicesBeverages],
  ];

  for (const [categoryId, subcategory, name, expected] of cases) {
    assert.equal(resolveGroceryImage({ categoryId, subcategory, name }), expected, `Failed for ${name}`);
  }
});

test('resolveGroceryImage maps Coca-Cola Zero Sugar to juicesBeverages, not table sugar', () => {
  assert.equal(
    resolveGroceryImage({
      categoryId: 'cat-bev',
      subcategory: 'Soft Drinks',
      name: 'Coca-Cola Zero Sugar Soda (2L)',
    }),
    GROCERY_IMAGES.juicesBeverages
  );
});

test('resolveGroceryImage ignores non-grocery departments', () => {
  assert.equal(
    resolveGroceryImage({
      categoryId: 'cat-laptops',
      subcategory: 'Study Laptops',
      name: 'Student Sugar-Free Laptop',
    }),
    null
  );
});

test('resolveProduceImage maps all 17 requested Category B fruits and vegetables to dedicated photos', () => {
  const cases: Array<[string, string, string]> = [
    ['Potatoes', 'Shangi Irish Potatoes (2kg Net)', PRODUCE_IMAGES.potatoes],
    ['Vegetables', 'Red Bulb Onions', PRODUCE_IMAGES.onions],
    ['Vegetables', 'Vine Ripened Red Tomatoes', PRODUCE_IMAGES.tomatoes],
    ['Root Vegetables', 'Organic Baby Carrots', PRODUCE_IMAGES.carrots],
    ['Vegetables', 'Fresh Green Cabbage (Medium Head)', PRODUCE_IMAGES.cabbages],
    ['Leafy Greens', 'Farm Fresh Sukuma Wiki', PRODUCE_IMAGES.sukumaWiki],
    ['Leafy Greens', 'Tender Baby Spinach Bundle', PRODUCE_IMAGES.spinach],
    ['Vegetables', 'Mixed Bell Peppers (Capsicum)', PRODUCE_IMAGES.capsicum],
    ['Vegetables', 'Crisp English Cucumbers (2-Pack)', PRODUCE_IMAGES.cucumbers],
    ['Fruits', 'Muranga Hass Avocados', PRODUCE_IMAGES.avocados],
    ['Fruits', 'Sweet Kisii Bananas', PRODUCE_IMAGES.bananas],
    ['Fruits', 'Apple Mangoes (Ngowe)', PRODUCE_IMAGES.mangoes],
    ['Citrus Fruits', 'Fresh Valencia Oranges', PRODUCE_IMAGES.oranges],
    ['Fruits', 'Fresh Red Gala Apples (1kg)', PRODUCE_IMAGES.apples],
    ['Fruits', 'Whole Sweet Watermelon (~4kg)', PRODUCE_IMAGES.watermelons],
    ['Citrus Fruits', 'Fresh Seeded Lemons (500g Net)', PRODUCE_IMAGES.lemons],
    ['Seasonal Fruits', 'Ripe Red Pawpaw (Papaya)', PRODUCE_IMAGES.seasonalFruits],
    ['Fruits', 'Red Globe Seeded Grapes', PRODUCE_IMAGES.seasonalFruits],
  ];

  for (const [subcategory, name, expected] of cases) {
    assert.equal(
      resolveProduceImage({ categoryId: 'cat-produce', subcategory, name }),
      expected,
      `Failed for ${name}`
    );
    assert.equal(
      resolveGroceryImage({ categoryId: 'cat-produce', subcategory, name }),
      expected,
      `Failed via resolveGroceryImage for ${name}`
    );
  }
});

test('resolveBeautyImage maps all Category C personal care & beauty items including hand wash', () => {
  const cases: Array<[string, string, string]> = [
    ['Hand Wash', 'Amber Botanical Liquid Hand Wash', CLEANING_IMAGES.dishHandwash],
    ['Oral Care', 'Colgate Total Clean Toothpaste', BEAUTY_IMAGES.oralCare],
    ['Oral Care', 'Colgate Charcoal Toothbrush Trio (Medium)', BEAUTY_IMAGES.oralCare],
    ['Body Lotion', 'Shea & Avocado Body Lotion', BEAUTY_IMAGES.lotionsJelly],
    ['Skincare', 'Vaseline Blue Seal Petroleum Jelly (250ml)', BEAUTY_IMAGES.lotionsJelly],
    ['Body Oils', 'Bio-Oil Multi-Use Skincare Oil (125ml)', BEAUTY_IMAGES.lotionsJelly],
    ['Hair Care', 'TCB Naturals Hair Food & Sheen Oil (250g)', BEAUTY_IMAGES.haircare],
    ['Hair Care', 'Garnier Fructis Moisturising Shampoo (400ml)', BEAUTY_IMAGES.haircare],
    ['Hair Care', 'Cantu Shea Butter Leave-In Conditioner (453g)', BEAUTY_IMAGES.haircare],
    ['Bath', 'Geisha Aloe & Honey Bathing Soap (6-Pack)', BEAUTY_IMAGES.bathingSoaps],
    ['Bath', 'Dettol Antiseptic Original Soap (4-Pack)', BEAUTY_IMAGES.bathingSoaps],
    ['Skincare', 'Simple Micellar Gentle Facial Cleanser (150ml)', BEAUTY_IMAGES.skincareSunscreen],
    ['Skincare', 'SPF 50+ Broad Spectrum Sunscreen Lotion (100ml)', BEAUTY_IMAGES.skincareSunscreen],
    ['Skincare', 'Rosewater & Vitamin C Glowing Serum (30ml)', BEAUTY_IMAGES.skincareSunscreen],
    ['Deodorant', 'Rexona 48h MotionSense Roll-On (50ml)', BEAUTY_IMAGES.deodorantPerfume],
    ['Fragrance', 'Everyday Eau de Toilette Body Mist (200ml)', BEAUTY_IMAGES.deodorantPerfume],
    ['Feminine Care', 'Always Ultra Sanitary Pads (16s Twin Pack)', BEAUTY_IMAGES.sanitaryPads],
    ['Feminine Care', 'Kotex Natural Cotton Liners (32-Pack)', BEAUTY_IMAGES.sanitaryPads],
    ['Makeup', 'Matte Lip Gloss & Compact Powder Starter Duo', BEAUTY_IMAGES.makeupKit],
  ];

  for (const [subcategory, name, expected] of cases) {
    assert.equal(resolveBeautyImage({ categoryId: 'cat-beauty', subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveGroceryImage({ categoryId: 'cat-beauty', subcategory, name }), expected, `Failed via router for ${name}`);
  }
});

test('resolveCleaningImage maps Category D household cleaning items and leaves dog food untouched', () => {
  const cases: Array<[string, string, string | null]> = [
    ['Surface Care', 'Botanical Multi-Surface Spray', CLEANING_IMAGES.bleachDisinfectant],
    ['Disinfectants', 'Jik Regular Household Bleach (750ml)', CLEANING_IMAGES.bleachDisinfectant],
    ['Disinfectants', 'Dettol Surface Disinfectant Pine (500ml)', CLEANING_IMAGES.bleachDisinfectant],
    ['Toilet Care', 'Harpic Power Plus Toilet Cleaner (500ml)', CLEANING_IMAGES.bleachDisinfectant],
    ['Laundry', 'Omo Fast Action Washing Powder (2kg)', CLEANING_IMAGES.laundryDetergent],
    ['Laundry', 'Ariel Automatic Liquid Detergent (1.5L)', CLEANING_IMAGES.laundryDetergent],
    ['Laundry', 'Downy Fresh Fabric Softener (800ml)', CLEANING_IMAGES.laundryDetergent],
    ['Dishwashing', 'Sunlight Lemon Dishwashing Liquid (750ml)', CLEANING_IMAGES.dishHandwash],
    ['Handwashing', 'Antibacterial Liquid Handwash Pump (500ml)', CLEANING_IMAGES.dishHandwash],
    ['Paper Goods', 'Velvex Premium Toilet Tissue (10-Roll Pack)', CLEANING_IMAGES.tissuePaper],
    ['Paper Goods', 'Fay Kitchen Paper Towels (2 Jumbo Rolls)', CLEANING_IMAGES.tissuePaper],
    ['Waste & Odour', 'Heavy-Duty Black Garbage Bags (30 Rolls/Pack)', CLEANING_IMAGES.bagsFreshener],
    ['Air Care', 'Air Wick Lavender Air Freshener Spray (300ml)', CLEANING_IMAGES.bagsFreshener],
    ['Tools', 'Hard-Bristle Floor Scrub Brush & Dustpan', CLEANING_IMAGES.mopsBrushes],
    ['Tools', 'Microfibre Spin Mop & Bucket System', CLEANING_IMAGES.mopsBrushes],
    ['Tools', 'Soft-Grip Kitchen Sponges & Scourers (6-Pack)', CLEANING_IMAGES.mopsBrushes],
    ['Pet Care', 'Complete Beef & Grain Dog Food', null],
  ];

  for (const [subcategory, name, expected] of cases) {
    assert.equal(resolveCleaningImage({ categoryId: 'cat-clean', subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveGroceryImage({ categoryId: 'cat-clean', subcategory, name }), expected, `Failed via router for ${name}`);
  }
});

test('resolveBabyImage maps all Category E baby and children items including cereal fallback', () => {
  const cases: Array<[string, string, string]> = [
    ['Diapers', 'SoftCare Gentle Baby Diapers (Size 3)', BABY_IMAGES.diapersWipes],
    ['Diapers', 'Pampers Active Baby Diapers Size 4 (44s)', BABY_IMAGES.diapersWipes],
    ['Wipes', 'Unscented Pure Water Baby Wipes (3 x 80s)', BABY_IMAGES.diapersWipes],
    ['Bath & Body', 'Johnson’s Soft Baby Lotion (300ml)', BABY_IMAGES.lotionBath],
    ['Bath & Body', 'Cussons Baby Mild & Gentle Soap (4-Pack)', BABY_IMAGES.lotionBath],
    ['Bath & Body', 'Tear-Free Baby Shampoo & Wash (250ml)', BABY_IMAGES.lotionBath],
    ['Feeding', 'BPA-Free Anti-Colic Feeding Bottles (2-Pack)', BABY_IMAGES.feedingBottles],
    ['Baby Food', 'Organic Oat & Banana Baby Cereal', GROCERY_IMAGES.breakfastCereals],
    ['Clothing', '100% Cotton Newborn Romper Set (5-Piece)', BABY_IMAGES.clothingRompers],
    ['Nursery', 'Plush Fleece Baby Receiving Blanket', BABY_IMAGES.fleeceBlanket],
    ['Toys', 'Wooden Alphabet & Number Educational Puzzle', BABY_IMAGES.educationalToys],
    ['School', 'Leakproof Insulated School Lunchbox & Spoon', BABY_IMAGES.schoolLunchbox],
  ];

  for (const [subcategory, name, expected] of cases) {
    assert.equal(resolveBabyImage({ categoryId: 'cat-baby', subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveGroceryImage({ categoryId: 'cat-baby', subcategory, name }), expected, `Failed via router for ${name}`);
  }
});

