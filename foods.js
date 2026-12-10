/* ==========================================================================
   My Meals — Food Database (foods.js)
   --------------------------------------------------------------------------
   Sources:
   - IFCT 2017: Indian Food Composition Tables, National Institute of Nutrition (ICMR)
   - USDA FoodData Central: U.S. Department of Agriculture
   - Label estimate: Packaged or brand-dependent foods (marked checkLabel: true)

   How to add your own food to this file:
   Copy any entry below and paste it inside window.MY_MEALS_FOODS with a unique
   "id", a category from window.MY_MEALS_CATEGORIES, all five per100g macros,
   and at least { label: 'g', grams: 1 } in "units".
   Remember to bump CACHE_VERSION in sw.js after editing this file.
   ========================================================================== */

window.MY_MEALS_CATEGORIES = [
  'Eggs and dairy',
  'Grains and roti',
  'Dal and legumes',
  'Soya',
  'Vegetables',
  'Fruits',
  'Nuts',
  'Oils and fats',
  'Protein and supplements',
  'Meat and fish',
  'Others'
];

window.MY_MEALS_FOODS = [
  /* ======================= 1. EGGS AND DAIRY ======================= */
  {
    id: 'egg-whole-boiled',
    name: 'Egg, whole',
    aliases: ['egg', 'anda', 'ande', 'boiled egg', 'ubla anda', 'whole egg', 'eggs'],
    category: 'Eggs and dairy',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 144, protein: 12.6, carbs: 0.8, fat: 9.6, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'egg', grams: 50 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'egg-whole-raw',
    name: 'Egg, whole',
    aliases: ['egg', 'anda', 'ande', 'kacha anda', 'raw egg', 'whole egg', 'eggs'],
    category: 'Eggs and dairy',
    state: 'raw',
    per100g: { kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'egg', grams: 50 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'egg-white-boiled',
    name: 'Egg white',
    aliases: ['anda safed', 'safedi', 'boiled egg white', 'egg whites'],
    category: 'Eggs and dairy',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 52, protein: 10.9, carbs: 0.7, fat: 0.2, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'egg white', grams: 33 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'egg-white-raw',
    name: 'Egg white',
    aliases: ['anda safed', 'raw egg white', 'egg whites'],
    category: 'Eggs and dairy',
    state: 'raw',
    per100g: { kcal: 52, protein: 10.9, carbs: 0.7, fat: 0.2, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'egg white', grams: 33 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'egg-yolk-raw',
    name: 'Egg yolk',
    aliases: ['zardi', 'anda peela', 'yellow of egg'],
    category: 'Eggs and dairy',
    state: 'raw',
    per100g: { kcal: 322, protein: 15.9, carbs: 3.6, fat: 26.5, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'yolk', grams: 17 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'paneer-full-fat',
    name: 'Paneer, full fat',
    aliases: ['paneer', 'panner', 'paner', 'malai paneer', 'cottage cheese', 'chenna', 'chhena'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 265, protein: 18.3, carbs: 1.2, fat: 20.8, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cube', grams: 20 },
      { label: 'katori', grams: 100 }
    ]
  },
  {
    id: 'paneer-low-fat',
    name: 'Low fat paneer',
    aliases: ['paneer', 'panner', 'paner', 'toned paneer', 'high protein paneer', 'diet paneer', 'cottage cheese'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 160, protein: 19, carbs: 3, fat: 8, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cube', grams: 20 },
      { label: 'pack (200 g)', grams: 200 }
    ]
  },
  {
    id: 'milk-toned',
    name: 'Toned milk (3% fat)',
    aliases: ['doodh', 'dudh', 'milk', 'amul taaza', 'toned doodh'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 58, protein: 3.0, carbs: 4.7, fat: 3.0, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'cup (250 ml)', grams: 250 },
      { label: 'glass (200 ml)', grams: 200 },
      { label: 'tbsp', grams: 15 }
    ]
  },
  {
    id: 'milk-double-toned',
    name: 'Double toned milk (1.5% fat)',
    aliases: ['doodh', 'dudh', 'low fat milk', 'slim milk'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 46, protein: 3.1, carbs: 4.8, fat: 1.5, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'cup (250 ml)', grams: 250 },
      { label: 'glass (200 ml)', grams: 200 }
    ]
  },
  {
    id: 'milk-full-cream',
    name: 'Full cream milk (6% fat)',
    aliases: ['doodh', 'dudh', 'amul gold', 'whole milk', 'full fat milk'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 87, protein: 3.1, carbs: 4.8, fat: 6.0, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'cup (250 ml)', grams: 250 },
      { label: 'glass (200 ml)', grams: 200 }
    ]
  },
  {
    id: 'milk-cow-whole',
    name: 'Cow milk, whole',
    aliases: ['gai ka doodh', 'gay ka dudh', 'cow milk', 'doodh'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 73, protein: 3.3, carbs: 4.9, fat: 4.5, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'cup (250 ml)', grams: 250 },
      { label: 'glass (200 ml)', grams: 200 }
    ]
  },
  {
    id: 'milk-buffalo',
    name: 'Buffalo milk',
    aliases: ['bhains ka doodh', 'bhains dudh', 'doodh'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 107, protein: 3.7, carbs: 8.4, fat: 6.6, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'cup (250 ml)', grams: 250 },
      { label: 'glass (200 ml)', grams: 200 }
    ]
  },
  {
    id: 'milk-skim',
    name: 'Skim milk (0.1% fat)',
    aliases: ['skimmed milk', 'fat free milk', 'doodh'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 34, protein: 3.4, carbs: 5.0, fat: 0.1, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'cup (250 ml)', grams: 250 },
      { label: 'glass (200 ml)', grams: 200 }
    ]
  },
  {
    id: 'dahi-whole',
    name: 'Dahi / Curd, whole milk',
    aliases: ['curd', 'dahi', 'yogurt', 'yoghurt', 'plain curd', 'full fat dahi'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 61, protein: 3.5, carbs: 4.7, fat: 3.3, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'tbsp', grams: 15 }
    ]
  },
  {
    id: 'dahi-low-fat',
    name: 'Dahi / Curd, toned',
    aliases: ['curd', 'dahi', 'low fat curd', 'toned dahi', 'yogurt', 'yoghurt'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 50, protein: 3.5, carbs: 4.9, fat: 1.5, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'tbsp', grams: 15 }
    ]
  },
  {
    id: 'greek-yogurt-plain',
    name: 'Greek yogurt, plain low fat',
    aliases: ['hung curd', 'chakka dahi', 'high protein yogurt', 'epigamia', 'dahi'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 73, protein: 9.9, carbs: 3.9, fat: 1.9, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup (90 g)', grams: 90 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'chaas-buttermilk',
    name: 'Buttermilk / Chaas, plain',
    aliases: ['chaas', 'chhach', 'mattha', 'taak', 'spiced buttermilk'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 24, protein: 1.3, carbs: 2.0, fat: 1.1, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'glass (200 ml)', grams: 200 },
      { label: 'pack (180 ml)', grams: 180 }
    ]
  },
  {
    id: 'cheese-cheddar',
    name: 'Cheddar cheese',
    aliases: ['cheese', 'cheddar', 'cheese block'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 403, protein: 22.9, carbs: 3.4, fat: 33.3, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cube', grams: 25 },
      { label: 'slice', grams: 20 }
    ]
  },
  {
    id: 'cheese-mozzarella',
    name: 'Mozzarella cheese, part skim',
    aliases: ['pizza cheese', 'cheese', 'mozzarella'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 254, protein: 24.3, carbs: 2.8, fat: 15.9, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp grated', grams: 10 },
      { label: 'slice', grams: 20 }
    ]
  },
  {
    id: 'cheese-slice-processed',
    name: 'Processed cheese slice',
    aliases: ['amul cheese slice', 'cheese cube', 'cheese'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 311, protein: 20.0, carbs: 1.5, fat: 25.0, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'slice', grams: 20 },
      { label: 'cube', grams: 25 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'khoa-mawa',
    name: 'Khoa / Mawa',
    aliases: ['khoya', 'mawa', 'milk solids'],
    category: 'Eggs and dairy',
    state: 'ready-to-eat',
    per100g: { kcal: 316, protein: 16.3, carbs: 16.5, fat: 20.6, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 15 }
    ]
  },

  /* ======================= 2. GRAINS AND ROTI ======================= */
  {
    id: 'roti-whole-wheat',
    name: 'Roti / Chapati',
    aliases: ['roti', 'chapati', 'chapatti', 'phulka', 'fulka', 'flatbread', 'wheat roti', 'atta roti', 'tawa roti'],
    category: 'Grains and roti',
    state: 'cooked',
    per100g: { kcal: 347, protein: 10.7, carbs: 70.0, fat: 2.0, fiber: 11.3 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'roti', grams: 30, gramNote: 'atta' },
      { label: 'small roti', grams: 25, gramNote: 'atta' },
      { label: 'large roti', grams: 40, gramNote: 'atta' },
      { label: 'g (atta)', grams: 1, gramNote: 'atta' }
    ]
  },
  {
    id: 'atta-whole-wheat-dry',
    name: 'Whole wheat flour / Atta',
    aliases: ['atta', 'gehu ka atta', 'gehun atta', 'wheat flour', 'chakki atta'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 320, protein: 10.6, carbs: 64.2, fat: 1.5, fiber: 11.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'roti portion', grams: 30 },
      { label: 'katori', grams: 100 }
    ]
  },
  {
    id: 'white-rice-dry',
    name: 'White rice',
    aliases: ['chawal', 'chaval', 'rice', 'raw rice', 'uncooked rice', 'sona masoori', 'kolam'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 356, protein: 7.9, carbs: 78.2, fat: 0.5, fiber: 2.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 },
      { label: 'tbsp', grams: 15 }
    ]
  },
  {
    id: 'white-rice-cooked',
    name: 'White rice',
    aliases: ['chawal', 'chaval', 'bhaat', 'bhat', 'boiled rice', 'steamed rice', 'cooked rice'],
    category: 'Grains and roti',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'cup', grams: 160 }
    ]
  },
  {
    id: 'basmati-rice-dry',
    name: 'Basmati rice',
    aliases: ['basmati chawal', 'long grain rice', 'rice'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 356, protein: 8.5, carbs: 77.8, fat: 0.6, fiber: 1.4 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'basmati-rice-cooked',
    name: 'Basmati rice',
    aliases: ['basmati chawal', 'boiled basmati', 'steamed basmati', 'bhaat'],
    category: 'Grains and roti',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 121, protein: 3.5, carbs: 25.2, fat: 0.4, fiber: 0.4 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'cup', grams: 160 }
    ]
  },
  {
    id: 'brown-rice-dry',
    name: 'Brown rice',
    aliases: ['bhura chawal', 'whole grain rice', 'unpolished rice'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 354, protein: 9.2, carbs: 74.8, fat: 1.2, fiber: 4.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'brown-rice-cooked',
    name: 'Brown rice',
    aliases: ['bhura chawal', 'boiled brown rice'],
    category: 'Grains and roti',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 112, protein: 2.3, carbs: 23.5, fat: 0.8, fiber: 1.8 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'cup', grams: 195 }
    ]
  },
  {
    id: 'oats-rolled-dry',
    name: 'Rolled oats',
    aliases: ['oats', 'quaker oats', 'saffola oats', 'jai', 'instant oats', 'oatmeal'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 10 },
      { label: 'cup (dry)', grams: 80 }
    ]
  },
  {
    id: 'oats-cooked-water',
    name: 'Oats porridge, cooked in water',
    aliases: ['oatmeal', 'cooked oats', 'boiled oats'],
    category: 'Grains and roti',
    state: 'cooked',
    per100g: { kcal: 71, protein: 2.5, carbs: 12.0, fat: 1.5, fiber: 1.7 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'bowl', grams: 240 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'poha-dry',
    name: 'Poha / Flattened rice',
    aliases: ['poha', 'pohe', 'chivda', 'aval', 'beaten rice', 'atukulu'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 354, protein: 7.4, carbs: 76.8, fat: 1.1, fiber: 3.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 60 },
      { label: 'cup (dry)', grams: 80 }
    ]
  },
  {
    id: 'dalia-wheat-dry',
    name: 'Dalia / Broken wheat',
    aliases: ['daliya', 'dalia', 'lapsi', 'bulgur', 'cracked wheat'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 325, protein: 10.8, carbs: 65.5, fat: 1.5, fiber: 11.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 80 },
      { label: 'tbsp', grams: 15 }
    ]
  },
  {
    id: 'dalia-cooked',
    name: 'Dalia / Broken wheat, cooked in water',
    aliases: ['daliya', 'cooked dalia', 'bulgur cooked'],
    category: 'Grains and roti',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 83, protein: 3.1, carbs: 18.6, fat: 0.2, fiber: 4.5 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'bowl', grams: 220 }
    ]
  },
  {
    id: 'suji-rava-dry',
    name: 'Suji / Rava / Semolina',
    aliases: ['sooji', 'suji', 'rava', 'rawa', 'semolina', 'bombay rava'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 334, protein: 11.4, carbs: 68.4, fat: 0.7, fiber: 9.7 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 15 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'besan-dry',
    name: 'Besan / Bengal gram flour',
    aliases: ['besan', 'gram flour', 'chickpea flour', 'chana atta', 'kadala maavu'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 329, protein: 20.8, carbs: 46.7, fat: 5.3, fiber: 15.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 10 },
      { label: 'katori (dry)', grams: 80 }
    ]
  },
  {
    id: 'bajra-flour-dry',
    name: 'Bajra / Pearl millet flour',
    aliases: ['bajra', 'bajri', 'pearl millet', 'kambu'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 348, protein: 11.0, carbs: 61.8, fat: 5.4, fiber: 11.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'roti portion', grams: 35 }
    ]
  },
  {
    id: 'jowar-flour-dry',
    name: 'Jowar / Sorghum flour',
    aliases: ['jowar', 'jwari', 'sorghum', 'cholam'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 334, protein: 10.0, carbs: 67.7, fat: 1.7, fiber: 10.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'roti portion', grams: 35 }
    ]
  },
  {
    id: 'ragi-flour-dry',
    name: 'Ragi / Finger millet flour',
    aliases: ['ragi', 'nachni', 'mandua', 'finger millet', 'kelvaragu'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 321, protein: 7.2, carbs: 66.8, fat: 1.9, fiber: 11.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 12 },
      { label: 'roti portion', grams: 35 }
    ]
  },
  {
    id: 'makki-flour-dry',
    name: 'Makki / Maize flour',
    aliases: ['makka atta', 'makki ka atta', 'cornmeal', 'corn flour yellow'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 334, protein: 8.8, carbs: 64.8, fat: 3.8, fiber: 12.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'roti portion', grams: 40 }
    ]
  },
  {
    id: 'quinoa-dry',
    name: 'Quinoa',
    aliases: ['keenwa', 'raw quinoa'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 368, protein: 14.1, carbs: 64.2, fat: 6.1, fiber: 7.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'quinoa-cooked',
    name: 'Quinoa',
    aliases: ['boiled quinoa', 'cooked quinoa'],
    category: 'Grains and roti',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 120, protein: 4.4, carbs: 21.3, fat: 1.9, fiber: 2.8 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'cup', grams: 185 }
    ]
  },
  {
    id: 'bread-whole-wheat',
    name: 'Whole wheat bread / Brown bread',
    aliases: ['atta bread', 'brown bread', 'bread', 'toast', 'slice bread'],
    category: 'Grains and roti',
    state: 'ready-to-eat',
    per100g: { kcal: 252, protein: 12.5, carbs: 42.7, fat: 3.5, fiber: 6.0 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'slice', grams: 30 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'bread-white',
    name: 'White bread',
    aliases: ['sandwich bread', 'milk bread', 'bread', 'pav'],
    category: 'Grains and roti',
    state: 'ready-to-eat',
    per100g: { kcal: 266, protein: 8.9, carbs: 49.4, fat: 3.3, fiber: 2.7 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'slice', grams: 28 },
      { label: 'pav', grams: 40 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'idli-steamed',
    name: 'Idli, steamed',
    aliases: ['idly', 'rice idli', 'south indian idli'],
    category: 'Grains and roti',
    state: 'cooked',
    stateLabel: 'steamed',
    per100g: { kcal: 146, protein: 4.5, carbs: 30.2, fat: 0.4, fiber: 1.5 },
    source: 'Label estimate',
    checkLabel: false,
    units: [
      { label: 'idli (medium)', grams: 40 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'murmura-puffed-rice',
    name: 'Murmura / Puffed rice',
    aliases: ['kurmura', 'muri', 'pori', 'mamra', 'bhel rice'],
    category: 'Grains and roti',
    state: 'ready-to-eat',
    per100g: { kcal: 362, protein: 7.5, carbs: 77.7, fat: 1.6, fiber: 2.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 20 },
      { label: 'cup', grams: 25 }
    ]
  },
  {
    id: 'sabudana-dry',
    name: 'Sabudana / Tapioca pearls',
    aliases: ['sago', 'sabudana', 'javvarisi'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 358, protein: 0.2, carbs: 88.7, fat: 0.0, fiber: 0.9 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'vermicelli-seviyan-dry',
    name: 'Vermicelli / Seviyan, wheat',
    aliases: ['semiya', 'sewai', 'seviyan', 'roasted vermicelli'],
    category: 'Grains and roti',
    state: 'dry',
    per100g: { kcal: 333, protein: 9.7, carbs: 70.4, fat: 0.5, fiber: 9.7 },
    source: 'IFCT 2017',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 75 }
    ]
  },
  {
    id: 'sweet-corn-boiled',
    name: 'Sweet corn kernels',
    aliases: ['bhutta', 'makka', 'makai', 'corn', 'boiled corn'],
    category: 'Grains and roti',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 96, protein: 3.4, carbs: 21.0, fat: 1.5, fiber: 2.4 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 120 },
      { label: 'cob (medium)', grams: 100 }
    ]
  },

  /* ======================= 3. DAL AND LEGUMES ======================= */
  {
    id: 'toor-dal-dry',
    name: 'Toor / Arhar dal',
    aliases: ['tuvar dal', 'arhar', 'pigeon pea', 'tur dal', 'dal', 'daal'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 331, protein: 21.7, carbs: 55.2, fat: 1.6, fiber: 9.1 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 },
      { label: 'tbsp', grams: 15 }
    ]
  },
  {
    id: 'toor-dal-boiled',
    name: 'Toor / Arhar dal',
    aliases: ['tuvar dal', 'arhar', 'cooked dal', 'boiled dal', 'pigeon pea cooked', 'daal'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 121, protein: 6.8, carbs: 23.3, fat: 0.4, fiber: 6.7 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'bowl', grams: 200 }
    ]
  },
  {
    id: 'moong-dal-yellow-dry',
    name: 'Moong dal, yellow split',
    aliases: ['mung dal', 'dhuli moong', 'peeli moong', 'green gram dal', 'dal', 'daal'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 326, protein: 23.9, carbs: 52.6, fat: 1.4, fiber: 9.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 },
      { label: 'tbsp', grams: 15 }
    ]
  },
  {
    id: 'moong-dal-yellow-boiled',
    name: 'Moong dal, yellow split',
    aliases: ['mung dal', 'cooked moong dal', 'boiled moong dal', 'daal'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 105, protein: 7.0, carbs: 19.2, fat: 0.4, fiber: 7.6 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'bowl', grams: 200 }
    ]
  },
  {
    id: 'moong-whole-dry',
    name: 'Green moong, whole',
    aliases: ['sabut moong', 'hari moong', 'mung beans', 'green gram whole'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 294, protein: 22.5, carbs: 46.1, fat: 1.1, fiber: 17.0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'moong-whole-boiled',
    name: 'Green moong, whole',
    aliases: ['sabut moong boiled', 'cooked green moong', 'boiled mung beans'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 105, protein: 7.0, carbs: 19.2, fat: 0.4, fiber: 7.6 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'moong-sprouts-raw',
    name: 'Moong sprouts',
    aliases: ['ankurit moong', 'sprouted moong', 'mung bean sprouts', 'sprouts'],
    category: 'Dal and legumes',
    state: 'raw',
    per100g: { kcal: 30, protein: 3.0, carbs: 5.9, fat: 0.2, fiber: 1.8 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 80 },
      { label: 'cup', grams: 100 }
    ]
  },
  {
    id: 'masoor-dal-dry',
    name: 'Masoor dal, red split',
    aliases: ['masur dal', 'red lentils', 'pink dal', 'malka masoor', 'dal', 'daal'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 322, protein: 24.4, carbs: 52.5, fat: 0.8, fiber: 10.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'masoor-dal-boiled',
    name: 'Masoor dal, red split',
    aliases: ['masur dal cooked', 'boiled lentils', 'cooked red lentils', 'daal'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 116, protein: 9.0, carbs: 20.1, fat: 0.4, fiber: 7.9 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'bowl', grams: 200 }
    ]
  },
  {
    id: 'urad-dal-dry',
    name: 'Urad dal, split',
    aliases: ['udad dal', 'black gram dal', 'dhuli urad', 'kaali dal', 'dal makhani dal'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 324, protein: 23.1, carbs: 51.0, fat: 1.7, fiber: 11.9 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'urad-dal-boiled',
    name: 'Urad dal, boiled',
    aliases: ['udad dal boiled', 'cooked black gram', 'boiled urad'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 105, protein: 7.6, carbs: 18.4, fat: 0.5, fiber: 4.5 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'chana-dal-dry',
    name: 'Chana dal',
    aliases: ['chana', 'chane', 'bengal gram dal', 'split chickpeas', 'dal'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 329, protein: 21.6, carbs: 46.7, fat: 5.3, fiber: 15.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'chana-dal-boiled',
    name: 'Chana dal',
    aliases: ['chana', 'chane', 'cooked chana dal', 'boiled chana dal'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 120, protein: 7.8, carbs: 17.0, fat: 1.9, fiber: 5.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'kabuli-chana-dry',
    name: 'Kabuli chana / Chickpeas',
    aliases: ['chana', 'chane', 'chole', 'chhole', 'white chana', 'garbanzo', 'safed chana'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 364, protein: 20.5, carbs: 63.0, fat: 6.0, fiber: 12.2 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'kabuli-chana-boiled',
    name: 'Kabuli chana / Chickpeas',
    aliases: ['chana', 'chane', 'chole', 'chhole', 'boiled chole', 'boiled chickpeas', 'safed chana'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'cup', grams: 164 }
    ]
  },
  {
    id: 'kala-chana-dry',
    name: 'Kala chana / Brown chickpeas',
    aliases: ['chana', 'chane', 'black chana', 'desi chana', 'bengal gram whole'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 287, protein: 18.8, carbs: 39.6, fat: 5.1, fiber: 25.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'kala-chana-boiled',
    name: 'Kala chana / Brown chickpeas',
    aliases: ['chana', 'chane', 'boiled kala chana', 'black chana boiled', 'desi chana'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 130, protein: 8.5, carbs: 18.0, fat: 2.3, fiber: 11.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'roasted-chana',
    name: 'Roasted chana / Bhuna chana',
    aliases: ['chana', 'chane', 'bhuna chana', 'dalia chana', 'roasted chickpeas', 'futana'],
    category: 'Dal and legumes',
    state: 'ready-to-eat',
    per100g: { kcal: 369, protein: 22.5, carbs: 58.1, fat: 5.2, fiber: 16.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'handful', grams: 30 },
      { label: 'katori', grams: 60 }
    ]
  },
  {
    id: 'rajma-dry',
    name: 'Rajma / Red kidney beans',
    aliases: ['rajma', 'kidney beans', 'red beans'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 299, protein: 19.9, carbs: 48.6, fat: 1.8, fiber: 16.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'rajma-boiled',
    name: 'Rajma / Red kidney beans',
    aliases: ['rajma', 'boiled rajma', 'cooked kidney beans'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 127, protein: 8.7, carbs: 22.8, fat: 0.5, fiber: 6.4 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 },
      { label: 'cup', grams: 177 }
    ]
  },
  {
    id: 'lobia-dry',
    name: 'Lobia / Black-eyed peas',
    aliases: ['chawli', 'rongi', 'cowpea', 'lobia'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 320, protein: 21.3, carbs: 54.6, fat: 1.1, fiber: 11.7 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'lobia-boiled',
    name: 'Lobia / Black-eyed peas',
    aliases: ['chawli', 'rongi', 'boiled lobia', 'cooked cowpea'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 116, protein: 7.7, carbs: 20.8, fat: 0.5, fiber: 6.5 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'green-peas-raw',
    name: 'Green peas / Matar',
    aliases: ['matar', 'mutter', 'hara matar', 'fresh peas'],
    category: 'Dal and legumes',
    state: 'raw',
    per100g: { kcal: 81, protein: 5.4, carbs: 14.5, fat: 0.4, fiber: 5.7 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 100 }
    ]
  },
  {
    id: 'green-peas-boiled',
    name: 'Green peas / Matar',
    aliases: ['matar', 'mutter', 'boiled peas'],
    category: 'Dal and legumes',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 84, protein: 5.4, carbs: 15.6, fat: 0.2, fiber: 5.5 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 120 }
    ]
  },
  {
    id: 'moth-beans-dry',
    name: 'Moth beans / Matki',
    aliases: ['matki', 'moth', 'moth dal'],
    category: 'Dal and legumes',
    state: 'dry',
    per100g: { kcal: 309, protein: 19.8, carbs: 52.1, fat: 1.8, fiber: 15.1 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },

  /* ======================= 4. SOYA ======================= */
  {
    id: 'soya-chunks-dry',
    name: 'Soya chunks / Nutri nuggets',
    aliases: ['soya', 'soy chunks', 'nutrela', 'soya vadi', 'soya badi', 'meal maker', 'tvp'],
    category: 'Soya',
    state: 'dry',
    per100g: { kcal: 345, protein: 52.0, carbs: 33.0, fat: 0.5, fiber: 13.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 40 },
      { label: 'cup (dry)', grams: 50 }
    ]
  },
  {
    id: 'soya-chunks-boiled',
    name: 'Soya chunks, squeezed',
    aliases: ['soya', 'boiled soya chunks', 'nutrela boiled', 'soya vadi', 'meal maker'],
    category: 'Soya',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 115, protein: 17.3, carbs: 11.0, fat: 0.2, fiber: 4.3 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 100 }
    ]
  },
  {
    id: 'soya-granules-dry',
    name: 'Soya granules / Keema',
    aliases: ['soya keema', 'soy granules', 'nutrela granules'],
    category: 'Soya',
    state: 'dry',
    per100g: { kcal: 345, protein: 52.0, carbs: 33.0, fat: 0.5, fiber: 13.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 50 },
      { label: 'tbsp', grams: 10 }
    ]
  },
  {
    id: 'tofu-firm',
    name: 'Soya paneer / Tofu, firm',
    aliases: ['tofu', 'soya paneer', 'paneer', 'panner', 'paner', 'bean curd'],
    category: 'Soya',
    state: 'ready-to-eat',
    per100g: { kcal: 144, protein: 15.8, carbs: 2.8, fat: 8.7, fiber: 2.3 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cube', grams: 20 },
      { label: 'block (200 g)', grams: 200 }
    ]
  },
  {
    id: 'tofu-silken',
    name: 'Silken tofu, soft',
    aliases: ['soft tofu', 'soya paneer', 'tofu'],
    category: 'Soya',
    state: 'ready-to-eat',
    per100g: { kcal: 55, protein: 4.8, carbs: 2.9, fat: 2.7, fiber: 0.1 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 120 }
    ]
  },
  {
    id: 'soybeans-dry',
    name: 'Soybeans, whole',
    aliases: ['soya bean', 'sabut soya', 'soyabean'],
    category: 'Soya',
    state: 'dry',
    per100g: { kcal: 381, protein: 37.8, carbs: 12.7, fat: 19.4, fiber: 21.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori (dry)', grams: 100 }
    ]
  },
  {
    id: 'soybeans-boiled',
    name: 'Soybeans, whole',
    aliases: ['boiled soybean', 'soyabean boiled', 'edamame'],
    category: 'Soya',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 172, protein: 18.2, carbs: 8.4, fat: 9.0, fiber: 6.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'soy-milk-unsweetened',
    name: 'Soy milk, unsweetened',
    aliases: ['soya milk', 'sofit unsweetened', 'plant milk'],
    category: 'Soya',
    state: 'ready-to-eat',
    per100g: { kcal: 33, protein: 3.3, carbs: 1.8, fat: 1.6, fiber: 0.6 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'ml', grams: 1 },
      { label: 'cup (250 ml)', grams: 250 },
      { label: 'glass (200 ml)', grams: 200 }
    ]
  },
  {
    id: 'tempeh',
    name: 'Tempeh',
    aliases: ['fermented soy', 'soya tempeh'],
    category: 'Soya',
    state: 'ready-to-eat',
    per100g: { kcal: 192, protein: 20.3, carbs: 7.6, fat: 10.8, fiber: 5.5 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'slice', grams: 25 }
    ]
  },

  /* ======================= 5. VEGETABLES ======================= */
  {
    id: 'potato-raw',
    name: 'Potato',
    aliases: ['aloo', 'alu', 'batata', 'raw potato'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 70, protein: 1.5, carbs: 14.9, fat: 0.2, fiber: 1.7 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium potato', grams: 150 },
      { label: 'small potato', grams: 90 }
    ]
  },
  {
    id: 'potato-boiled',
    name: 'Potato',
    aliases: ['ubla aloo', 'boiled aloo', 'batata boiled'],
    category: 'Vegetables',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 87, protein: 1.9, carbs: 20.1, fat: 0.1, fiber: 1.8 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium potato', grams: 150 }
    ]
  },
  {
    id: 'sweet-potato-raw',
    name: 'Sweet potato',
    aliases: ['shakarkandi', 'shakarkand', 'ratalu', 'raw sweet potato'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 109, protein: 1.3, carbs: 24.3, fat: 0.3, fiber: 4.0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium piece', grams: 150 }
    ]
  },
  {
    id: 'sweet-potato-boiled',
    name: 'Sweet potato',
    aliases: ['shakarkandi boiled', 'ubli shakarkandi'],
    category: 'Vegetables',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 76, protein: 1.4, carbs: 17.7, fat: 0.1, fiber: 2.5 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium piece', grams: 150 }
    ]
  },
  {
    id: 'onion-raw',
    name: 'Onion',
    aliases: ['pyaz', 'pyaaz', 'kanda', 'red onion'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 48, protein: 1.5, carbs: 9.6, fat: 0.2, fiber: 2.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium onion', grams: 100 },
      { label: 'small onion', grams: 60 }
    ]
  },
  {
    id: 'tomato-raw',
    name: 'Tomato',
    aliases: ['tamatar', 'tamaatar', 'red tomato'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 20, protein: 0.9, carbs: 3.2, fat: 0.5, fiber: 1.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium tomato', grams: 100 },
      { label: 'small tomato', grams: 60 }
    ]
  },
  {
    id: 'spinach-raw',
    name: 'Spinach / Palak',
    aliases: ['palak', 'saag', 'spinach leaves'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 24, protein: 2.1, carbs: 2.1, fat: 0.6, fiber: 2.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup chopped', grams: 30 },
      { label: 'bunch', grams: 250 }
    ]
  },
  {
    id: 'spinach-boiled',
    name: 'Spinach / Palak',
    aliases: ['palak boiled', 'cooked spinach'],
    category: 'Vegetables',
    state: 'cooked',
    stateLabel: 'boiled',
    per100g: { kcal: 23, protein: 3.0, carbs: 3.8, fat: 0.3, fiber: 2.4 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'cauliflower-raw',
    name: 'Cauliflower / Gobhi',
    aliases: ['gobi', 'gobhi', 'phool gobhi', 'fulgobi'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 23, protein: 2.2, carbs: 2.0, fat: 0.4, fiber: 3.7 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup florets', grams: 100 }
    ]
  },
  {
    id: 'cabbage-raw',
    name: 'Cabbage / Patta gobhi',
    aliases: ['patta gobhi', 'band gobhi', 'kobi', 'green cabbage'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 22, protein: 1.4, carbs: 3.3, fat: 0.1, fiber: 2.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup shredded', grams: 70 }
    ]
  },
  {
    id: 'broccoli-raw',
    name: 'Broccoli',
    aliases: ['hari gobhi', 'raw broccoli'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 34, protein: 2.8, carbs: 6.6, fat: 0.4, fiber: 2.6 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup florets', grams: 90 }
    ]
  },
  {
    id: 'broccoli-boiled',
    name: 'Broccoli',
    aliases: ['steamed broccoli', 'boiled broccoli'],
    category: 'Vegetables',
    state: 'cooked',
    stateLabel: 'steamed',
    per100g: { kcal: 35, protein: 2.4, carbs: 7.2, fat: 0.4, fiber: 3.3 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup florets', grams: 150 }
    ]
  },
  {
    id: 'carrot-raw',
    name: 'Carrot / Gajar',
    aliases: ['gajar', 'gaajar', 'red carrot', 'orange carrot'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 33, protein: 1.0, carbs: 5.6, fat: 0.5, fiber: 4.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium carrot', grams: 80 }
    ]
  },
  {
    id: 'beetroot-raw',
    name: 'Beetroot / Chukandar',
    aliases: ['chukandar', 'beet', 'red beet'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 36, protein: 2.0, carbs: 6.2, fat: 0.1, fiber: 3.3 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium beet', grams: 100 }
    ]
  },
  {
    id: 'cucumber-raw',
    name: 'Cucumber / Kheera',
    aliases: ['kheera', 'khira', 'kakdi', 'kakadi'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 19, protein: 0.7, carbs: 3.5, fat: 0.2, fiber: 2.1 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium cucumber', grams: 150 }
    ]
  },
  {
    id: 'lauki-raw',
    name: 'Bottle gourd / Lauki',
    aliases: ['lauki', 'ghiya', 'dudhi', 'sorakaya', 'calabash'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 11, protein: 0.5, carbs: 1.7, fat: 0.1, fiber: 2.1 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup diced', grams: 115 }
    ]
  },
  {
    id: 'turai-raw',
    name: 'Ridge gourd / Turai',
    aliases: ['turai', 'tori', 'dodka', 'beerakaya'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 13, protein: 0.9, carbs: 1.7, fat: 0.1, fiber: 1.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup diced', grams: 100 }
    ]
  },
  {
    id: 'karela-raw',
    name: 'Bitter gourd / Karela',
    aliases: ['karela', 'karla', 'bitter melon', 'pavakkai'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 21, protein: 1.6, carbs: 2.8, fat: 0.2, fiber: 3.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium karela', grams: 80 }
    ]
  },
  {
    id: 'pumpkin-raw',
    name: 'Pumpkin / Kaddu',
    aliases: ['kaddu', 'sitaphal', 'bhopla', 'red pumpkin'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 23, protein: 0.8, carbs: 4.0, fat: 0.2, fiber: 2.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup cubed', grams: 115 }
    ]
  },
  {
    id: 'bhindi-raw',
    name: 'Okra / Bhindi',
    aliases: ['bhindi', 'lady finger', 'ladies finger', 'bendakaya'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 27, protein: 2.1, carbs: 3.6, fat: 0.2, fiber: 4.1 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup chopped', grams: 100 }
    ]
  },
  {
    id: 'baingan-raw',
    name: 'Eggplant / Baingan',
    aliases: ['baingan', 'brinjal', 'bengan', 'vangi', 'aubergine'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 25, protein: 1.5, carbs: 3.5, fat: 0.3, fiber: 4.0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup diced', grams: 80 }
    ]
  },
  {
    id: 'capsicum-green-raw',
    name: 'Capsicum, green',
    aliases: ['shimla mirch', 'bell pepper', 'simla mirch'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 16, protein: 1.1, carbs: 1.8, fat: 0.3, fiber: 2.1 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium capsicum', grams: 100 }
    ]
  },
  {
    id: 'capsicum-red-raw',
    name: 'Capsicum, red',
    aliases: ['red bell pepper', 'lal shimla mirch'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 20, protein: 1.3, carbs: 2.5, fat: 0.3, fiber: 2.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium capsicum', grams: 120 }
    ]
  },
  {
    id: 'french-beans-raw',
    name: 'French beans',
    aliases: ['beans', 'green beans', 'fansi', 'farasbi'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 24, protein: 2.5, carbs: 2.7, fat: 0.3, fiber: 4.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup chopped', grams: 100 }
    ]
  },
  {
    id: 'gavar-cluster-beans-raw',
    name: 'Cluster beans / Gavar',
    aliases: ['gavar', 'gawar phali', 'guar'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 40, protein: 3.6, carbs: 4.9, fat: 0.4, fiber: 4.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup chopped', grams: 100 }
    ]
  },
  {
    id: 'radish-mooli-raw',
    name: 'Radish / Mooli',
    aliases: ['mooli', 'muli', 'daikon', 'white radish'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 32, protein: 0.8, carbs: 6.6, fat: 0.2, fiber: 2.7 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium mooli', grams: 120 }
    ]
  },
  {
    id: 'methi-leaves-raw',
    name: 'Fenugreek leaves / Methi',
    aliases: ['methi', 'hari methi', 'methi saag'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 34, protein: 3.7, carbs: 2.2, fat: 0.8, fiber: 4.9 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup chopped', grams: 40 }
    ]
  },
  {
    id: 'coriander-leaves-raw',
    name: 'Coriander leaves / Dhania',
    aliases: ['dhania', 'dhaniya', 'kothmir', 'cilantro'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 31, protein: 3.5, carbs: 1.9, fat: 0.7, fiber: 4.7 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp chopped', grams: 5 }
    ]
  },
  {
    id: 'mushroom-button-raw',
    name: 'Button mushrooms',
    aliases: ['mushroom', 'khumb', 'dhingri', 'white mushroom'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 22, protein: 3.1, carbs: 3.3, fat: 0.3, fiber: 1.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup sliced', grams: 70 },
      { label: 'pack (200 g)', grams: 200 }
    ]
  },
  {
    id: 'drumstick-raw',
    name: 'Drumstick / Sahjan',
    aliases: ['sahjan', 'shevga', 'moringa pod', 'murungakkai'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 29, protein: 2.6, carbs: 3.8, fat: 0.1, fiber: 6.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'pod', grams: 45 }
    ]
  },
  {
    id: 'ginger-raw',
    name: 'Ginger / Adrak',
    aliases: ['adrak', 'aale', 'fresh ginger'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 55, protein: 2.2, carbs: 9.0, fat: 0.9, fiber: 5.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tsp grated', grams: 5 }
    ]
  },
  {
    id: 'garlic-raw',
    name: 'Garlic / Lahsun',
    aliases: ['lahsun', 'lehsun', 'lasan'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 124, protein: 6.9, carbs: 21.9, fat: 0.2, fiber: 5.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'clove', grams: 4 },
      { label: 'tsp minced', grams: 5 }
    ]
  },
  {
    id: 'green-chilli-raw',
    name: 'Green chilli / Hari mirch',
    aliases: ['hari mirch', 'mirchi', 'green chili'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 46, protein: 2.5, carbs: 6.2, fat: 0.8, fiber: 4.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'chilli', grams: 5 }
    ]
  },
  {
    id: 'lemon-juice-raw',
    name: 'Lemon juice / Nimbu',
    aliases: ['nimbu', 'neembu', 'lime juice', 'lemon'],
    category: 'Vegetables',
    state: 'raw',
    per100g: { kcal: 22, protein: 0.4, carbs: 6.9, fat: 0.2, fiber: 0.3 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 15 },
      { label: 'half lemon', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },

  /* ======================= 6. FRUITS ======================= */
  {
    id: 'banana-raw',
    name: 'Banana',
    aliases: ['kela', 'keli', 'robusta banana', 'yelakki banana'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 111, protein: 1.3, carbs: 25.0, fat: 0.3, fiber: 2.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'medium banana', grams: 100 },
      { label: 'small banana', grams: 65 },
      { label: 'large banana', grams: 125 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'apple-raw',
    name: 'Apple',
    aliases: ['seb', 'sev', 'red apple', 'shimla apple'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 62, protein: 0.3, carbs: 13.1, fat: 0.6, fiber: 2.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'medium apple', grams: 150 },
      { label: 'small apple', grams: 110 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'mango-raw',
    name: 'Mango, ripe',
    aliases: ['aam', 'alphonso', 'kesar mango', 'dasheri'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 42, protein: 0.5, carbs: 8.2, fat: 0.5, fiber: 2.0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori diced', grams: 150 },
      { label: 'medium mango (edible)', grams: 200 }
    ]
  },
  {
    id: 'papaya-raw',
    name: 'Papaya, ripe',
    aliases: ['papita', 'papeeta'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 24, protein: 0.4, carbs: 4.6, fat: 0.2, fiber: 2.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori diced', grams: 140 },
      { label: 'bowl', grams: 200 }
    ]
  },
  {
    id: 'guava-raw',
    name: 'Guava / Amrood',
    aliases: ['amrood', 'amrud', 'peru', 'jamphal'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 32, protein: 1.4, carbs: 5.1, fat: 0.3, fiber: 8.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'medium guava', grams: 120 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'pomegranate-raw',
    name: 'Pomegranate / Anar',
    aliases: ['anar', 'anaar', 'dalimb', 'anar dana fresh'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 55, protein: 1.3, carbs: 11.6, fat: 0.2, fiber: 2.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori arils', grams: 120 }
    ]
  },
  {
    id: 'orange-raw',
    name: 'Orange / Santra',
    aliases: ['santra', 'narangi', 'kinnow', 'mandarin'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 37, protein: 0.7, carbs: 7.9, fat: 0.1, fiber: 1.3 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'medium orange', grams: 130 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'mosambi-raw',
    name: 'Sweet lime / Mosambi',
    aliases: ['mosambi', 'mausambi', 'sathukudi'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 27, protein: 0.8, carbs: 5.2, fat: 0.2, fiber: 1.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'medium mosambi', grams: 130 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'watermelon-raw',
    name: 'Watermelon / Tarbooz',
    aliases: ['tarbooz', 'tarbuj', 'kalingad'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 20, protein: 0.6, carbs: 3.9, fat: 0.2, fiber: 0.7 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'bowl diced', grams: 200 },
      { label: 'katori', grams: 150 }
    ]
  },
  {
    id: 'muskmelon-raw',
    name: 'Muskmelon / Kharbooja',
    aliases: ['kharbooja', 'kharbuja', 'cantaloupe'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 23, protein: 0.4, carbs: 4.2, fat: 0.4, fiber: 1.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'bowl diced', grams: 200 }
    ]
  },
  {
    id: 'grapes-green-raw',
    name: 'Grapes, green',
    aliases: ['angoor', 'angur', 'draksha'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 56, protein: 0.8, carbs: 11.8, fat: 0.3, fiber: 1.3 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 100 }
    ]
  },
  {
    id: 'chikoo-raw',
    name: 'Chikoo / Sapota',
    aliases: ['chiku', 'chikoo', 'sapota', 'sapodilla'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 73, protein: 0.9, carbs: 13.9, fat: 1.3, fiber: 9.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'medium chikoo', grams: 80 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'pear-raw',
    name: 'Pear / Nashpati',
    aliases: ['nashpati', 'babugosha'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 38, protein: 0.4, carbs: 8.1, fat: 0.3, fiber: 4.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'medium pear', grams: 160 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'pineapple-raw',
    name: 'Pineapple / Ananas',
    aliases: ['ananas', 'annanas'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 43, protein: 0.5, carbs: 9.4, fat: 0.2, fiber: 3.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori chunks', grams: 150 }
    ]
  },
  {
    id: 'kiwi-raw',
    name: 'Kiwi',
    aliases: ['kiwifruit', 'green kiwi'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 61, protein: 1.1, carbs: 14.7, fat: 0.5, fiber: 3.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'medium kiwi', grams: 75 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'strawberry-raw',
    name: 'Strawberries',
    aliases: ['strawberry'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 25, protein: 1.0, carbs: 3.4, fat: 0.6, fiber: 2.5 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'cup halved', grams: 150 }
    ]
  },
  {
    id: 'dates-dry',
    name: 'Dates / Khajoor',
    aliases: ['khajoor', 'khajur', 'medjool', 'kimia dates'],
    category: 'Fruits',
    state: 'ready-to-eat',
    per100g: { kcal: 282, protein: 2.5, carbs: 75.0, fat: 0.4, fiber: 8.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'date (pitted)', grams: 10 },
      { label: 'medjool date', grams: 24 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'raisins-kishmish',
    name: 'Raisins / Kishmish',
    aliases: ['kishmish', 'kismis', 'munakka', 'dried grapes'],
    category: 'Fruits',
    state: 'ready-to-eat',
    per100g: { kcal: 306, protein: 2.6, carbs: 71.3, fat: 0.3, fiber: 3.9 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 10 }
    ]
  },
  {
    id: 'coconut-fresh-raw',
    name: 'Coconut, fresh',
    aliases: ['nariyal', 'kacha nariyal', 'grated coconut'],
    category: 'Fruits',
    state: 'raw',
    per100g: { kcal: 409, protein: 3.8, carbs: 6.3, fat: 41.4, fiber: 10.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp grated', grams: 10 }
    ]
  },
  {
    id: 'coconut-water',
    name: 'Tender coconut water',
    aliases: ['nariyal pani', 'daab', 'coconut water'],
    category: 'Fruits',
    state: 'ready-to-eat',
    per100g: { kcal: 15, protein: 0.2, carbs: 3.6, fat: 0.0, fiber: 0.0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'ml', grams: 1 },
      { label: '1 coconut (300 ml)', grams: 300 },
      { label: 'glass (200 ml)', grams: 200 }
    ]
  },

  /* ======================= 7. NUTS ======================= */
  {
    id: 'almonds-raw',
    name: 'Almonds / Badam',
    aliases: ['badam', 'badaam', 'soaked almonds'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 609, protein: 18.4, carbs: 3.0, fat: 58.5, fiber: 13.1 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'almond', grams: 1.2 },
      { label: '10 almonds', grams: 12 },
      { label: 'g', grams: 1 },
      { label: 'handful', grams: 28 }
    ]
  },
  {
    id: 'peanuts-raw',
    name: 'Peanuts / Moongfali',
    aliases: ['moongfali', 'mungfali', 'singdana', 'shengdana', 'groundnut'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 520, protein: 23.7, carbs: 17.3, fat: 39.6, fiber: 10.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 10 },
      { label: 'handful', grams: 30 }
    ]
  },
  {
    id: 'peanuts-roasted',
    name: 'Roasted peanuts, unsalted',
    aliases: ['bhuni moongfali', 'singdana', 'roasted groundnut'],
    category: 'Nuts',
    state: 'ready-to-eat',
    per100g: { kcal: 585, protein: 23.7, carbs: 21.5, fat: 49.7, fiber: 8.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 10 },
      { label: 'handful', grams: 30 }
    ]
  },
  {
    id: 'peanut-butter-unsweetened',
    name: 'Peanut butter, unsweetened',
    aliases: ['pb', 'pintola', 'natural peanut butter', 'moongfali butter'],
    category: 'Nuts',
    state: 'ready-to-eat',
    per100g: { kcal: 625, protein: 30.0, carbs: 19.0, fat: 49.0, fiber: 9.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'tbsp', grams: 16 },
      { label: 'tsp', grams: 5 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'walnuts-raw',
    name: 'Walnuts / Akhrot',
    aliases: ['akhrot', 'walnut halves'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 671, protein: 14.9, carbs: 10.1, fat: 64.3, fiber: 5.4 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'walnut half', grams: 4 },
      { label: 'g', grams: 1 },
      { label: 'handful', grams: 28 }
    ]
  },
  {
    id: 'cashews-raw',
    name: 'Cashews / Kaju',
    aliases: ['kaju', 'kaaju', 'cashew nut'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 583, protein: 18.8, carbs: 25.5, fat: 45.2, fiber: 3.9 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'cashew', grams: 1.5 },
      { label: '10 cashews', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'pistachios-raw',
    name: 'Pistachios / Pista',
    aliases: ['pista', 'pistachio nuts'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 539, protein: 23.4, carbs: 15.8, fat: 42.5, fiber: 10.6 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'handful', grams: 28 }
    ]
  },
  {
    id: 'flax-seeds-raw',
    name: 'Flax seeds / Alsi',
    aliases: ['alsi', 'linseed', 'flaxseed'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 444, protein: 18.6, carbs: 11.0, fat: 35.7, fiber: 26.2 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 10 },
      { label: 'tsp', grams: 3.5 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'chia-seeds-raw',
    name: 'Chia seeds',
    aliases: ['chia', 'sabja alternative'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 486, protein: 16.5, carbs: 42.1, fat: 30.7, fiber: 34.4 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 12 },
      { label: 'tsp', grams: 4 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'pumpkin-seeds-raw',
    name: 'Pumpkin seeds',
    aliases: ['kaddu ke beej', 'pepitas'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 559, protein: 30.2, carbs: 10.7, fat: 49.1, fiber: 6.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 10 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'sunflower-seeds-raw',
    name: 'Sunflower seeds',
    aliases: ['surajmukhi beej'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 586, protein: 23.5, carbs: 6.9, fat: 52.2, fiber: 10.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 10 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'sesame-seeds-raw',
    name: 'Sesame seeds / Til',
    aliases: ['til', 'safed til', 'gingelly seeds'],
    category: 'Nuts',
    state: 'raw',
    per100g: { kcal: 519, protein: 21.7, carbs: 10.8, fat: 43.1, fiber: 17.0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 9 },
      { label: 'tsp', grams: 3 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'makhana-dry',
    name: 'Makhana / Fox nuts',
    aliases: ['makhana', 'phool makhana', 'lotus seeds', 'roasted makhana plain'],
    category: 'Nuts',
    state: 'dry',
    per100g: { kcal: 347, protein: 9.7, carbs: 76.9, fat: 0.1, fiber: 14.5 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 20 },
      { label: 'bowl', grams: 30 }
    ]
  },
  {
    id: 'coconut-dry',
    name: 'Dry coconut / Copra',
    aliases: ['sukha nariyal', 'khopra', 'gola', 'desiccated coconut'],
    category: 'Nuts',
    state: 'dry',
    per100g: { kcal: 624, protein: 7.3, carbs: 8.0, fat: 63.3, fiber: 15.9 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp grated', grams: 8 }
    ]
  },

  /* ======================= 8. OILS AND FATS ======================= */
  {
    id: 'oil-cooking-refined',
    name: 'Cooking oil (sunflower / vegetable)',
    aliases: ['tel', 'oil', 'refined oil', 'sunflower oil', 'soybean oil', 'rice bran oil', 'canola oil'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'oil-mustard',
    name: 'Mustard oil / Sarson ka tel',
    aliases: ['sarson tel', 'sarso ka tel', 'mustard oil', 'kachi ghani', 'tel', 'oil'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'oil-olive',
    name: 'Olive oil',
    aliases: ['jaitoon ka tel', 'extra virgin olive oil', 'evoo', 'oil'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'oil-coconut',
    name: 'Coconut oil',
    aliases: ['nariyal tel', 'nariyal ka tel', 'oil'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 892, protein: 0, carbs: 0, fat: 99.1, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'oil-groundnut',
    name: 'Groundnut / Peanut oil',
    aliases: ['moongfali tel', 'sing tel', 'peanut oil', 'oil'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'oil-sesame',
    name: 'Sesame oil / Til ka tel',
    aliases: ['til oil', 'gingelly oil', 'oil'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'ghee-desi',
    name: 'Desi ghee / Clarified butter',
    aliases: ['ghee', 'ghi', 'cow ghee', 'shuddh ghee', 'clarified butter'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 900, protein: 0, carbs: 0, fat: 99.5, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'butter-salted',
    name: 'Butter, salted',
    aliases: ['makkhan', 'makhan', 'amul butter', 'table butter'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 717, protein: 0.9, carbs: 0.1, fat: 81.1, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 14 },
      { label: 'chiplet', grams: 10 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'butter-unsalted',
    name: 'Butter, unsalted / White butter',
    aliases: ['safed makkhan', 'makhan', 'homemade butter'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 717, protein: 0.9, carbs: 0.1, fat: 81.1, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 14 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'cream-fresh-malai',
    name: 'Fresh cream / Malai',
    aliases: ['malai', 'amul fresh cream', 'dairy cream'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 245, protein: 2.0, carbs: 3.0, fat: 25.0, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'tbsp', grams: 15 },
      { label: 'tsp', grams: 5 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'mayonnaise',
    name: 'Mayonnaise, regular',
    aliases: ['mayo', 'veg mayo', 'eggless mayo'],
    category: 'Oils and fats',
    state: 'ready-to-eat',
    per100g: { kcal: 680, protein: 1.0, carbs: 3.0, fat: 74.0, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'tbsp', grams: 15 },
      { label: 'tsp', grams: 5 },
      { label: 'g', grams: 1 }
    ]
  },

  /* ======================= 9. PROTEIN AND SUPPLEMENTS ======================= */
  {
    id: 'whey-concentrate',
    name: 'Whey protein concentrate',
    aliases: ['whey', 'protein powder', 'whey protein', 'protein shake'],
    category: 'Protein and supplements',
    state: 'dry',
    per100g: { kcal: 385, protein: 75.0, carbs: 9.0, fat: 5.5, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'scoop (32 g)', grams: 32 },
      { label: 'scoop (30 g)', grams: 30 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'whey-isolate',
    name: 'Whey protein isolate',
    aliases: ['iso whey', 'whey', 'protein powder', 'whey isolate'],
    category: 'Protein and supplements',
    state: 'dry',
    per100g: { kcal: 370, protein: 86.0, carbs: 3.5, fat: 1.5, fiber: 0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'scoop (30 g)', grams: 30 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'plant-protein-powder',
    name: 'Plant / Pea protein powder',
    aliases: ['vegan protein', 'pea protein', 'brown rice protein', 'protein powder'],
    category: 'Protein and supplements',
    state: 'dry',
    per100g: { kcal: 380, protein: 72.0, carbs: 10.0, fat: 6.0, fiber: 5.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'scoop (35 g)', grams: 35 },
      { label: 'scoop (30 g)', grams: 30 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'casein-protein-powder',
    name: 'Casein protein powder',
    aliases: ['micellar casein', 'night protein', 'protein powder'],
    category: 'Protein and supplements',
    state: 'dry',
    per100g: { kcal: 365, protein: 76.0, carbs: 9.0, fat: 3.0, fiber: 1.5 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'scoop (33 g)', grams: 33 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'protein-bar',
    name: 'Protein bar',
    aliases: ['energy bar', 'yoga bar', 'max protein bar'],
    category: 'Protein and supplements',
    state: 'ready-to-eat',
    per100g: { kcal: 380, protein: 32.0, carbs: 36.0, fat: 12.0, fiber: 9.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'bar (60 g)', grams: 60 },
      { label: 'bar (50 g)', grams: 50 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'sattu-chana',
    name: 'Sattu / Roasted gram flour',
    aliases: ['sattu', 'chana sattu', 'bihari sattu', 'roasted chana powder'],
    category: 'Protein and supplements',
    state: 'dry',
    per100g: { kcal: 369, protein: 22.5, carbs: 58.1, fat: 5.2, fiber: 16.8 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp', grams: 15 },
      { label: 'scoop (30 g)', grams: 30 }
    ]
  },
  {
    id: 'nutritional-yeast',
    name: 'Nutritional yeast',
    aliases: ['nooch', 'yeast flakes'],
    category: 'Protein and supplements',
    state: 'dry',
    per100g: { kcal: 325, protein: 50.0, carbs: 35.0, fat: 5.0, fiber: 25.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'tbsp', grams: 5 },
      { label: 'g', grams: 1 }
    ]
  },

  /* ======================= 10. MEAT AND FISH ======================= */
  {
    id: 'chicken-breast-raw',
    name: 'Chicken breast, skinless',
    aliases: ['chicken', 'murga', 'murgi', 'boneless chicken', 'raw chicken breast'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 120, protein: 22.5, carbs: 0, fat: 2.6, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium breast', grams: 150 }
    ]
  },
  {
    id: 'chicken-breast-cooked',
    name: 'Chicken breast, skinless',
    aliases: ['grilled chicken', 'boiled chicken', 'roasted chicken breast', 'chicken', 'murga'],
    category: 'Meat and fish',
    state: 'cooked',
    stateLabel: 'cooked',
    per100g: { kcal: 165, protein: 31.0, carbs: 0, fat: 3.6, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'medium breast', grams: 120 }
    ]
  },
  {
    id: 'chicken-thigh-raw',
    name: 'Chicken thigh, skinless',
    aliases: ['chicken', 'murga', 'boneless thigh', 'raw chicken thigh'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 121, protein: 19.7, carbs: 0, fat: 4.1, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'thigh', grams: 100 }
    ]
  },
  {
    id: 'chicken-thigh-cooked',
    name: 'Chicken thigh, skinless',
    aliases: ['cooked chicken thigh', 'grilled thigh', 'chicken', 'murga'],
    category: 'Meat and fish',
    state: 'cooked',
    stateLabel: 'cooked',
    per100g: { kcal: 179, protein: 24.8, carbs: 0, fat: 8.2, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'thigh', grams: 85 }
    ]
  },
  {
    id: 'chicken-drumstick-raw',
    name: 'Chicken leg / Drumstick, skinless',
    aliases: ['tangdi', 'chicken leg', 'drumstick', 'chicken'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 119, protein: 19.6, carbs: 0, fat: 3.9, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'leg (meat only)', grams: 90 }
    ]
  },
  {
    id: 'mutton-goat-raw',
    name: 'Mutton / Goat, lean',
    aliases: ['bakra', 'goat meat', 'mutton', 'gosht'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 109, protein: 20.6, carbs: 0, fat: 2.3, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'mutton-goat-cooked',
    name: 'Mutton / Goat, lean',
    aliases: ['cooked mutton', 'roasted goat', 'gosht'],
    category: 'Meat and fish',
    state: 'cooked',
    stateLabel: 'cooked',
    per100g: { kcal: 143, protein: 27.1, carbs: 0, fat: 3.0, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'rohu-fish-raw',
    name: 'Rohu fish',
    aliases: ['rohu', 'rui maach', 'machli', 'fish'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 102, protein: 19.7, carbs: 0, fat: 2.4, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'piece', grams: 75 }
    ]
  },
  {
    id: 'catla-fish-raw',
    name: 'Catla fish',
    aliases: ['katla', 'bhakur', 'machli', 'fish'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 94, protein: 18.0, carbs: 0, fat: 2.5, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'piece', grams: 75 }
    ]
  },
  {
    id: 'pomfret-white-raw',
    name: 'Pomfret, white',
    aliases: ['paplet', 'pomfret', 'machli', 'fish'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 123, protein: 19.1, carbs: 0, fat: 5.2, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'piece', grams: 100 }
    ]
  },
  {
    id: 'mackerel-bangda-raw',
    name: 'Indian mackerel / Bangda',
    aliases: ['bangda', 'ayala', 'mackerel', 'machli', 'fish'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 101, protein: 20.3, carbs: 0, fat: 2.1, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'fish (edible)', grams: 90 }
    ]
  },
  {
    id: 'salmon-raw',
    name: 'Salmon / Rawas',
    aliases: ['rawas', 'salmon fillet', 'fish'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 208, protein: 20.4, carbs: 0, fat: 13.4, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'fillet', grams: 150 }
    ]
  },
  {
    id: 'salmon-cooked',
    name: 'Salmon, baked or grilled',
    aliases: ['cooked salmon', 'grilled salmon', 'fish'],
    category: 'Meat and fish',
    state: 'cooked',
    stateLabel: 'cooked',
    per100g: { kcal: 206, protein: 22.1, carbs: 0, fat: 12.4, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'fillet', grams: 125 }
    ]
  },
  {
    id: 'tuna-canned-water',
    name: 'Tuna, canned in water (drained)',
    aliases: ['tuna', 'canned tuna', 'fish'],
    category: 'Meat and fish',
    state: 'ready-to-eat',
    per100g: { kcal: 116, protein: 25.5, carbs: 0, fat: 0.8, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'can drained', grams: 130 }
    ]
  },
  {
    id: 'prawns-raw',
    name: 'Prawns / Shrimp',
    aliases: ['jhinga', 'kolambi', 'chingri', 'shrimp', 'prawns'],
    category: 'Meat and fish',
    state: 'raw',
    per100g: { kcal: 71, protein: 15.8, carbs: 0, fat: 0.7, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'prawns-cooked',
    name: 'Prawns / Shrimp',
    aliases: ['jhinga cooked', 'boiled shrimp', 'cooked prawns'],
    category: 'Meat and fish',
    state: 'cooked',
    stateLabel: 'cooked',
    per100g: { kcal: 99, protein: 24.0, carbs: 0.2, fat: 0.3, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 }
    ]
  },

  /* ======================= 11. OTHERS ======================= */
  {
    id: 'sugar-white',
    name: 'Sugar, white',
    aliases: ['cheeni', 'chini', 'shakkar', 'table sugar'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 387, protein: 0, carbs: 100, fat: 0, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 4 },
      { label: 'tbsp', grams: 12 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'jaggery-gur',
    name: 'Jaggery / Gur',
    aliases: ['gur', 'gud', 'gul', 'cane jaggery', 'vellam'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 354, protein: 1.9, carbs: 84.9, fat: 0.2, fiber: 0 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'g', grams: 1 },
      { label: 'tbsp grated', grams: 15 },
      { label: 'tsp', grams: 5 }
    ]
  },
  {
    id: 'honey',
    name: 'Honey / Shahad',
    aliases: ['shahad', 'madhu', 'raw honey'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 304, protein: 0.3, carbs: 82.4, fat: 0, fiber: 0.2 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 7 },
      { label: 'tbsp', grams: 21 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'tomato-ketchup',
    name: 'Tomato ketchup',
    aliases: ['sauce', 'kissan ketchup', 'tomato sauce'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 112, protein: 1.0, carbs: 27.4, fat: 0.1, fiber: 0.3 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'tbsp', grams: 15 },
      { label: 'tsp', grams: 5 },
      { label: 'sachet', grams: 8 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'soy-sauce',
    name: 'Soy sauce',
    aliases: ['soya sauce', 'dark soy sauce'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 53, protein: 8.1, carbs: 4.9, fat: 0.6, fiber: 0.8 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'tbsp', grams: 15 },
      { label: 'tsp', grams: 5 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'dark-chocolate-70',
    name: 'Dark chocolate (70% cocoa)',
    aliases: ['chocolate', 'amul dark chocolate'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 598, protein: 7.8, carbs: 45.9, fat: 42.6, fiber: 10.9 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'square', grams: 10 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'cocoa-powder',
    name: 'Cocoa powder, unsweetened',
    aliases: ['cocoa', 'baking cocoa'],
    category: 'Others',
    state: 'dry',
    per100g: { kcal: 228, protein: 19.6, carbs: 57.9, fat: 13.7, fiber: 37.0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 5 },
      { label: 'tsp', grams: 2 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'tamarind-pulp',
    name: 'Tamarind pulp / Imli',
    aliases: ['imli', 'chinch', 'puli'],
    category: 'Others',
    state: 'raw',
    per100g: { kcal: 288, protein: 2.9, carbs: 67.4, fat: 0.2, fiber: 5.3 },
    source: 'IFCT 2017',
    checkLabel: false,
    units: [
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'papad-roasted',
    name: 'Urad papad, roasted',
    aliases: ['papad', 'lijjat papad', 'appalam'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 371, protein: 25.6, carbs: 59.9, fat: 3.3, fiber: 18.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'papad', grams: 13 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'pickle-mango',
    name: 'Mango pickle / Achar (in oil)',
    aliases: ['achar', 'achaar', 'aam ka achar', 'loncha'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 210, protein: 2.0, carbs: 14.0, fat: 16.0, fiber: 3.0 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'tsp', grams: 5 },
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'hummus',
    name: 'Hummus, plain',
    aliases: ['chickpea dip', 'tahini hummus'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 166, protein: 7.9, carbs: 14.3, fat: 9.6, fiber: 6.0 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'tbsp', grams: 15 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'cornflakes',
    name: 'Cornflakes, plain',
    aliases: ['kelloggs cornflakes', 'cereal'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 378, protein: 7.5, carbs: 84.1, fat: 0.4, fiber: 3.3 },
    source: 'USDA FoodData Central',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 30 },
      { label: 'cup', grams: 30 }
    ]
  },
  {
    id: 'muesli-unsweetened',
    name: 'Muesli, no added sugar',
    aliases: ['bagrrys muesli', 'cereal', 'oats muesli'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 375, protein: 11.5, carbs: 64.0, fat: 7.5, fiber: 9.5 },
    source: 'Label estimate',
    checkLabel: true,
    units: [
      { label: 'g', grams: 1 },
      { label: 'katori', grams: 40 }
    ]
  },
  {
    id: 'instant-coffee-dry',
    name: 'Instant coffee powder',
    aliases: ['coffee', 'nescafe', 'bru'],
    category: 'Others',
    state: 'dry',
    per100g: { kcal: 353, protein: 12.2, carbs: 75.4, fat: 0.5, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'tsp', grams: 2 },
      { label: 'g', grams: 1 }
    ]
  },
  {
    id: 'black-tea-brewed',
    name: 'Black tea / Chai liquor (no milk or sugar)',
    aliases: ['chai', 'black tea', 'green tea', 'kora chai'],
    category: 'Others',
    state: 'ready-to-eat',
    per100g: { kcal: 1, protein: 0, carbs: 0.3, fat: 0, fiber: 0 },
    source: 'USDA FoodData Central',
    checkLabel: false,
    units: [
      { label: 'cup (200 ml)', grams: 200 },
      { label: 'ml', grams: 1 }
    ]
  }
];

/* ==========================================================================
   Indicative Indian Online Grocery Prices (INR)
   Based on Blinkit / BigBasket / Zepto / JioMart / Licious reference rates.
   Each entry uses its natural Indian buying measure (dozen, litre, kg, pack,
   bunch, piece) and the logged-weight equivalent in grams/ml (accounting for
   dry->cooked absorption or raw->cooked yield where applicable).
   Users can edit any item's price in-app just like pack label macros.
   ========================================================================== */
window.MY_MEALS_PRICES = {
  // 1. Eggs and dairy
  'egg-whole-boiled': { amount: 90, unitLabel: 'dozen', grams: 600 },
  'egg-whole-raw': { amount: 90, unitLabel: 'dozen', grams: 600 },
  'egg-white-boiled': { amount: 90, unitLabel: 'dozen', grams: 396 },
  'egg-white-raw': { amount: 90, unitLabel: 'dozen', grams: 396 },
  'egg-yolk-raw': { amount: 90, unitLabel: 'dozen', grams: 204 },
  'paneer-full-fat': { amount: 460, unitLabel: 'kg', grams: 1000 },
  'paneer-low-fat': { amount: 110, unitLabel: 'pack (200 g)', grams: 200 },
  'milk-toned': { amount: 56, unitLabel: 'litre', grams: 1000 },
  'milk-double-toned': { amount: 52, unitLabel: 'litre', grams: 1000 },
  'milk-full-cream': { amount: 68, unitLabel: 'litre', grams: 1000 },
  'milk-cow-whole': { amount: 58, unitLabel: 'litre', grams: 1000 },
  'milk-buffalo': { amount: 74, unitLabel: 'litre', grams: 1000 },
  'milk-skim': { amount: 62, unitLabel: 'litre', grams: 1000 },
  'dahi-whole': { amount: 85, unitLabel: 'kg', grams: 1000 },
  'dahi-low-fat': { amount: 80, unitLabel: 'kg', grams: 1000 },
  'greek-yogurt-plain': { amount: 60, unitLabel: 'cup (90 g)', grams: 90 },
  'chaas-buttermilk': { amount: 55, unitLabel: 'litre', grams: 1000 },
  'cheese-cheddar': { amount: 165, unitLabel: 'pack (200 g)', grams: 200 },
  'cheese-mozzarella': { amount: 155, unitLabel: 'pack (200 g)', grams: 200 },
  'cheese-slice-processed': { amount: 145, unitLabel: 'pack (200 g)', grams: 200 },
  'khoa-mawa': { amount: 480, unitLabel: 'kg', grams: 1000 },

  // 2. Grains and roti
  'roti-whole-wheat': { amount: 50, unitLabel: 'kg (atta)', grams: 1000 },
  'atta-whole-wheat-dry': { amount: 50, unitLabel: 'kg', grams: 1000 },
  'white-rice-dry': { amount: 72, unitLabel: 'kg', grams: 1000 },
  'white-rice-cooked': { amount: 72, unitLabel: 'kg (dry)', grams: 2800 },
  'basmati-rice-dry': { amount: 135, unitLabel: 'kg', grams: 1000 },
  'basmati-rice-cooked': { amount: 135, unitLabel: 'kg (dry)', grams: 2800 },
  'brown-rice-dry': { amount: 115, unitLabel: 'kg', grams: 1000 },
  'brown-rice-cooked': { amount: 115, unitLabel: 'kg (dry)', grams: 2800 },
  'oats-rolled-dry': { amount: 195, unitLabel: 'kg', grams: 1000 },
  'oats-cooked-water': { amount: 195, unitLabel: 'kg (dry)', grams: 4500 },
  'poha-dry': { amount: 68, unitLabel: 'kg', grams: 1000 },
  'dalia-wheat-dry': { amount: 65, unitLabel: 'kg', grams: 1000 },
  'dalia-cooked': { amount: 65, unitLabel: 'kg (dry)', grams: 3000 },
  'suji-rava-dry': { amount: 64, unitLabel: 'kg', grams: 1000 },
  'besan-dry': { amount: 115, unitLabel: 'kg', grams: 1000 },
  'bajra-flour-dry': { amount: 80, unitLabel: 'kg', grams: 1000 },
  'jowar-flour-dry': { amount: 85, unitLabel: 'kg', grams: 1000 },
  'ragi-flour-dry': { amount: 90, unitLabel: 'kg', grams: 1000 },
  'makki-flour-dry': { amount: 78, unitLabel: 'kg', grams: 1000 },
  'quinoa-dry': { amount: 460, unitLabel: 'kg', grams: 1000 },
  'quinoa-cooked': { amount: 460, unitLabel: 'kg (dry)', grams: 3000 },
  'bread-whole-wheat': { amount: 55, unitLabel: 'loaf (400 g)', grams: 400 },
  'bread-white': { amount: 45, unitLabel: 'loaf (400 g)', grams: 400 },
  'idli-steamed': { amount: 65, unitLabel: 'kg (batter)', grams: 1000 },
  'murmura-puffed-rice': { amount: 90, unitLabel: 'kg', grams: 1000 },
  'sabudana-dry': { amount: 110, unitLabel: 'kg', grams: 1000 },
  'vermicelli-seviyan-dry': { amount: 110, unitLabel: 'kg', grams: 1000 },
  'sweet-corn-boiled': { amount: 120, unitLabel: 'kg', grams: 1000 },

  // 3. Dal and legumes
  'toor-dal-dry': { amount: 160, unitLabel: 'kg', grams: 1000 },
  'toor-dal-boiled': { amount: 160, unitLabel: 'kg (dry)', grams: 2800 },
  'moong-dal-yellow-dry': { amount: 145, unitLabel: 'kg', grams: 1000 },
  'moong-dal-yellow-boiled': { amount: 145, unitLabel: 'kg (dry)', grams: 2800 },
  'moong-whole-dry': { amount: 140, unitLabel: 'kg', grams: 1000 },
  'moong-whole-boiled': { amount: 140, unitLabel: 'kg (dry)', grams: 2800 },
  'moong-sprouts-raw': { amount: 120, unitLabel: 'kg', grams: 1000 },
  'masoor-dal-dry': { amount: 125, unitLabel: 'kg', grams: 1000 },
  'masoor-dal-boiled': { amount: 125, unitLabel: 'kg (dry)', grams: 2800 },
  'urad-dal-dry': { amount: 155, unitLabel: 'kg', grams: 1000 },
  'urad-dal-boiled': { amount: 155, unitLabel: 'kg (dry)', grams: 2800 },
  'chana-dal-dry': { amount: 115, unitLabel: 'kg', grams: 1000 },
  'chana-dal-boiled': { amount: 115, unitLabel: 'kg (dry)', grams: 2700 },
  'kabuli-chana-dry': { amount: 155, unitLabel: 'kg', grams: 1000 },
  'kabuli-chana-boiled': { amount: 155, unitLabel: 'kg (dry)', grams: 2400 },
  'kala-chana-dry': { amount: 110, unitLabel: 'kg', grams: 1000 },
  'kala-chana-boiled': { amount: 110, unitLabel: 'kg (dry)', grams: 2300 },
  'roasted-chana': { amount: 170, unitLabel: 'kg', grams: 1000 },
  'rajma-dry': { amount: 165, unitLabel: 'kg', grams: 1000 },
  'rajma-boiled': { amount: 165, unitLabel: 'kg (dry)', grams: 2500 },
  'lobia-dry': { amount: 145, unitLabel: 'kg', grams: 1000 },
  'lobia-boiled': { amount: 145, unitLabel: 'kg (dry)', grams: 2500 },
  'green-peas-raw': { amount: 110, unitLabel: 'kg', grams: 1000 },
  'green-peas-boiled': { amount: 110, unitLabel: 'kg', grams: 1000 },
  'moth-beans-dry': { amount: 145, unitLabel: 'kg', grams: 1000 },

  // 4. Soya
  'soya-chunks-dry': { amount: 150, unitLabel: 'kg', grams: 1000 },
  'soya-chunks-boiled': { amount: 150, unitLabel: 'kg (dry)', grams: 3000 },
  'soya-granules-dry': { amount: 155, unitLabel: 'kg', grams: 1000 },
  'tofu-firm': { amount: 80, unitLabel: 'pack (200 g)', grams: 200 },
  'tofu-silken': { amount: 95, unitLabel: 'pack (200 g)', grams: 200 },
  'soybeans-dry': { amount: 115, unitLabel: 'kg', grams: 1000 },
  'soybeans-boiled': { amount: 115, unitLabel: 'kg (dry)', grams: 2400 },
  'soy-milk-unsweetened': { amount: 140, unitLabel: 'litre', grams: 1000 },
  'tempeh': { amount: 140, unitLabel: 'pack (200 g)', grams: 200 },

  // 5. Vegetables
  'potato-raw': { amount: 36, unitLabel: 'kg', grams: 1000 },
  'potato-boiled': { amount: 36, unitLabel: 'kg', grams: 1000 },
  'sweet-potato-raw': { amount: 70, unitLabel: 'kg', grams: 1000 },
  'sweet-potato-boiled': { amount: 70, unitLabel: 'kg', grams: 1000 },
  'onion-raw': { amount: 48, unitLabel: 'kg', grams: 1000 },
  'tomato-raw': { amount: 44, unitLabel: 'kg', grams: 1000 },
  'spinach-raw': { amount: 30, unitLabel: 'bunch (250 g)', grams: 250 },
  'spinach-boiled': { amount: 30, unitLabel: 'bunch (250 g)', grams: 220 },
  'cauliflower-raw': { amount: 60, unitLabel: 'kg', grams: 1000 },
  'cabbage-raw': { amount: 40, unitLabel: 'kg', grams: 1000 },
  'broccoli-raw': { amount: 140, unitLabel: 'kg', grams: 1000 },
  'broccoli-boiled': { amount: 140, unitLabel: 'kg', grams: 1000 },
  'carrot-raw': { amount: 60, unitLabel: 'kg', grams: 1000 },
  'beetroot-raw': { amount: 60, unitLabel: 'kg', grams: 1000 },
  'cucumber-raw': { amount: 50, unitLabel: 'kg', grams: 1000 },
  'lauki-raw': { amount: 45, unitLabel: 'kg', grams: 1000 },
  'turai-raw': { amount: 65, unitLabel: 'kg', grams: 1000 },
  'karela-raw': { amount: 75, unitLabel: 'kg', grams: 1000 },
  'pumpkin-raw': { amount: 45, unitLabel: 'kg', grams: 1000 },
  'bhindi-raw': { amount: 70, unitLabel: 'kg', grams: 1000 },
  'baingan-raw': { amount: 60, unitLabel: 'kg', grams: 1000 },
  'capsicum-green-raw': { amount: 80, unitLabel: 'kg', grams: 1000 },
  'capsicum-red-raw': { amount: 220, unitLabel: 'kg', grams: 1000 },
  'french-beans-raw': { amount: 90, unitLabel: 'kg', grams: 1000 },
  'gavar-cluster-beans-raw': { amount: 80, unitLabel: 'kg', grams: 1000 },
  'radish-mooli-raw': { amount: 45, unitLabel: 'kg', grams: 1000 },
  'methi-leaves-raw': { amount: 30, unitLabel: 'bunch (250 g)', grams: 250 },
  'coriander-leaves-raw': { amount: 15, unitLabel: 'bunch (100 g)', grams: 100 },
  'mushroom-button-raw': { amount: 55, unitLabel: 'pack (200 g)', grams: 200 },
  'drumstick-raw': { amount: 100, unitLabel: 'kg', grams: 1000 },
  'ginger-raw': { amount: 140, unitLabel: 'kg', grams: 1000 },
  'garlic-raw': { amount: 240, unitLabel: 'kg', grams: 1000 },
  'green-chilli-raw': { amount: 90, unitLabel: 'kg', grams: 1000 },
  'lemon-juice-raw': { amount: 60, unitLabel: 'dozen lemons', grams: 360 },

  // 6. Fruits
  'banana-raw': { amount: 72, unitLabel: 'dozen', grams: 1200 },
  'apple-raw': { amount: 180, unitLabel: 'kg', grams: 1000 },
  'mango-raw': { amount: 160, unitLabel: 'kg', grams: 1000 },
  'papaya-raw': { amount: 60, unitLabel: 'kg', grams: 1000 },
  'guava-raw': { amount: 90, unitLabel: 'kg', grams: 1000 },
  'pomegranate-raw': { amount: 220, unitLabel: 'kg', grams: 1000 },
  'orange-raw': { amount: 110, unitLabel: 'kg', grams: 1000 },
  'mosambi-raw': { amount: 100, unitLabel: 'kg', grams: 1000 },
  'watermelon-raw': { amount: 40, unitLabel: 'kg', grams: 1000 },
  'muskmelon-raw': { amount: 70, unitLabel: 'kg', grams: 1000 },
  'grapes-green-raw': { amount: 120, unitLabel: 'kg', grams: 1000 },
  'chikoo-raw': { amount: 100, unitLabel: 'kg', grams: 1000 },
  'pear-raw': { amount: 180, unitLabel: 'kg', grams: 1000 },
  'pineapple-raw': { amount: 90, unitLabel: 'kg', grams: 1000 },
  'kiwi-raw': { amount: 110, unitLabel: 'pack (3 pcs)', grams: 225 },
  'strawberry-raw': { amount: 100, unitLabel: 'pack (200 g)', grams: 200 },
  'dates-dry': { amount: 420, unitLabel: 'kg', grams: 1000 },
  'raisins-kishmish': { amount: 420, unitLabel: 'kg', grams: 1000 },
  'coconut-fresh-raw': { amount: 120, unitLabel: 'kg', grams: 1000 },
  'coconut-water': { amount: 55, unitLabel: 'coconut (300 ml)', grams: 300 },

  // 7. Nuts and seeds
  'almonds-raw': { amount: 820, unitLabel: 'kg', grams: 1000 },
  'peanuts-raw': { amount: 165, unitLabel: 'kg', grams: 1000 },
  'peanuts-roasted': { amount: 210, unitLabel: 'kg', grams: 1000 },
  'peanut-butter-unsweetened': { amount: 420, unitLabel: 'kg', grams: 1000 },
  'walnuts-raw': { amount: 1150, unitLabel: 'kg', grams: 1000 },
  'cashews-raw': { amount: 950, unitLabel: 'kg', grams: 1000 },
  'pistachios-raw': { amount: 1250, unitLabel: 'kg', grams: 1000 },
  'flax-seeds-raw': { amount: 220, unitLabel: 'kg', grams: 1000 },
  'chia-seeds-raw': { amount: 650, unitLabel: 'kg', grams: 1000 },
  'pumpkin-seeds-raw': { amount: 680, unitLabel: 'kg', grams: 1000 },
  'sunflower-seeds-raw': { amount: 380, unitLabel: 'kg', grams: 1000 },
  'sesame-seeds-raw': { amount: 260, unitLabel: 'kg', grams: 1000 },
  'makhana-dry': { amount: 1100, unitLabel: 'kg', grams: 1000 },
  'coconut-dry': { amount: 280, unitLabel: 'kg', grams: 1000 },

  // 8. Oils and fats
  'oil-cooking-refined': { amount: 165, unitLabel: 'litre', grams: 910 },
  'oil-mustard': { amount: 185, unitLabel: 'litre', grams: 910 },
  'oil-olive': { amount: 1150, unitLabel: 'litre', grams: 910 },
  'oil-coconut': { amount: 440, unitLabel: 'litre', grams: 910 },
  'oil-groundnut': { amount: 230, unitLabel: 'litre', grams: 910 },
  'oil-sesame': { amount: 340, unitLabel: 'litre', grams: 910 },
  'ghee-desi': { amount: 680, unitLabel: 'litre', grams: 910 },
  'butter-salted': { amount: 290, unitLabel: '500 g', grams: 500 },
  'butter-unsalted': { amount: 295, unitLabel: '500 g', grams: 500 },
  'cream-fresh-malai': { amount: 70, unitLabel: 'pack (250 ml)', grams: 250 },
  'mayonnaise': { amount: 120, unitLabel: '250 g', grams: 250 },

  // 9. Protein and supplements
  'whey-concentrate': { amount: 2200, unitLabel: 'kg', grams: 1000 },
  'whey-isolate': { amount: 3200, unitLabel: 'kg', grams: 1000 },
  'plant-protein-powder': { amount: 1800, unitLabel: 'kg', grams: 1000 },
  'casein-protein-powder': { amount: 2600, unitLabel: 'kg', grams: 1000 },
  'protein-bar': { amount: 85, unitLabel: 'bar (60 g)', grams: 60 },
  'sattu-chana': { amount: 160, unitLabel: 'kg', grams: 1000 },
  'nutritional-yeast': { amount: 240, unitLabel: '100 g', grams: 100 },

  // 10. Meat and fish
  'chicken-breast-raw': { amount: 390, unitLabel: 'kg', grams: 1000 },
  'chicken-breast-cooked': { amount: 390, unitLabel: 'kg (raw)', grams: 750 },
  'chicken-thigh-raw': { amount: 360, unitLabel: 'kg', grams: 1000 },
  'chicken-thigh-cooked': { amount: 360, unitLabel: 'kg (raw)', grams: 750 },
  'chicken-drumstick-raw': { amount: 320, unitLabel: 'kg', grams: 1000 },
  'mutton-goat-raw': { amount: 780, unitLabel: 'kg', grams: 1000 },
  'mutton-goat-cooked': { amount: 780, unitLabel: 'kg (raw)', grams: 750 },
  'rohu-fish-raw': { amount: 340, unitLabel: 'kg', grams: 1000 },
  'catla-fish-raw': { amount: 340, unitLabel: 'kg', grams: 1000 },
  'pomfret-white-raw': { amount: 1450, unitLabel: 'kg', grams: 1000 },
  'mackerel-bangda-raw': { amount: 420, unitLabel: 'kg', grams: 1000 },
  'salmon-raw': { amount: 1550, unitLabel: 'kg', grams: 1000 },
  'salmon-cooked': { amount: 1550, unitLabel: 'kg (raw)', grams: 800 },
  'tuna-canned-water': { amount: 180, unitLabel: 'can (130 g)', grams: 130 },
  'prawns-raw': { amount: 580, unitLabel: 'kg', grams: 1000 },
  'prawns-cooked': { amount: 580, unitLabel: 'kg (raw)', grams: 700 },

  // 11. Others
  'sugar-white': { amount: 48, unitLabel: 'kg', grams: 1000 },
  'jaggery-gur': { amount: 95, unitLabel: 'kg', grams: 1000 },
  'honey': { amount: 480, unitLabel: 'kg', grams: 1000 },
  'tomato-ketchup': { amount: 160, unitLabel: 'kg', grams: 1000 },
  'soy-sauce': { amount: 75, unitLabel: 'bottle (200 ml)', grams: 200 },
  'dark-chocolate-70': { amount: 150, unitLabel: 'bar (150 g)', grams: 150 },
  'cocoa-powder': { amount: 160, unitLabel: '100 g', grams: 100 },
  'tamarind-pulp': { amount: 180, unitLabel: 'kg', grams: 1000 },
  'papad-roasted': { amount: 75, unitLabel: 'pack (200 g)', grams: 200 },
  'pickle-mango': { amount: 260, unitLabel: 'kg', grams: 1000 },
  'hummus': { amount: 150, unitLabel: 'tub (150 g)', grams: 150 },
  'cornflakes': { amount: 340, unitLabel: 'kg', grams: 1000 },
  'muesli-unsweetened': { amount: 460, unitLabel: 'kg', grams: 1000 },
  'instant-coffee-dry': { amount: 240, unitLabel: '100 g', grams: 100 },
  'black-tea-brewed': { amount: 5, unitLabel: 'litre', grams: 1000 }
};

if (Array.isArray(window.MY_MEALS_FOODS)) {
  window.MY_MEALS_FOODS.forEach(function (food) {
    if (!food.price && window.MY_MEALS_PRICES[food.id]) {
      food.price = window.MY_MEALS_PRICES[food.id];
    }
  });
}

