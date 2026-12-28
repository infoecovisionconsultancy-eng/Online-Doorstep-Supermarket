/**
 * Dedicated Kenyan supermarket studio photography for:
 * - Section H: Home, Kitchen & Living (cat-home, targeted cat-furniture & cat-electronics items)
 * - Section I: Energy & Practical Household Equipment (cat-energy, targeted cat-cables & cat-accessories items)
 * - Section J: Fashion & Lifestyle (cat-fashion, targeted cat-uniforms school shoes)
 * - Section K: Automotive & Business Essentials (cat-auto-office)
 * - Section L: Health, Wellness & Fitness Essentials (cat-wellness)
 *
 * Scoped legacy image sets guarantee idempotent store migration upgrades only old
 * generic aisle thumbnails and never overwrites custom admin-uploaded images.
 */

export const HOME_IMAGES = {
  sufuriasCookware: '/src/assets/images/home_sufurias_cookware_1798445116166.jpg',
  platesCups: '/src/assets/images/home_plates_cups_1798445116435.jpg',
  knivesBoard: '/src/assets/images/home_knives_board_1798445117681.jpg',
  foodContainers: '/src/assets/images/home_food_containers_1798445117784.jpg',
  thermosFlasks: '/src/assets/images/home_thermos_flasks_1798445118043.jpg',
  electricKettle: '/src/assets/images/home_electric_kettle_1798445119071.jpg',
  riceCooker: '/src/assets/images/home_rice_cooker_1798445118657.jpg',
  gasCooker: '/src/assets/images/home_gas_cooker_1798445119385.jpg',
  blender: '/src/assets/images/home_blender_1798445130282.jpg',
  waterDispenser: '/src/assets/images/home_water_dispenser_1798445130747.jpg',
  storageRack: '/src/assets/images/home_storage_rack_1798445131357.jpg',
  laundryBasket: '/src/assets/images/home_laundry_basket_1798445133800.jpg',
  bedsheetsPillows: '/src/assets/images/home_bedsheets_pillows_1798445134919.jpg',
  minkBlanket: '/src/assets/images/home_mink_blanket_1798445133098.jpg',
  curtains: '/src/assets/images/home_curtains_1798445133389.jpg',
  mattress: '/src/assets/images/home_mattress_1798445134874.jpg',
  plasticChairs: '/src/assets/images/home_plastic_chairs_1798445133485.jpg',
} as const;

export const ENERGY_IMAGES = {
  ledBulbs: '/src/assets/images/energy_led_bulbs_1798445147940.jpg',
  solarLampsKit: '/src/assets/images/energy_solar_lamps_kit_1798445148707.jpg',
  torch: '/src/assets/images/energy_torch_1798445148900.jpg',
  solarPanel: '/src/assets/images/energy_solar_panel_1798445148737.jpg',
  inverterBackup: '/src/assets/images/energy_inverter_backup_1798445150652.jpg',
  batteries: '/src/assets/images/energy_batteries_1798445165210.jpg',
  rechargeableFan: '/src/assets/images/energy_rechargeable_fan_1798445152065.jpg',
  surgeExtension: '/src/assets/images/energy_surge_extension_1798445151776.jpg',
  powerBank: '/src/assets/images/energy_power_bank_1798445167116.jpg',
} as const;

export const FASHION_IMAGES = {
  mensWear: '/src/assets/images/fashion_mens_wear_1798445182049.jpg',
  womensWear: '/src/assets/images/fashion_womens_wear_1798445181144.jpg',
  kidsWear: '/src/assets/images/fashion_kids_wear_1798445182108.jpg',
  sneakers: '/src/assets/images/fashion_sneakers_1798445182723.jpg',
  sandals: '/src/assets/images/fashion_sandals_1798445182982.jpg',
  schoolShoes: '/src/assets/images/fashion_school_shoes_1798445182915.jpg',
  handbag: '/src/assets/images/fashion_handbag_1798445183657.jpg',
  walletBelt: '/src/assets/images/fashion_wallet_belt_1798445195501.jpg',
  watch: '/src/assets/images/fashion_watch_1798445196419.jpg',
  cap: '/src/assets/images/fashion_cap_1798445196486.jpg',
  jewelry: '/src/assets/images/fashion_jewelry_1798445196826.jpg',
  sportswear: '/src/assets/images/fashion_sportswear_1798445198008.jpg',
  raincoat: '/src/assets/images/fashion_raincoat_1798445197209.jpg',
} as const;

