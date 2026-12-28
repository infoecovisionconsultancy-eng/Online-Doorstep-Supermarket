/**
 * Dedicated Kenyan grocery studio photography for Category A (Groceries & Food Essentials).
 * Maps each product by subcategory/name to its own high-resolution photo without overwriting
 * any custom admin-uploaded images during store migration.
 */
import { resolveLifestyleImage } from './lifestyleMedia';

export const GROCERY_IMAGES = {
  maizeFlour: '/src/assets/images/grocery_maize_flour_1798444361214.jpg',
  wheatFlour: '/src/assets/images/grocery_wheat_flour_1798444361835.jpg',
  rice: '/src/assets/images/grocery_kenya_rice_1798444362231.jpg',
  sugar: '/src/assets/images/grocery_brown_sugar_1798444363341.jpg',
  cookingOil: '/src/assets/images/grocery_cooking_oil_1798444362417.jpg',
  salt: '/src/assets/images/grocery_table_salt_1798444362904.jpg',
  beans: '/src/assets/images/grocery_beans_rosecoco_1798444362315.jpg',
  greenGrams: '/src/assets/images/grocery_green_grams_1798444374179.jpg',
  redLentils: '/src/assets/images/grocery_red_lentils_1798444374613.jpg',
  pasta: '/src/assets/images/grocery_pasta_spaghetti_1798444374591.jpg',
  breakfastCereals: '/src/assets/images/grocery_breakfast_cereals_1798444375941.jpg',
  teaCoffee: '/src/assets/images/grocery_tea_coffee_1798444376949.jpg',
  milkDairy: '/src/assets/images/grocery_milk_dairy_1798444376484.jpg',
  bread: '/src/assets/images/grocery_sliced_bread_1798444376504.jpg',
  biscuits: '/src/assets/images/grocery_biscuits_pack_1798444390736.jpg',
  cookingIngredients: '/src/assets/images/grocery_cooking_spices_1798444390723.jpg',
  cannedFoods: '/src/assets/images/grocery_canned_foods_1798444392294.jpg',
  packagedSnacks: '/src/assets/images/grocery_packaged_snacks_1798444391639.jpg',
  drinkingWater: '/src/assets/images/grocery_drinking_water_1798444392171.jpg',
  juicesBeverages: '/src/assets/images/grocery_juices_beverages_1798444394821.jpg',
} as const;

export const PRODUCE_IMAGES = {
  potatoes: '/src/assets/images/produce_potatoes_1798444602853.jpg',
  onions: '/src/assets/images/produce_onions_1798444602778.jpg',
  tomatoes: '/src/assets/images/produce_tomatoes_1798444602734.jpg',
  carrots: '/src/assets/images/produce_carrots_1798444603603.jpg',
  cabbages: '/src/assets/images/produce_cabbages_1798444603654.jpg',
  sukumaWiki: '/src/assets/images/produce_sukuma_wiki_1798444604944.jpg',
  spinach: '/src/assets/images/produce_spinach_1798444617630.jpg',
  capsicum: '/src/assets/images/produce_capsicum_1798444617333.jpg',
  cucumbers: '/src/assets/images/produce_cucumbers_1798444618225.jpg',
  avocados: '/src/assets/images/produce_avocados_1798444618212.jpg',
  bananas: '/src/assets/images/produce_bananas_1798444619032.jpg',
  mangoes: '/src/assets/images/produce_mangoes_1798444618753.jpg',
  oranges: '/src/assets/images/produce_oranges_1798444632689.jpg',
  apples: '/src/assets/images/produce_apples_1798444632224.jpg',
  watermelons: '/src/assets/images/produce_watermelons_1798444632970.jpg',
  lemons: '/src/assets/images/produce_lemons_1798444632677.jpg',
  seasonalFruits: '/src/assets/images/produce_seasonal_fruits_1798444632500.jpg',
} as const;

export const BEAUTY_IMAGES = {
  lotionsJelly: '/src/assets/images/beauty_lotions_jelly_1798444771365.jpg',
  haircare: '/src/assets/images/beauty_haircare_1798444772637.jpg',
  bathingSoaps: '/src/assets/images/beauty_bathing_soaps_1798444772534.jpg',
  skincareSunscreen: '/src/assets/images/beauty_skincare_sunscreen_1798444773399.jpg',
  deodorantPerfume: '/src/assets/images/beauty_deodorant_perfume_1798444772365.jpg',
  oralCare: '/src/assets/images/beauty_oral_care_1798444773287.jpg',
  sanitaryPads: '/src/assets/images/beauty_sanitary_pads_1798444772605.jpg',
  makeupKit: '/src/assets/images/beauty_makeup_kit_1798444786044.jpg',
} as const;

