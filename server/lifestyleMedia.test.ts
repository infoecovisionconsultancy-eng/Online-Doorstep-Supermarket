import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTO_OFFICE_IMAGES,
  ENERGY_IMAGES,
  FASHION_IMAGES,
  HOME_IMAGES,
  WELLNESS_IMAGES,
  resolveAutoOfficeImage,
  resolveEnergyImage,
  resolveFashionImage,
  resolveHomeLivingImage,
  resolveLifestyleImage,
  resolveWellnessImage,
} from './lifestyleMedia';
import { resolveGroceryImage } from './groceryMedia';

test('resolveHomeLivingImage maps Section H home, kitchen, appliance, and bedding items accurately', () => {
  const cases: Array<[string, string, string, string | null]> = [
    ['cat-home', 'Cookware', 'Heavy-Duty Aluminium Sufuria Set (5-Piece)', HOME_IMAGES.sufuriasCookware],
    ['cat-home', 'Plates & Cups', 'Melamine Unbreakable Dinnerware Set (16-Piece)', HOME_IMAGES.platesCups],
    ['cat-home', 'Utensils', 'Stainless Steel Kitchen Knife Set (6-Piece)', HOME_IMAGES.knivesBoard],
    ['cat-home', 'Utensils', 'Bamboo Anti-Slip Chopping Board (Large)', HOME_IMAGES.knivesBoard],
    ['cat-home', 'Kitchen Storage', 'Airtight Glass Food Storage Set', HOME_IMAGES.foodContainers],
    ['cat-home', 'Storage', 'Airtight Food Storage Containers (10-Piece)', HOME_IMAGES.foodContainers],
    ['cat-home', 'Drinkware', 'Stainless Steel Insulated Flask', HOME_IMAGES.thermosFlasks],
    ['cat-home', 'Flasks', 'Vacuum Stainless Thermos Flask (2L)', HOME_IMAGES.thermosFlasks],
    ['cat-home', 'Small Appliances', '1.8L Stainless Cordless Electric Kettle', HOME_IMAGES.electricKettle],
    ['cat-home', 'Small Appliances', '1.8L Automatic Rice Cooker & Steamer', HOME_IMAGES.riceCooker],
    ['cat-home', 'Cooking Appliances', '4-Burner Table-Top Gas Cooker (Auto-Ignite)', HOME_IMAGES.gasCooker],
    ['cat-home', 'Home Organization', 'Perforated Plastic Laundry Basket (50L)', HOME_IMAGES.laundryBasket],
    ['cat-home', 'Bedding', '100% Cotton 6x6 Bedsheet & Pillowcase Set', HOME_IMAGES.bedsheetsPillows],
    ['cat-home', 'Bedding', 'Hypoallergenic Hollow-Fibre Pillows (Pair)', HOME_IMAGES.bedsheetsPillows],
    ['cat-home', 'Bedding', 'Heavy Warm Mink Fleece Blanket (King)', HOME_IMAGES.minkBlanket],
    ['cat-home', 'Curtains', 'Blackout Eyelet Living Room Curtains (Pair)', HOME_IMAGES.curtains],
    ['cat-furniture', 'Home Organization', '3-Tier Steel Kitchen & Pantry Storage Rack', HOME_IMAGES.storageRack],
    ['cat-furniture', 'Bedroom', 'Executive Orthopaedic King Mattress (6x6)', HOME_IMAGES.mattress],
    ['cat-furniture', 'Bedroom', '4x6 High-Density Foam Mattress (6")', HOME_IMAGES.mattress],
    ['cat-furniture', 'Furniture', 'Stackable Heavy-Duty Plastic Chairs (4-Pack)', HOME_IMAGES.plasticChairs],
    ['cat-furniture', 'Living Room', 'Olive Velvet 3-Seater Sofa', null],
    ['cat-electronics', 'Kitchen Appliances', 'Heavy-Duty Countertop Blender (1200W)', HOME_IMAGES.blender],
    ['cat-electronics', 'Home Appliances', 'Hot, Cold & Normal Water Dispenser', HOME_IMAGES.waterDispenser],
    ['cat-electronics', 'Televisions', '55" 4K UHD Smart LED TV', null],
  ];

  for (const [categoryId, subcategory, name, expected] of cases) {
    assert.equal(resolveHomeLivingImage({ categoryId, subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveLifestyleImage({ categoryId, subcategory, name }), expected, `Failed via lifestyle router for ${name}`);
  }
});

test('resolveEnergyImage maps Section I energy, solar, power backup, and surge items accurately', () => {
  const cases: Array<[string, string, string, string | null]> = [
    ['cat-energy', 'LED Bulbs', '12W LED Energy-Saving Light Bulbs (4-Pack)', ENERGY_IMAGES.ledBulbs],
    ['cat-energy', 'Solar Lighting', 'Portable Solar Home Lighting Kit (3 LED Bulbs)', ENERGY_IMAGES.solarLampsKit],
    ['cat-energy', 'Solar Lamps', 'USB Rechargeable Camping & Emergency Lantern', ENERGY_IMAGES.solarLampsKit],
    ['cat-energy', 'Solar Lamps', '6000mAh Solar Clip-On Study Lamp', ENERGY_IMAGES.solarLampsKit],
    ['cat-energy', 'Torches', 'Heavy-Duty Aluminium Rechargeable Torch', ENERGY_IMAGES.torch],
    ['cat-energy', 'Solar Panels', '100W Monocrystalline Rooftop Solar Panel', ENERGY_IMAGES.solarPanel],
    ['cat-energy', 'Inverters & Backup', '1000W Pure Sine Wave Power Inverter', ENERGY_IMAGES.inverterBackup],
    ['cat-energy', 'Power Stations', 'Portable 300Wh Solar Power Station', ENERGY_IMAGES.inverterBackup],
    ['cat-energy', 'Batteries', 'Alkaline AA & AAA Batteries Combo (24-Pack)', ENERGY_IMAGES.batteries],
    ['cat-energy', 'Fans', 'Rechargeable 12" Oscillating Desk Fan', ENERGY_IMAGES.rechargeableFan],
    ['cat-energy', 'Surge Protectors', 'Individual-Switch 4-Way Surge Extension (3m)', ENERGY_IMAGES.surgeExtension],
    ['cat-cables', 'Surge Protectors', '6-Way Surge Protector Extension Strip (3m)', ENERGY_IMAGES.surgeExtension],
    ['cat-cables', 'Extension Cords', '3-Way Switched Power Extension Cable (2m)', ENERGY_IMAGES.surgeExtension],
    ['cat-cables', 'USB Power Cables', '100W Braided USB-C Fast Power Cable (2m)', null],
    ['cat-accessories', 'Power Banks', '20,000mAh Fast-Charge Power Bank (22.5W)', ENERGY_IMAGES.powerBank],
    ['cat-accessories', 'Audio', 'True Wireless Earbuds Pro (ANC)', null],
  ];

  for (const [categoryId, subcategory, name, expected] of cases) {
    assert.equal(resolveEnergyImage({ categoryId, subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveGroceryImage({ categoryId, subcategory, name }), expected, `Failed via main router for ${name}`);
  }
});

test('resolveFashionImage maps Section J fashion, footwear, accessories, and school shoes accurately', () => {
  const cases: Array<[string, string, string, string | null]> = [
    ['cat-fashion', 'Men’s Clothing', 'Men’s Breathable Cotton Polo Shirt (2-Pack)', FASHION_IMAGES.mensWear],
    ['cat-fashion', 'Men’s Clothing', 'Men’s Classic Stretch Slim-Fit Jeans', FASHION_IMAGES.mensWear],
    ['cat-fashion', 'Women’s Clothing', 'Women’s Casual Printed Midi Dress', FASHION_IMAGES.womensWear],
    ['cat-fashion', 'Women’s Clothing', 'Women’s Tailored High-Waist Office Blouse', FASHION_IMAGES.womensWear],
    ['cat-fashion', 'Kids’ Clothing', 'Children’s Weekend Cotton Tee & Shorts Set', FASHION_IMAGES.kidsWear],
    ['cat-fashion', 'Footwear', 'Minimalist White Everyday Sneakers (Unisex)', FASHION_IMAGES.sneakers],
    ['cat-fashion', 'Footwear', 'Handcrafted Kenyan Leather Flat Sandals', FASHION_IMAGES.sandals],
    ['cat-fashion', 'Handbags', 'Structured Everyday Tote Handbag', FASHION_IMAGES.handbag],
    ['cat-fashion', 'Accessories', 'Genuine Leather Bifold Wallet & Belt Gift Set', FASHION_IMAGES.walletBelt],
    ['cat-fashion', 'Watches', 'Classic Stainless Analog Wristwatch', FASHION_IMAGES.watch],
    ['cat-fashion', 'Accessories', 'Adjustable Cotton Baseball Cap (Unisex)', FASHION_IMAGES.cap],
    ['cat-fashion', 'Jewelry', 'Gold-Tone Minimalist Stud & Hoop Set', FASHION_IMAGES.jewelry],
    ['cat-fashion', 'Sportswear', 'Breathable Track Jacket & Joggers Set', FASHION_IMAGES.sportswear],
    ['cat-fashion', 'Rainwear', 'Waterproof Hooded Commuter Raincoat', FASHION_IMAGES.raincoat],
    ['cat-uniforms', 'School Shoes', 'Genuine Leather Lace-Up School Shoes', FASHION_IMAGES.schoolShoes],
    ['cat-uniforms', 'Shirts', 'Crisp White Cotton School Shirts (2-Pack)', null],
  ];

  for (const [categoryId, subcategory, name, expected] of cases) {
    assert.equal(resolveFashionImage({ categoryId, subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveGroceryImage({ categoryId, subcategory, name }), expected, `Failed via main router for ${name}`);
  }
});

test('resolveAutoOfficeImage maps all 12 Section K automotive and business items', () => {
  const cases: Array<[string, string, string]> = [
    ['Car Accessories', 'Dashboard Suction Car Phone Holder', AUTO_OFFICE_IMAGES.carPhoneHolder],
    ['Car Care', 'Car Wash Shampoo & Microfibre Cloth Kit', AUTO_OFFICE_IMAGES.carCleaningKit],
    ['Car Accessories', 'Foldable Boot Storage Organizer (3-Section)', AUTO_OFFICE_IMAGES.bootOrganizer],
    ['Motorbike Gear', 'Boda/Motorbike Rain Suit & Grip Gloves', AUTO_OFFICE_IMAGES.motorbikeGear],
    ['Safety Gear', 'High-Visibility Safety Reflective Vest (EN)', AUTO_OFFICE_IMAGES.reflectiveVest],
    ['Toolkits', '46-Piece Compact Home & Car Hand Toolkit', AUTO_OFFICE_IMAGES.handToolkit],
    ['Office Paper', 'A4 White Printing Paper 80gsm (5-Ream Box)', AUTO_OFFICE_IMAGES.printingPaper],
    ['Office Paper', 'A4 White Printing Paper 80gsm (Single Ream)', AUTO_OFFICE_IMAGES.printingPaper],
    ['Packaging', 'Brown Packaging Tape Rolls (6-Pack)', AUTO_OFFICE_IMAGES.packagingTape],
    ['Packaging', 'Corrugated Shipping Cartons (10-Pack Medium)', AUTO_OFFICE_IMAGES.shippingCartons],
    ['Office Cleaning', 'All-Surface Office Desk & Screen Wipes (100s)', AUTO_OFFICE_IMAGES.officeWipes],
    ['Office Stationery', 'Heavy-Duty Stapler, Staples & Binder Clips Set', AUTO_OFFICE_IMAGES.officeStationery],
  ];

  for (const [subcategory, name, expected] of cases) {
    assert.equal(resolveAutoOfficeImage({ categoryId: 'cat-auto-office', subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveGroceryImage({ categoryId: 'cat-auto-office', subcategory, name }), expected, `Failed via main router for ${name}`);
  }
});

test('resolveWellnessImage maps all 8 Section L health, wellness, and fitness items', () => {
  const cases: Array<[string, string, string]> = [
    ['First Aid', 'Compact Home & Car First-Aid Kit (42-Piece)', WELLNESS_IMAGES.firstAidKit],
    ['Wellness Devices', 'Digital Clinical Oral Thermometer (Fast-Read)', WELLNESS_IMAGES.thermometer],
    ['Hygiene', 'Alcohol-Based Hand Sanitizer Gel (500ml Pump)', WELLNESS_IMAGES.handSanitizer],
    ['Fitness', 'Thick 10mm High-Density Exercise Mat + Strap', WELLNESS_IMAGES.exerciseMat],
    ['Fitness', 'Fabric Loop Resistance Bands (5-Level Set)', WELLNESS_IMAGES.resistanceBands],
    ['Hydration', 'Insulated 1L Stainless Sports Water Bottle', WELLNESS_IMAGES.waterBottle],
    ['Personal Hygiene', 'Soft Cotton Gym & Face Towel Trio', WELLNESS_IMAGES.cottonTowels],
    ['Wellness Devices', 'Digital Bathroom Body Weight Scale (Glass)', WELLNESS_IMAGES.bodyScale],
  ];

  for (const [subcategory, name, expected] of cases) {
    assert.equal(resolveWellnessImage({ categoryId: 'cat-wellness', subcategory, name }), expected, `Failed for ${name}`);
    assert.equal(resolveGroceryImage({ categoryId: 'cat-wellness', subcategory, name }), expected, `Failed via main router for ${name}`);
  }
});