export const AUTO_OFFICE_IMAGES = {
  carPhoneHolder: '/src/assets/images/auto_car_phone_holder_1798445375472.jpg',
  carCleaningKit: '/src/assets/images/auto_car_cleaning_kit_1798445376343.jpg',
  bootOrganizer: '/src/assets/images/auto_boot_organizer_1798445376311.jpg',
  motorbikeGear: '/src/assets/images/auto_motorbike_gear_1798445377014.jpg',
  reflectiveVest: '/src/assets/images/auto_reflective_vest_1798445376450.jpg',
  handToolkit: '/src/assets/images/auto_hand_toolkit_1798445377673.jpg',
  printingPaper: '/src/assets/images/auto_printing_paper_1798445377650.jpg',
  packagingTape: '/src/assets/images/auto_packaging_tape_1798445379071.jpg',
  shippingCartons: '/src/assets/images/auto_shipping_cartons_1798445378736.jpg',
  officeWipes: '/src/assets/images/auto_office_wipes_1798445379183.jpg',
  officeStationery: '/src/assets/images/auto_office_stationery_1798445378421.jpg',
} as const;

export const WELLNESS_IMAGES = {
  firstAidKit: '/src/assets/images/wellness_first_aid_kit_1798445392284.jpg',
  thermometer: '/src/assets/images/wellness_thermometer_1798445393452.jpg',
  handSanitizer: '/src/assets/images/wellness_hand_sanitizer_1798445394520.jpg',
  exerciseMat: '/src/assets/images/wellness_exercise_mat_1798445393698.jpg',
  resistanceBands: '/src/assets/images/wellness_resistance_bands_1798445394957.jpg',
  waterBottle: '/src/assets/images/wellness_water_bottle_1798445395131.jpg',
  cottonTowels: '/src/assets/images/wellness_cotton_towels_1798445395158.jpg',
  bodyScale: '/src/assets/images/wellness_body_scale_1798445395488.jpg',
} as const;

export const LEGACY_LIFESTYLE_IMAGES_BY_CAT: Record<string, Set<string>> = {
  'cat-home': new Set([
    '/src/assets/images/cat_household_care_1797751076525.jpg',
    '/src/assets/images/cat_3d_electronics_bundle_1797846858251.jpg',
    '/src/assets/images/cat_furniture_home_1797756664486.jpg',
  ]),
  'cat-furniture': new Set(['/src/assets/images/cat_furniture_home_1797756664486.jpg']),
  'cat-electronics': new Set(['/src/assets/images/cat_3d_electronics_bundle_1797846858251.jpg']),
  'cat-energy': new Set([
    '/src/assets/images/cat_energy_solar_1798443885638.jpg',
    '/src/assets/images/cat_3d_power_cables_1797848467375.jpg',
  ]),
  'cat-cables': new Set(['/src/assets/images/cat_3d_power_cables_1797848467375.jpg']),
  'cat-accessories': new Set(['/src/assets/images/cat_3d_accessories_1797846856253.jpg']),
  'cat-fashion': new Set(['/src/assets/images/cat_fashion_lifestyle_1798443885745.jpg']),
  'cat-uniforms': new Set(['/src/assets/images/cat_school_uniforms_1798022523622.jpg']),
  'cat-auto-office': new Set(['/src/assets/images/cat_auto_business_1798443885750.jpg']),
  'cat-wellness': new Set(['/src/assets/images/cat_health_wellness_1798443886546.jpg']),
};

export function isLegacyLifestyleImage(categoryId: string, imageUrl: string): boolean {
  return LEGACY_LIFESTYLE_IMAGES_BY_CAT[categoryId]?.has(imageUrl) ?? false;
}