export const CLEANING_IMAGES = {
  laundryDetergent: '/src/assets/images/clean_laundry_detergent_1798444787211.jpg',
  dishHandwash: '/src/assets/images/clean_dish_handwash_1798444786599.jpg',
  bleachDisinfectant: '/src/assets/images/clean_bleach_disinfectant_1798444786742.jpg',
  mopsBrushes: '/src/assets/images/clean_mops_brushes_1798444787258.jpg',
  tissuePaper: '/src/assets/images/clean_tissue_paper_1798444787169.jpg',
  bagsFreshener: '/src/assets/images/clean_bags_freshener_1798444787908.jpg',
} as const;

export const BABY_IMAGES = {
  diapersWipes: '/src/assets/images/baby_diapers_wipes_1798444823955.jpg',
  lotionBath: '/src/assets/images/baby_lotion_bath_1798444824045.jpg',
  feedingBottles: '/src/assets/images/baby_feeding_bottles_1798444825737.jpg',
  clothingRompers: '/src/assets/images/baby_clothing_rompers_1798444825798.jpg',
  fleeceBlanket: '/src/assets/images/baby_fleece_blanket_1798444825618.jpg',
  educationalToys: '/src/assets/images/baby_educational_toys_1798444826587.jpg',
  schoolLunchbox: '/src/assets/images/kids_school_lunchbox_1798444826515.jpg',
} as const;

export const LEGACY_GENERIC_GROCERY_IMAGES = new Set([
  '/src/assets/images/cat_pantry_grains_1797751075599.jpg',
  '/src/assets/images/cat_dairy_bakery_1797751075199.jpg',
  '/src/assets/images/cat_meat_beverages_1797751077143.jpg',
  '/src/assets/images/cat_fresh_produce_1797751074930.jpg',
  '/src/assets/images/cat_household_care_1797751076525.jpg',
]);

/** Extra legacy aisle thumbnails used specifically by older seeded cat-baby items. */
export const LEGACY_GENERIC_BABY_IMAGES = new Set([
  '/src/assets/images/cat_household_care_1797751076525.jpg',
  '/src/assets/images/cat_pantry_grains_1797751075599.jpg',
  '/src/assets/images/cat_school_uniforms_1798022523622.jpg',
  '/src/assets/images/cat_furniture_home_1797756664486.jpg',
  '/src/assets/images/cat_books_textbooks_1798022525934.jpg',
]);

export function resolveProduceImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  if (input.categoryId !== 'cat-produce') return null;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  if (n.includes('potato') || sub.includes('potato')) return PRODUCE_IMAGES.potatoes;
  if (n.includes('onion')) return PRODUCE_IMAGES.onions;
  if (n.includes('tomato')) return PRODUCE_IMAGES.tomatoes;
  if (n.includes('carrot')) return PRODUCE_IMAGES.carrots;
  if (n.includes('cabbage')) return PRODUCE_IMAGES.cabbages;
  if (n.includes('sukuma') || n.includes('collard')) return PRODUCE_IMAGES.sukumaWiki;
  if (n.includes('spinach')) return PRODUCE_IMAGES.spinach;
  if (n.includes('capsicum') || n.includes('bell pepper')) return PRODUCE_IMAGES.capsicum;
  if (n.includes('cucumber')) return PRODUCE_IMAGES.cucumbers;
  if (n.includes('avocado')) return PRODUCE_IMAGES.avocados;
  if (n.includes('banana') || n.includes('matoke')) return PRODUCE_IMAGES.bananas;
  if (n.includes('mango')) return PRODUCE_IMAGES.mangoes;
  if (n.includes('orange')) return PRODUCE_IMAGES.oranges;
  if (n.includes('apple')) return PRODUCE_IMAGES.apples;
  if (n.includes('watermelon')) return PRODUCE_IMAGES.watermelons;
  if (n.includes('lemon')) return PRODUCE_IMAGES.lemons;
  if (
    sub.includes('seasonal') ||
    n.includes('pawpaw') ||
    n.includes('papaya') ||
    n.includes('grape') ||
    n.includes('pineapple') ||
    n.includes('passion')
  ) {
    return PRODUCE_IMAGES.seasonalFruits;
  }

  return null;
}