export function resolveHomeLivingImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  const cat = input.categoryId;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  if (cat === 'cat-electronics') {
    if (n.includes('water dispenser')) return HOME_IMAGES.waterDispenser;
    if (n.includes('blender')) return HOME_IMAGES.blender;
    return null;
  }

  if (cat === 'cat-furniture') {
    if (n.includes('mattress')) return HOME_IMAGES.mattress;
    if (n.includes('plastic chair')) return HOME_IMAGES.plasticChairs;
    if (n.includes('storage rack')) return HOME_IMAGES.storageRack;
    return null;
  }

  if (cat !== 'cat-home') return null;

  if (n.includes('sufuria') || sub.includes('cookware')) return HOME_IMAGES.sufuriasCookware;
  if (n.includes('dinnerware') || n.includes('plate') || n.includes('cup') || sub.includes('plates')) {
    return HOME_IMAGES.platesCups;
  }
  if (n.includes('knife') || n.includes('chopping board')) return HOME_IMAGES.knivesBoard;
  if (n.includes('food storage') || sub.includes('kitchen storage') || sub === 'storage') {
    return HOME_IMAGES.foodContainers;
  }
  if (n.includes('flask') || n.includes('thermos') || sub.includes('drinkware')) {
    return HOME_IMAGES.thermosFlasks;
  }
  if (n.includes('kettle')) return HOME_IMAGES.electricKettle;
  if (n.includes('rice cooker')) return HOME_IMAGES.riceCooker;
  if (n.includes('gas cooker')) return HOME_IMAGES.gasCooker;
  if (n.includes('laundry basket')) return HOME_IMAGES.laundryBasket;
  if (n.includes('bedsheet') || n.includes('pillow')) return HOME_IMAGES.bedsheetsPillows;
  if (n.includes('blanket')) return HOME_IMAGES.minkBlanket;
  if (n.includes('curtain')) return HOME_IMAGES.curtains;
  if (n.includes('storage rack')) return HOME_IMAGES.storageRack;
  if (n.includes('blender')) return HOME_IMAGES.blender;
  if (n.includes('water dispenser')) return HOME_IMAGES.waterDispenser;

  return null;
}

export function resolveEnergyImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  const cat = input.categoryId;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  if (cat === 'cat-cables') {
    if (n.includes('surge protector') || n.includes('switched power extension')) {
      return ENERGY_IMAGES.surgeExtension;
    }
    return null;
  }

  if (cat === 'cat-accessories') {
    if (n.includes('power bank')) return ENERGY_IMAGES.powerBank;
    return null;
  }

  if (cat !== 'cat-energy') return null;

  if (n.includes('solar panel')) return ENERGY_IMAGES.solarPanel;
  if (n.includes('power inverter') || n.includes('power station') || sub.includes('inverter')) {
    return ENERGY_IMAGES.inverterBackup;
  }
  if (n.includes('solar home lighting') || n.includes('solar clip-on') || n.includes('lantern') || n.includes('solar lamp')) {
    return ENERGY_IMAGES.solarLampsKit;
  }
  if (n.includes('torch') || n.includes('flashlight')) return ENERGY_IMAGES.torch;
  if (n.includes('batteries') || n.includes('alkaline')) return ENERGY_IMAGES.batteries;
  if (n.includes('desk fan') || n.includes('rechargeable') && n.includes('fan')) {
    return ENERGY_IMAGES.rechargeableFan;
  }
  if (n.includes('surge') || n.includes('extension')) return ENERGY_IMAGES.surgeExtension;
  if (n.includes('led') && n.includes('bulb')) return ENERGY_IMAGES.ledBulbs;
  if (n.includes('power bank')) return ENERGY_IMAGES.powerBank;

  return null;
}

export function resolveFashionImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  const cat = input.categoryId;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  if (cat === 'cat-uniforms') {
    if (n.includes('lace-up school shoes') || (sub.includes('school shoes') && !n.includes('sports'))) {
      return FASHION_IMAGES.schoolShoes;
    }
    return null;
  }

  if (cat !== 'cat-fashion') return null;

  if (n.includes('midi dress') || n.includes('office blouse') || sub.includes('women')) {
    return FASHION_IMAGES.womensWear;
  }
  if (n.includes('polo shirt') || n.includes('slim-fit jeans') || sub.includes('men')) {
    return FASHION_IMAGES.mensWear;
  }
  if (n.includes('children') || sub.includes('kids')) return FASHION_IMAGES.kidsWear;
  if (n.includes('sneaker')) return FASHION_IMAGES.sneakers;
  if (n.includes('sandal')) return FASHION_IMAGES.sandals;
  if (n.includes('school shoe')) return FASHION_IMAGES.schoolShoes;
  if (n.includes('handbag') || n.includes('tote')) return FASHION_IMAGES.handbag;
  if (n.includes('wallet') || n.includes('belt')) return FASHION_IMAGES.walletBelt;
  if (n.includes('wristwatch') || n.includes('watch')) return FASHION_IMAGES.watch;
  if (n.includes('baseball cap') || n.includes('cap')) return FASHION_IMAGES.cap;
  if (n.includes('stud') || n.includes('hoop') || n.includes('jewelry') || sub.includes('jewelry')) {
    return FASHION_IMAGES.jewelry;
  }
  if (n.includes('track jacket') || n.includes('jogger') || sub.includes('sportswear')) {
    return FASHION_IMAGES.sportswear;
  }
  if (n.includes('raincoat') || sub.includes('rainwear')) return FASHION_IMAGES.raincoat;

  return null;
}

export function resolveAutoOfficeImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  if (input.categoryId !== 'cat-auto-office') return null;
  const sub = (input.subcategory || '').toLowerCase();
  const n = input.name.toLowerCase();

  if (n.includes('phone holder')) return AUTO_OFFICE_IMAGES.carPhoneHolder;
  if (n.includes('car wash') || n.includes('microfibre') || sub.includes('car care')) {
    return AUTO_OFFICE_IMAGES.carCleaningKit;
  }
  if (n.includes('boot') || n.includes('organizer')) return AUTO_OFFICE_IMAGES.bootOrganizer;
  if (n.includes('motorbike') || n.includes('boda') || sub.includes('motorbike')) {
    return AUTO_OFFICE_IMAGES.motorbikeGear;
  }
  if (n.includes('reflective') || sub.includes('safety')) return AUTO_OFFICE_IMAGES.reflectiveVest;
  if (n.includes('toolkit') || n.includes('wrench') || sub.includes('toolkit')) {
    return AUTO_OFFICE_IMAGES.handToolkit;
  }
  if (n.includes('printing paper') || n.includes('ream') || sub.includes('office paper')) {
    return AUTO_OFFICE_IMAGES.printingPaper;
  }
  if (n.includes('packaging tape') || n.includes('tape rolls')) return AUTO_OFFICE_IMAGES.packagingTape;
  if (n.includes('shipping carton') || n.includes('carton')) return AUTO_OFFICE_IMAGES.shippingCartons;
  if (n.includes('desk & screen wipes') || sub.includes('office cleaning')) {
    return AUTO_OFFICE_IMAGES.officeWipes;
  }
  if (n.includes('stapler') || n.includes('binder clip') || sub.includes('stationery')) {
    return AUTO_OFFICE_IMAGES.officeStationery;
  }

  return null;
}

export function resolveWellnessImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  if (input.categoryId !== 'cat-wellness') return null;
  const n = input.name.toLowerCase();

  if (n.includes('first-aid') || n.includes('first aid')) return WELLNESS_IMAGES.firstAidKit;
  if (n.includes('thermometer')) return WELLNESS_IMAGES.thermometer;
  if (n.includes('sanitizer')) return WELLNESS_IMAGES.handSanitizer;
  if (n.includes('exercise mat') || n.includes('yoga mat')) return WELLNESS_IMAGES.exerciseMat;
  if (n.includes('resistance band')) return WELLNESS_IMAGES.resistanceBands;
  if (n.includes('water bottle')) return WELLNESS_IMAGES.waterBottle;
  if (n.includes('towel')) return WELLNESS_IMAGES.cottonTowels;
  if (n.includes('weight scale') || n.includes('bathroom')) return WELLNESS_IMAGES.bodyScale;

  return null;
}

export function resolveLifestyleImage(input: {
  categoryId: string;
  subcategory?: string;
  name: string;
}): string | null {
  return (
    resolveHomeLivingImage(input) ??
    resolveEnergyImage(input) ??
    resolveFashionImage(input) ??
    resolveAutoOfficeImage(input) ??
    resolveWellnessImage(input)
  );
}