export function resolveBeautyImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  if (input.categoryId !== 'cat-beauty') return null;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  if (n.includes('hand wash') || n.includes('handwash')) return CLEANING_IMAGES.dishHandwash;
  if (n.includes('toothpaste') || n.includes('toothbrush') || sub.includes('oral')) return BEAUTY_IMAGES.oralCare;
  if (n.includes('sanitary') || n.includes('pad') || n.includes('liner') || sub.includes('feminine')) {
    return BEAUTY_IMAGES.sanitaryPads;
  }
  if (n.includes('lip gloss') || n.includes('compact powder') || n.includes('makeup') || sub.includes('makeup')) {
    return BEAUTY_IMAGES.makeupKit;
  }
  if (
    n.includes('roll-on') ||
    n.includes('deodorant') ||
    n.includes('body mist') ||
    n.includes('eau de toilette') ||
    n.includes('perfume')
  ) {
    return BEAUTY_IMAGES.deodorantPerfume;
  }
  if (
    n.includes('body lotion') ||
    n.includes('petroleum jelly') ||
    n.includes('body oil') ||
    n.includes('bio-oil') ||
    n.includes('skincare oil')
  ) {
    return BEAUTY_IMAGES.lotionsJelly;
  }
  if (
    n.includes('facial cleanser') ||
    n.includes('micellar') ||
    n.includes('sunscreen') ||
    n.includes('spf') ||
    n.includes('serum') ||
    n.includes('skincare')
  ) {
    return BEAUTY_IMAGES.skincareSunscreen;
  }
  if (n.includes('bathing soap') || n.includes('antiseptic original soap') || n.includes('soap')) {
    return BEAUTY_IMAGES.bathingSoaps;
  }
  if (
    n.includes('hair food') ||
    n.includes('sheen oil') ||
    n.includes('shampoo') ||
    n.includes('conditioner') ||
    n.includes('hair treatment')
  ) {
    return BEAUTY_IMAGES.haircare;
  }

  return null;
}

export function resolveCleaningImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  if (input.categoryId !== 'cat-clean') return null;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  // Leave pet food untouched
  if (n.includes('dog food') || n.includes('cat food') || sub.includes('pet')) return null;

  if (n.includes('dishwash') || n.includes('handwash') || n.includes('hand wash')) {
    return CLEANING_IMAGES.dishHandwash;
  }
  if (
    n.includes('washing powder') ||
    n.includes('liquid detergent') ||
    n.includes('fabric softener') ||
    sub.includes('laundry')
  ) {
    return CLEANING_IMAGES.laundryDetergent;
  }
  if (
    n.includes('bleach') ||
    n.includes('disinfectant') ||
    n.includes('toilet cleaner') ||
    n.includes('multi-surface')
  ) {
    return CLEANING_IMAGES.bleachDisinfectant;
  }
  if (
    n.includes('mop') ||
    n.includes('broom') ||
    n.includes('brush') ||
    n.includes('dustpan') ||
    n.includes('sponge') ||
    n.includes('scourer')
  ) {
    return CLEANING_IMAGES.mopsBrushes;
  }
  if (n.includes('tissue') || n.includes('paper towel') || n.includes('kitchen towel') || n.includes('facial')) {
    return CLEANING_IMAGES.tissuePaper;
  }
  if (n.includes('garbage bag') || n.includes('bin liner') || n.includes('air freshener')) {
    return CLEANING_IMAGES.bagsFreshener;
  }

  return null;
}

export function resolveBabyImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  if (input.categoryId !== 'cat-baby') return null;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  if (n.includes('diaper') || n.includes('wipe')) return BABY_IMAGES.diapersWipes;
  if (n.includes('baby cereal') || sub.includes('baby food')) return GROCERY_IMAGES.breakfastCereals;
  if (n.includes('lotion') || n.includes('soap') || n.includes('shampoo') || sub.includes('bath')) {
    return BABY_IMAGES.lotionBath;
  }
  if (n.includes('feeding bottle') || n.includes('anti-colic')) return BABY_IMAGES.feedingBottles;
  if (n.includes('romper') || n.includes('bodysuit') || n.includes('baby clothing')) return BABY_IMAGES.clothingRompers;
  if (n.includes('blanket')) return BABY_IMAGES.fleeceBlanket;
  if (n.includes('puzzle') || n.includes('educational toy') || n.includes('toy')) return BABY_IMAGES.educationalToys;
  if (n.includes('lunchbox') || n.includes('lunch box')) return BABY_IMAGES.schoolLunchbox;

  return null;
}

export function resolveGroceryImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  if (input.categoryId === 'cat-produce') return resolveProduceImage(input);
  if (input.categoryId === 'cat-beauty') return resolveBeautyImage(input);
  if (input.categoryId === 'cat-clean') return resolveCleaningImage(input);
  if (input.categoryId === 'cat-baby') return resolveBabyImage(input);

  const lifestyleImg = resolveLifestyleImage(input);
  if (lifestyleImg) return lifestyleImg;

  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();
  const cat = input.categoryId;

  // Guard strictly to grocery / beverage / dairy / bakery / snacks departments
  if (
    cat !== 'cat-cereals-dry' &&
    cat !== 'cat-bev' &&
    cat !== 'cat-dairy-eggs' &&
    cat !== 'cat-bakery' &&
    cat !== 'cat-snacks'
  ) {
    return null;
  }

  if (sub.includes('maize flour') || n.includes('maize meal') || n.includes('maize flour') || n.includes('unga')) {
    return GROCERY_IMAGES.maizeFlour;
  }
  if (sub.includes('wheat flour') || n.includes('wheat flour')) {
    return GROCERY_IMAGES.wheatFlour;
  }
  if (sub.includes('rice') || n.includes('rice')) {
    return GROCERY_IMAGES.rice;
  }
  if (sub.includes('sugar') || n.includes('sugar')) {
    // Coca-Cola Zero Sugar is a beverage, not table sugar
    if (cat === 'cat-bev' || n.includes('coca-cola') || n.includes('soda')) {
      return GROCERY_IMAGES.juicesBeverages;
    }
    return GROCERY_IMAGES.sugar;
  }
  if (sub.includes('cooking oil') || n.includes('cooking oil') || n.includes('olive oil')) {
    return GROCERY_IMAGES.cookingOil;
  }
  if (sub.includes('salt') || n.includes('table salt')) {
    return GROCERY_IMAGES.salt;
  }
  if (n.includes('green gram') || n.includes('ndengu')) {
    return GROCERY_IMAGES.greenGrams;
  }
  if (n.includes('lentil') || n.includes('kamande')) {
    return GROCERY_IMAGES.redLentils;
  }
  if (sub.includes('canned') || n.includes('canned') || n.includes('baked beans')) {
    return GROCERY_IMAGES.cannedFoods;
  }
  if (sub.includes('beans') || n.includes('kidney beans') || n.includes('yellow beans') || n.includes('rosecoco')) {
    return GROCERY_IMAGES.beans;
  }
  if (sub.includes('pasta') || n.includes('spaghetti') || n.includes('macaroni')) {
    return GROCERY_IMAGES.pasta;
  }
  if (sub.includes('breakfast cereal') || n.includes('oats') || n.includes('weetabix') || n.includes('cornflakes')) {
    return GROCERY_IMAGES.breakfastCereals;
  }
  if (sub.includes('tea') || sub.includes('coffee') || n.includes('tea') || n.includes('coffee') || n.includes('nescaf')) {
    return GROCERY_IMAGES.teaCoffee;
  }
  if (cat === 'cat-dairy-eggs' || sub.includes('milk') || sub.includes('yoghurt') || sub.includes('butter') || sub.includes('eggs')) {
    return GROCERY_IMAGES.milkDairy;
  }
  if (cat === 'cat-bakery' || sub.includes('bread') || sub.includes('pastr')) {
    return GROCERY_IMAGES.bread;
  }
  if (sub.includes('biscuit') || n.includes('biscuit')) {
    return GROCERY_IMAGES.biscuits;
  }
  if (sub.includes('cooking ingredient') || n.includes('royco') || n.includes('tomato sauce')) {
    return GROCERY_IMAGES.cookingIngredients;
  }
  if (sub.includes('packaged snack') || sub.includes('nuts') || n.includes('crisps') || n.includes('macadamia')) {
    return GROCERY_IMAGES.packagedSnacks;
  }
  if (sub.includes('water') || n.includes('mineral water') || n.includes('drinking water')) {
    return GROCERY_IMAGES.drinkingWater;
  }
  if (sub.includes('juice') || sub.includes('soft drink') || n.includes('juice') || n.includes('coca-cola') || n.includes('soda')) {
    return GROCERY_IMAGES.juicesBeverages;
  }

  return null;
}
