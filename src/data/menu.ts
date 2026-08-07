import { MenuItem, RestaurantInfo, RestaurantId } from '../types';

export const RESTAURANTS: Record<RestaurantId, RestaurantInfo> = {
  chatkhara: {
    id: 'chatkhara',
    name: 'Chatkhara Original',
    nameUrdu: 'چٹخارہ اوریجنل',
    tagline: 'Traditional Karahi, BBQ & Authentic Pakistani Feasts',
    cuisine: 'Traditional Karahi & BBQ',
    accentHex: '#FF6321',
    badgeBg: 'bg-[#FF6321]/10',
    badgeText: 'text-[#FF6321]',
    badgeBorder: 'border-[#FF6321]/30',
    categories: [
      'Breakfast',
      'Appetizers & Starters',
      'Tawa Special & BBQ',
      'Handi & Karahi',
      'Chinese',
      'Tandoor, Salads & Raita'
    ]
  },
  nom_nosh: {
    id: 'nom_nosh',
    name: 'Nom Nosh Fast Food & Burgers',
    nameUrdu: 'نوم نوش فاسٹ فوڈ',
    tagline: 'Sizzling Smash Burgers, Zinger Towers & Loaded Fries',
    cuisine: 'Gourmet Fast Food & Burgers',
    accentHex: '#EF4444',
    badgeBg: 'bg-red-500/10',
    badgeText: 'text-red-400',
    badgeBorder: 'border-red-500/30',
    categories: [
      'Smash Burgers',
      'Zinger Burgers',
      'Crispy Chicken Wings',
      'Loaded Fries',
      'Mint Margaritas & Drinks',
      'Special Fast Food Combos'
    ]
  },
  lahori_tikka: {
    id: 'lahori_tikka',
    name: 'Lahori Tikka & Kebab House',
    nameUrdu: 'لاہوری تکہ اینڈ کباب ہاؤس',
    tagline: 'Flame-Grilled Tikka, Charcoal Kebabs & Lahori Specialties',
    cuisine: 'Lahori Charcoal BBQ & Delicacies',
    accentHex: '#10B981',
    badgeBg: 'bg-emerald-500/10',
    badgeText: 'text-emerald-400',
    badgeBorder: 'border-emerald-500/30',
    categories: [
      'Chicken Tikka & BBQ',
      'Beef Seekh Kebabs & BBQ',
      'Specialties & Brain Masala',
      'Tandoor & Breads',
      'Sides & Chutney'
    ]
  },
  mariam_isp: {
    id: 'mariam_isp',
    name: 'Mariam ISP & Broadband Support',
    nameUrdu: 'مریم آئی ایس پی اینڈ براڈبینڈ',
    tagline: 'High-Speed Fibre Broadband & Enterprise Technical Support',
    cuisine: 'Fibre Internet & Technical Support',
    accentHex: '#3B82F6',
    badgeBg: 'bg-blue-500/10',
    badgeText: 'text-blue-400',
    badgeBorder: 'border-blue-500/30',
    categories: [
      'Fibre Packages & Upgrades',
      'Account Balance & Billing Inquiries',
      'Router & Signal Troubleshooting',
      'New Connection Requests'
    ]
  },
  super_ideal_bakers: {
    id: 'super_ideal_bakers',
    name: 'Super Ideal Bakers',
    nameUrdu: 'سپر آئیڈیل بیکرز',
    tagline: 'Gourmet Pizzas, Sizzling Burgers, Sandwiches & Shawarma',
    cuisine: 'Pizzas, Fast Food & Bakery Specialties',
    accentHex: '#F59E0B',
    badgeBg: 'bg-amber-500/10',
    badgeText: 'text-amber-400',
    badgeBorder: 'border-amber-500/30',
    categories: [
      'Pizzas',
      'Special Pizzas',
      'Burgers',
      'Sandwiches',
      'Shawarma & Paratha Roll',
      'Pasta',
      'Salads'
    ]
  }
};

// --- 1. CHATKHARA ORIGINAL MENU ---
export const CHATKHARA_MENU: MenuItem[] = [
  // Breakfast
  { id: 'channy', restaurantId: 'chatkhara', name: 'Channy', nameUrdu: 'چنے', pricePKR: 300, category: 'Breakfast', description: 'Traditional spiced chickpea curry (Fri-Sun 7AM-12:30PM)', descriptionUrdu: 'مزیدار روایتی چنے' },
  { id: 'anda-channy', restaurantId: 'chatkhara', name: 'Anda Channy', nameUrdu: 'انڈا چنے', pricePKR: 350, category: 'Breakfast', description: 'Special chickpea curry topped with boiled egg', descriptionUrdu: 'انڈے کے ساتھ اسپیشل چنے' },
  { id: 'halwa-puri-platter', restaurantId: 'chatkhara', name: 'Halwa Puri Platter', nameUrdu: 'حلوا پوری پلیٹر', pricePKR: 550, category: 'Breakfast', description: '2 Crispy Puris, Sweet Suji Halwa, Channy & Aloo Bhujia', descriptionUrdu: '۲ پوریاں، سوجی کا حلوا، چنے اور آلو بھجیا' },
  { id: 'puri', restaurantId: 'chatkhara', name: 'Puri', nameUrdu: 'پوری', pricePKR: 60, category: 'Breakfast', description: 'Freshly fried hot flaky puri', descriptionUrdu: 'تازہ اور کرسپی پوری' },
  { id: 'sada-pratha', restaurantId: 'chatkhara', name: 'Sada Pratha', nameUrdu: 'سادہ پراٹھا', pricePKR: 120, category: 'Breakfast', description: 'Classic crisp flaky tawa paratha', descriptionUrdu: 'کلاسک سادہ پراٹھا' },
  { id: 'aloo-pratha', restaurantId: 'chatkhara', name: 'Aloo Pratha', nameUrdu: 'آلو پراٹھا', pricePKR: 200, category: 'Breakfast', description: 'Paratha stuffed with seasoned mashed potatoes', descriptionUrdu: 'مسالہ دار آلو سے بھرا پراٹھا' },
  { id: 'anda-pratha', restaurantId: 'chatkhara', name: 'Anda Pratha', nameUrdu: 'انڈا پراٹھا', pricePKR: 220, category: 'Breakfast', description: 'Paratha served with fried egg', descriptionUrdu: 'فرائی انڈے کے ساتھ پراٹھا' },
  { id: 'chicken-pratha', restaurantId: 'chatkhara', name: 'Chicken Pratha', nameUrdu: 'چکن پراٹھا', pricePKR: 320, category: 'Breakfast', description: 'Paratha stuffed with spiced shredded chicken', descriptionUrdu: 'چکن مسالے سے بھرا پراٹھا' },
  { id: 'chicken-cheese-pratha', restaurantId: 'chatkhara', name: 'Chicken Cheese Pratha', nameUrdu: 'چکن چیز پراٹھا', pricePKR: 420, category: 'Breakfast', description: 'Melted cheese and chicken stuffed paratha', descriptionUrdu: 'چکن اور چیز سے بھرپور پراٹھا' },
  { id: 'tandoori-pratha-bf', restaurantId: 'chatkhara', name: 'Tandoori Pratha', nameUrdu: 'تندوری پراٹھا', pricePKR: 150, category: 'Breakfast', description: 'Crisp clay-oven baked tandoori paratha', descriptionUrdu: 'تندور کا بنا کرسپی پراٹھا' },
  { id: 'fry-anda', restaurantId: 'chatkhara', name: 'Fry Anda', nameUrdu: 'فرائی انڈا', pricePKR: 80, category: 'Breakfast', description: 'Single fried egg (sunny side or full fry)', descriptionUrdu: 'تازہ فرائی انڈا' },
  { id: 'vegetable-omelette', restaurantId: 'chatkhara', name: 'Vegetable Omelette', nameUrdu: 'ویجیٹیبل آملیٹ', pricePKR: 150, category: 'Breakfast', description: 'Fluffy egg omelette with fresh herbs and veggies', descriptionUrdu: 'سبزیوں اور مصالحوں والا آملیٹ' },
  { id: 'cheese-omelette', restaurantId: 'chatkhara', name: 'Cheese Omelette', nameUrdu: 'چیز آملیٹ', pricePKR: 220, category: 'Breakfast', description: 'Rich cheesy egg omelette', descriptionUrdu: 'چیزی انڈے کا آملیٹ' },
  { id: 'fresh-dahi', restaurantId: 'chatkhara', name: 'Fresh Dahi', nameUrdu: 'فریش دہی', pricePKR: 120, category: 'Breakfast', description: 'Pure fresh sweet yogurt bowl', descriptionUrdu: 'میٹھا اور خالص دہی' },
  { id: 'lassi', restaurantId: 'chatkhara', name: 'Lassi', nameUrdu: 'لسی', pricePKR: 180, category: 'Breakfast', description: 'Traditional chilled Sweet or Namkeen Lassi', descriptionUrdu: 'روایتی میٹھی یا نمکین لسی' },

  // Appetizers & Starters
  { id: 'fried-finger-fish', restaurantId: 'chatkhara', name: 'Fried Finger Fish', nameUrdu: 'فرائیڈ فنگر فش', pricePKR: 1200, category: 'Appetizers & Starters', description: 'Crispy golden fried fish strips with tartar dip', descriptionUrdu: 'کرسپی فنگر فش تارتار ساس کے ساتھ' },
  { id: 'dhaka-fish', restaurantId: 'chatkhara', name: 'Dhaka Fish', nameUrdu: 'ڈھاکہ فش', pricePKR: 1350, category: 'Appetizers & Starters', description: 'Sesame coated fried fish with Bengali spices', descriptionUrdu: 'تل اور مصالحوں والی مخصوص ڈھاکہ فش' },
  { id: 'fried-finger-chicken', restaurantId: 'chatkhara', name: 'Fried Finger Chicken', nameUrdu: 'فرائیڈ فنگر چکن', pricePKR: 850, category: 'Appetizers & Starters', description: 'Golden chicken strips served with house dip', descriptionUrdu: 'کرسپی چکن اسٹرپس' },
  { id: 'dhaka-chicken', restaurantId: 'chatkhara', name: 'Dhaka Chicken', nameUrdu: 'ڈھاکہ چکن', pricePKR: 900, category: 'Appetizers & Starters', description: 'Sesame and spice coated crispy fried chicken', descriptionUrdu: 'تل اور مصالحوں والا ڈھاکہ چکن' },
  { id: 'chicken-wings', restaurantId: 'chatkhara', name: 'Chicken Wings', nameUrdu: 'چکن ونگز', pricePKR: 650, category: 'Appetizers & Starters', description: 'Crispy fried seasoned chicken wings', descriptionUrdu: 'کرسپی فرائیڈ چکن ونگز' },
  { id: 'chicken-honey-wings', restaurantId: 'chatkhara', name: 'Chicken Honey Wings', nameUrdu: 'چکن ہنی ونگز', pricePKR: 750, category: 'Appetizers & Starters', description: 'Glazed crispy wings with sweet honey glaze', descriptionUrdu: 'میٹھی ہنی ساس والے ونگز' },
  { id: 'chicken-chilli-wings', restaurantId: 'chatkhara', name: 'Chicken Chilli Wings', nameUrdu: 'چکن چلی ونگز', pricePKR: 750, category: 'Appetizers & Starters', description: 'Spicy chilli sauce glazed chicken wings', descriptionUrdu: 'اسپائسی چلی ونگز' },
  { id: 'fish-katsu', restaurantId: 'chatkhara', name: 'Fish Katsu', nameUrdu: 'فش کاتسو', pricePKR: 1250, category: 'Appetizers & Starters', description: 'Panko crumbed fried fish fillet with katsu sauce', descriptionUrdu: 'پانکو کرمب والی فش' },
  { id: 'chicken-katsu', restaurantId: 'chatkhara', name: 'Chicken Katsu', nameUrdu: 'چکن کاتسو', pricePKR: 850, category: 'Appetizers & Starters', description: 'Crispy panko breaded chicken fillet', descriptionUrdu: 'پانکو کرمب والا چکن کاتسو' },
  { id: 'french-fries', restaurantId: 'chatkhara', name: 'French Fries', nameUrdu: 'فرینچ فرائز', pricePKR: 250, category: 'Appetizers & Starters', description: 'Crispy golden potato fries with Chatkhara masala', descriptionUrdu: 'کرسپی فرائز مسالے کے ساتھ' },
  { id: 'cheese-naan', restaurantId: 'chatkhara', name: 'Cheese Naan', nameUrdu: 'چیز نان', pricePKR: 450, category: 'Appetizers & Starters', description: 'Naan stuffed with gooey melted cheese', descriptionUrdu: 'پگھلی ہوئی چیز والا نان' },
  { id: 'chatkhara-special-soup', restaurantId: 'chatkhara', name: 'Chatkhara Special Soup', nameUrdu: 'چٹخارہ اسپیشل سوپ', pricePKR: 850, category: 'Appetizers & Starters', description: 'Chef signature rich soup loaded with chicken and prawns', descriptionUrdu: 'چکن اور پرانز والا اسپیشل سوپ' },

  // Tawa Special & BBQ
  { id: 'tawa-chatkhara-chicken', restaurantId: 'chatkhara', name: 'Tawa Chatkhara Chicken', nameUrdu: 'توا چٹخارہ چکن', pricePKR: 1100, category: 'Tawa Special & BBQ', description: 'Sizzling tawa cooked spicy masala chicken', descriptionUrdu: 'توے پر تیار کردہ مسالہ دار چکن' },
  { id: 'tawa-white-chicken', restaurantId: 'chatkhara', name: 'Tawa White Chicken', nameUrdu: 'توا وائٹ چکن', pricePKR: 1150, category: 'Tawa Special & BBQ', description: 'Creamy yogurt & white pepper gravy chicken on tawa', descriptionUrdu: 'کریمی وائٹ ساس توا چکن' },
  { id: 'tawa-kabab-masala', restaurantId: 'chatkhara', name: 'Tawa Kabab Masala', nameUrdu: 'توا کباب مسالہ', pricePKR: 950, category: 'Tawa Special & BBQ', description: 'Charbroiled kababs tossed in rich tawa gravy', descriptionUrdu: 'توے کا گرم مسالہ کباب' },
  { id: 'chicken-chatkhara-boti', restaurantId: 'chatkhara', name: 'Chicken Chatkhara Boti', nameUrdu: 'چکن چٹخارہ بوٹی', pricePKR: 850, category: 'Tawa Special & BBQ', description: 'Flame grilled juicy chicken boti with spicy marinade', descriptionUrdu: 'کوئلوں پر گرل چٹخارہ بوٹی' },
  { id: 'chicken-malai-boti', restaurantId: 'chatkhara', name: 'Chicken Malai Boti', nameUrdu: 'چکن ملائی بوٹی', pricePKR: 900, category: 'Tawa Special & BBQ', description: 'Melt in mouth creamy malai marinaded chicken boti', descriptionUrdu: 'نرم ملائی دار بی بی کیو بوٹی' },
  { id: 'chicken-cheese-boti', restaurantId: 'chatkhara', name: 'Chicken Cheese Boti', nameUrdu: 'چکن چیز بوٹی', pricePKR: 1000, category: 'Tawa Special & BBQ', description: 'BBQ chicken boti topped with melted cheese', descriptionUrdu: 'چیزی چکن بی بی کیو بوٹی' },
  { id: 'makhmali-seekh-kabab', restaurantId: 'chatkhara', name: 'Makhmali Seekh Kabab', nameUrdu: 'مخملی سیخ کباب', pricePKR: 850, category: 'Tawa Special & BBQ', description: 'Ultra tender minced chicken seekh kababs', descriptionUrdu: 'نرم و ملائم مخملی سیخ کباب' },
  { id: 'chicken-sajji', restaurantId: 'chatkhara', name: 'Chicken Sajji', nameUrdu: 'چکن سجی', pricePKR: 1600, category: 'Tawa Special & BBQ', description: 'Whole roasted chicken sajji seasoned with Balochistan spices', descriptionUrdu: 'مکمل روسٹڈ چکن سجی' },
  { id: 'chatkhara-mix-platter', restaurantId: 'chatkhara', name: 'Chatkhara Mix Platter', nameUrdu: 'چٹخارہ مکس پلیٹر', pricePKR: 2800, category: 'Tawa Special & BBQ', description: 'Ultimate BBQ combo: Malai Boti, Seekh Kabab, Tikka & Fish Boti', descriptionUrdu: 'بی بی کیو مکس پلیٹر (ملائی بوٹی، کباب، تکہ)' },

  // Handi & Karahi
  { id: 'chicken-karahi', restaurantId: 'chatkhara', name: 'Chicken Karahi', nameUrdu: 'چکن کڑاہی', pricePKR: 1400, category: 'Handi & Karahi', description: 'Authentic wok-cooked chicken in tomato and green chilli gravy', descriptionUrdu: 'دیسی ٹماٹر اور ہری مرچ والی چکن کڑاہی' },
  { id: 'chicken-white-karahi', restaurantId: 'chatkhara', name: 'Chicken White Karahi', nameUrdu: 'چکن وائٹ کڑاہی', pricePKR: 1500, category: 'Handi & Karahi', description: 'Rich cream and white pepper chicken karahi', descriptionUrdu: 'کریمی وائٹ چکن کڑاہی' },
  { id: 'achari-handi', restaurantId: 'chatkhara', name: 'Achari Handi', nameUrdu: 'اچاری ہانڈی', pricePKR: 1300, category: 'Handi & Karahi', description: 'Tangy pickle spiced boneless chicken handi', descriptionUrdu: 'کھٹے اچاری مصالحے والی ہانڈی' },
  { id: 'chicken-makhni-handi', restaurantId: 'chatkhara', name: 'Chicken Makhni Handi', nameUrdu: 'چکن مکھنی ہانڈی', pricePKR: 1450, category: 'Handi & Karahi', description: 'Butter enriched velvety chicken gravy handi', descriptionUrdu: 'مکھن سے تیار کردہ مکھنی ہانڈی' },
  { id: 'mutton-karahi', restaurantId: 'chatkhara', name: 'Mutton Karahi', nameUrdu: 'مٹن کڑاہی', pricePKR: 2800, category: 'Handi & Karahi', description: 'Fresh tender mutton cooked in rich tomato gravy', descriptionUrdu: 'تازہ مٹن کی روایتی کڑاہی' },

  // Chinese
  { id: 'chatkhara-special-chowmein', restaurantId: 'chatkhara', name: 'Chatkhara Special Chowmein', nameUrdu: 'چٹخارہ اسپیشل چاؤمین', pricePKR: 950, category: 'Chinese', description: 'Wok tossed noodles with chicken, prawns and fresh veggies', descriptionUrdu: 'چکن اور پرانز کے ساتھ چاؤمین' },
  { id: 'chicken-chowmein', restaurantId: 'chatkhara', name: 'Chicken Chowmein', nameUrdu: 'چکن چاؤمین', pricePKR: 850, category: 'Chinese', description: 'Classic stir-fried noodles with shredded chicken and veggies', descriptionUrdu: 'چکن اور سبزیوں والی چاؤمین' },
  { id: 'egg-fried-rice', restaurantId: 'chatkhara', name: 'Egg Fried Rice', nameUrdu: 'ایگ فرائیڈ رائس', pricePKR: 600, category: 'Chinese', description: 'Aromatic basmati rice tossed with eggs and spring onions', descriptionUrdu: 'انڈے اور ہری پیاز والے فرائیڈ رائس' },
  { id: 'chicken-manchurian', restaurantId: 'chatkhara', name: 'Chicken Manchurian', nameUrdu: 'چکن منچورین', pricePKR: 1000, category: 'Chinese', description: 'Crispy chicken cubes in tangy garlic manchurian gravy', descriptionUrdu: 'گارلک اور ٹماٹو ساس چکن منچورین' },

  // Tandoor, Salads & Raita
  { id: 'roghni-naan', restaurantId: 'chatkhara', name: 'Roghni Naan', nameUrdu: 'روغنی ناں', pricePKR: 100, category: 'Tandoor, Salads & Raita', description: 'Butter glazed sesame tandoori naan', descriptionUrdu: 'تل اور مکھن والا روغنی ناں' },
  { id: 'garlic-naan', restaurantId: 'chatkhara', name: 'Garlic Naan', nameUrdu: 'گارلک ناں', pricePKR: 120, category: 'Tandoor, Salads & Raita', description: 'Fresh minced garlic and butter tandoori naan', descriptionUrdu: 'لہسن اور دیسی گھی والا ناں' },
  { id: 'gol-gappay', restaurantId: 'chatkhara', name: 'Gol Gappay', nameUrdu: 'گول گپے', pricePKR: 300, category: 'Tandoor, Salads & Raita', description: 'Crispy hollow puris served with tangy imli water & chickpeas', descriptionUrdu: 'کھٹے میٹھے پانی والے گول گپے' },
  { id: 'dahi-bhallay', restaurantId: 'chatkhara', name: 'Dahi Bhallay', nameUrdu: 'دہی بھلے', pricePKR: 300, category: 'Tandoor, Salads & Raita', description: 'Lentil dumplings soaked in sweet spiced yogurt', descriptionUrdu: 'میٹھے دہی اور چٹنی والے دہی بھلے' },
];

// --- 2. NOM NOSH FAST FOOD & BURGERS MENU ---
export const NOM_NOSH_MENU: MenuItem[] = [
  // Smash Burgers
  { id: 'classic-beef-smash', restaurantId: 'nom_nosh', name: 'Classic Beef Smash Burger', nameUrdu: 'کلاسک بیف اسماش برگر', pricePKR: 650, category: 'Smash Burgers', description: 'Single smashed beef patty, cheddar cheese, pickles, secret sauce', descriptionUrdu: 'بیف اسماش پیٹی چیز اور ساس کے ساتھ' },
  { id: 'double-beef-smash', restaurantId: 'nom_nosh', name: 'Double Beef Smash Burger', nameUrdu: 'ڈبل بیف اسماش برگر', pricePKR: 850, category: 'Smash Burgers', description: 'Double smashed beef patties, double cheddar cheese, grilled onions', descriptionUrdu: 'ڈبل بیف پیٹی اور پگھلی ہوئی چیز' },
  { id: 'triple-cheese-smash', restaurantId: 'nom_nosh', name: 'Triple Cheese Smash Burger', nameUrdu: 'ٹریپل چیز اسماش برگر', pricePKR: 1050, category: 'Smash Burgers', description: 'Triple smashed beef patties stacked with melted cheese slices', descriptionUrdu: 'تین بیف پیٹیز اور چیڈر چیز' },
  { id: 'jalapeno-smash-burger', restaurantId: 'nom_nosh', name: 'Jalapeno Smash Burger', nameUrdu: 'ہیلاپینیو اسماش برگر', pricePKR: 750, category: 'Smash Burgers', description: 'Spicy smash burger topped with pickled jalapenos and spicy mayo', descriptionUrdu: 'ہیلاپینیو اور اسپائسی مایو والا اسماش برگر' },

  // Zinger Burgers
  { id: 'spicy-zinger-burger', restaurantId: 'nom_nosh', name: 'Spicy Zinger Burger', nameUrdu: 'اسپائسی زنگر برگر', pricePKR: 550, category: 'Zinger Burgers', description: 'Crispy fried thigh fillet with crunchy lettuce and chilli mayo', descriptionUrdu: 'کرسپی چکن زنگر برگر' },
  { id: 'tower-zinger-burger', restaurantId: 'nom_nosh', name: 'Tower Zinger Burger', nameUrdu: 'ٹاور زنگر برگر', pricePKR: 750, category: 'Zinger Burgers', description: 'Double crispy zinger fillet stacked with hash brown and cheese', descriptionUrdu: 'ڈبل زنگر فلے اور ہیش براؤن ٹاور' },
  { id: 'cheese-zinger-supreme', restaurantId: 'nom_nosh', name: 'Cheese Zinger Supreme', nameUrdu: 'چیز زنگر سپریم', pricePKR: 650, category: 'Zinger Burgers', description: 'Zinger fillet layered with melted cheese slice and garlic sauce', descriptionUrdu: 'چیز اور گارلک ساس والا زنگر' },
  { id: 'bbq-zinger-burger', restaurantId: 'nom_nosh', name: 'BBQ Zinger Burger', nameUrdu: 'بی بی کیو زنگر برگر', pricePKR: 600, category: 'Zinger Burgers', description: 'Crispy zinger fillet tossed in smoky BBQ sauce', descriptionUrdu: 'سموکی بی بی کیو ساس زنگر' },

  // Crispy Chicken Wings
  { id: 'hot-crispy-wings-6', restaurantId: 'nom_nosh', name: 'Hot & Crispy Wings (6 pcs)', nameUrdu: 'ہاٹ اینڈ کرسپی ونگز (۶ عدد)', pricePKR: 500, category: 'Crispy Chicken Wings', description: '6 pieces golden crispy fried chicken wings with dip', descriptionUrdu: '۶ عدد گولڈن کرسپی ونگز' },
  { id: 'honey-bbq-wings-6', restaurantId: 'nom_nosh', name: 'Honey BBQ Wings (6 pcs)', nameUrdu: 'ہنی بی بی کیو ونگز (۶ عدد)', pricePKR: 600, category: 'Crispy Chicken Wings', description: '6 pieces wings glazed in sweet honey BBQ sauce', descriptionUrdu: '۶ عدد میٹھے ہنی بی بی کیو ونگز' },
  { id: 'buffalo-spicy-wings-6', restaurantId: 'nom_nosh', name: 'Buffalo Spicy Wings (6 pcs)', nameUrdu: 'بفیلو اسپائسی ونگز (۶ عدد)', pricePKR: 600, category: 'Crispy Chicken Wings', description: '6 pieces fiery buffalo hot sauce coated wings', descriptionUrdu: '۶ عدد تیز اسپائسی بفیلو ونگز' },
  { id: 'dynamite-wings', restaurantId: 'nom_nosh', name: 'Dynamite Wings', nameUrdu: 'ڈائنامائٹ ونگز', pricePKR: 650, category: 'Crispy Chicken Wings', description: 'Crispy wings tossed in signature spicy dynamite sauce', descriptionUrdu: 'ڈائنامائٹ ساس والے کرسپی ونگز' },

  // Loaded Fries
  { id: 'nom-nosh-loaded-fries', restaurantId: 'nom_nosh', name: 'Nom Nosh Loaded Fries', nameUrdu: 'نوم نوش لوڈڈ فرائز', pricePKR: 550, category: 'Loaded Fries', description: 'Fries topped with melted cheese, chicken chunks & special sauce', descriptionUrdu: 'چیز اور چکن سے بھرپور لوڈڈ فرائز' },
  { id: 'cheesy-beef-loaded-fries', restaurantId: 'nom_nosh', name: 'Cheesy Beef Loaded Fries', nameUrdu: 'چیزی بیف لوڈڈ فرائز', pricePKR: 700, category: 'Loaded Fries', description: 'Fries loaded with minced smash beef, jalapenos and liquid cheese', descriptionUrdu: 'قیمہ بیف اور پگھلی چیز فرائز' },
  { id: 'zinger-loaded-fries', restaurantId: 'nom_nosh', name: 'Zinger Loaded Fries', nameUrdu: 'زنگر لوڈڈ فرائز', pricePKR: 600, category: 'Loaded Fries', description: 'Crispy fries topped with diced zinger chunks & spicy mayo', descriptionUrdu: 'کرسپی زنگر کے ٹکڑے اور ساس فرائز' },

  // Drinks
  { id: 'mint-margarita', restaurantId: 'nom_nosh', name: 'Chilled Mint Margarita', nameUrdu: 'منٹ مارگریٹا', pricePKR: 300, category: 'Mint Margaritas & Drinks', description: 'Refreshing blended mint, lemon and soda chiller', descriptionUrdu: 'تازہ پودینہ اور لیموں کا مارگریٹا' },
  { id: 'lemon-lime-fizzer', restaurantId: 'nom_nosh', name: 'Lemon Lime Fizzer', nameUrdu: 'لیموں لائم فزر', pricePKR: 250, category: 'Mint Margaritas & Drinks', description: 'Sparkling citrus soda drink', descriptionUrdu: 'ٹھنڈا لیموں کا شربت' },
  { id: 'soft-drink-nn', restaurantId: 'nom_nosh', name: 'Soft Drink (Can)', nameUrdu: 'سافٹ ڈرنک (کین)', pricePKR: 150, category: 'Mint Margaritas & Drinks', description: 'Chilled Pepsi / 7Up / Mirinda Can', descriptionUrdu: 'ٹھنڈا ڈبہ ڈرنک' },

  // Combos
  { id: 'zinger-combo-deal', restaurantId: 'nom_nosh', name: 'Zinger Combo Deal', nameUrdu: 'زنگر کومبو ڈیل', pricePKR: 850, category: 'Special Fast Food Combos', description: '1 Spicy Zinger + Regular Fries + Soft Drink', descriptionUrdu: 'زنگر برگر + فرائز + ڈرنک' },
  { id: 'smash-burger-combo', restaurantId: 'nom_nosh', name: 'Smash Burger Combo', nameUrdu: 'اسماش برگر کومبو', pricePKR: 1200, category: 'Special Fast Food Combos', description: '1 Double Smash Burger + Loaded Fries + Mint Margarita', descriptionUrdu: 'ڈبل اسماش برگر + لوڈڈ فرائز + منٹ مارگریٹا' },
  { id: 'family-fast-food-feast', restaurantId: 'nom_nosh', name: 'Family Fast Food Feast', nameUrdu: 'فیملی فاسٹ فوڈ فیسٹ', pricePKR: 2800, category: 'Special Fast Food Combos', description: '2 Zingers + 2 Smash Burgers + 6 Wings + 1.5L Soft Drink', descriptionUrdu: '۲ زنگر + ۲ اسماش برگر + ۶ ونگز + ۱.۵ لیٹر ڈرنک' },
];

// --- 3. LAHORI TIKKA & KEBAB HOUSE MENU ---
export const LAHORI_TIKKA_MENU: MenuItem[] = [
  // Tikka
  { id: 'lahori-tikka-chest', restaurantId: 'lahori_tikka', name: 'Lahori Chicken Tikka Chest', nameUrdu: 'لاہوری چکن تکہ چیسٹ', pricePKR: 550, category: 'Chicken Tikka & BBQ', description: 'Charcoal roasted juicy breast piece marinated in Lahori spices', descriptionUrdu: 'کوئلوں پر بھنا سینے کا مسالہ دار تکہ' },
  { id: 'lahori-tikka-leg', restaurantId: 'lahori_tikka', name: 'Lahori Chicken Tikka Leg', nameUrdu: 'لاہوری چکن تکہ لیگ', pricePKR: 500, category: 'Chicken Tikka & BBQ', description: 'Charcoal grilled tender chicken leg piece', descriptionUrdu: 'کوئلوں کا بھنا ران کا تکہ' },
  { id: 'malai-tikka-piece', restaurantId: 'lahori_tikka', name: 'Malai Tikka Piece', nameUrdu: 'ملائی تکہ پیس', pricePKR: 600, category: 'Chicken Tikka & BBQ', description: 'Creamy white marinade charcoal grilled chicken quarter', descriptionUrdu: 'کریمی ملائی والا چکن تکہ' },
  { id: 'kastori-chicken-tikka', restaurantId: 'lahori_tikka', name: 'Kastori Chicken Tikka', nameUrdu: 'کستوری چکن تکہ', pricePKR: 650, category: 'Chicken Tikka & BBQ', description: 'Fenugreek and saffron spiced flame roasted tikka', descriptionUrdu: 'میتھی اور زفران کا مسالہ تکہ' },

  // Kebabs
  { id: 'special-beef-seekh-kebab', restaurantId: 'lahori_tikka', name: 'Special Beef Seekh Kebab (4 pcs)', nameUrdu: 'اسپیشل بیف سیخ کباب (۴ عدد)', pricePKR: 800, category: 'Beef Seekh Kebabs & BBQ', description: '4 pieces juicy minced beef skewer kebabs', descriptionUrdu: '۴ عدد کوئلے کے بیف سیخ کباب' },
  { id: 'mutton-seekh-kebab-4', restaurantId: 'lahori_tikka', name: 'Mutton Seekh Kebab (4 pcs)', nameUrdu: 'مٹن سیخ کباب (۴ عدد)', pricePKR: 1200, category: 'Beef Seekh Kebabs & BBQ', description: '4 pieces rich spiced mutton minced skewers', descriptionUrdu: '۴ عدد دیسی مٹن سیخ کباب' },
  { id: 'reshmi-kebab-4', restaurantId: 'lahori_tikka', name: 'Reshmi Kebab (4 pcs)', nameUrdu: 'ریشمی کباب (۴ عدد)', pricePKR: 850, category: 'Beef Seekh Kebabs & BBQ', description: '4 pieces velvety smooth chicken minced kebabs', descriptionUrdu: '۴ عدد نرم ریشمی چکن کباب' },
  { id: 'gola-kebab-4', restaurantId: 'lahori_tikka', name: 'Gola Kebab (4 pcs)', nameUrdu: 'گولا کباب (۴ عدد)', pricePKR: 800, category: 'Beef Seekh Kebabs & BBQ', description: '4 round melt-in-mouth spiced meat kebabs', descriptionUrdu: '۴ عدد مسالہ دار گول کباب' },

  // Specialties
  { id: 'brain-masala-fry', restaurantId: 'lahori_tikka', name: 'Brain Masala Fry', nameUrdu: 'بھیجا مسالہ فرائی', pricePKR: 1100, category: 'Specialties & Brain Masala', description: 'Sizzling tawa fried goat brain with butter and herbs', descriptionUrdu: 'مکھن اور مصالحوں میں تلا بھیجا مسالہ' },
  { id: 'lahori-fish-fry', restaurantId: 'lahori_tikka', name: 'Lahori Fish Fry', nameUrdu: 'لاہوری فش فرائی', pricePKR: 1400, category: 'Specialties & Brain Masala', description: 'Traditional besan and ajwain coated deep fried fish', descriptionUrdu: 'اجوائن اور بیسن والی روایتی لاہوری فش' },
  { id: 'special-katakat', restaurantId: 'lahori_tikka', name: 'Special Katakat', nameUrdu: 'اسپیشل ٹکا ٹک (کٹا کٹ)', pricePKR: 1200, category: 'Specialties & Brain Masala', description: 'Fresh brain, kidneys & chops chopped on tawa', descriptionUrdu: 'توے کا گرما گرم کٹا کٹ' },
  { id: 'tawa-qeema-fry', restaurantId: 'lahori_tikka', name: 'Tawa Qeema Fry', nameUrdu: 'توا قیمہ فرائی', pricePKR: 950, category: 'Specialties & Brain Masala', description: 'Coarse hand minced beef fried on tawa with green chillies', descriptionUrdu: 'توے پر بھنا مسالہ دار قیمہ' },

  // Tandoor
  { id: 'special-roghni-naan-lt', restaurantId: 'lahori_tikka', name: 'Special Roghni Naan', nameUrdu: 'اسپیشل روغنی ناں', pricePKR: 100, category: 'Tandoor & Breads', description: 'Fresh sesame & ghee glazed clay oven naan', descriptionUrdu: 'تل اور دیسی گھی والا روغنی ناں' },
  { id: 'garlic-butter-naan', restaurantId: 'lahori_tikka', name: 'Garlic Butter Naan', nameUrdu: 'گارلک بٹر ناں', pricePKR: 120, category: 'Tandoor & Breads', description: 'Fresh minced garlic and butter topped naan', descriptionUrdu: 'لہسن اور مکھن والا ناں' },
  { id: 'kalonji-naan', restaurantId: 'lahori_tikka', name: 'Kalonji Naan', nameUrdu: 'کلونجی ناں', pricePKR: 110, category: 'Tandoor & Breads', description: 'Naan sprinkled with black seed (kalonji)', descriptionUrdu: 'شفاء بخش کلونجی والا ناں' },
  { id: 'khameeri-roti', restaurantId: 'lahori_tikka', name: 'Khameeri Roti', nameUrdu: 'خمیری روٹی', pricePKR: 40, category: 'Tandoor & Breads', description: 'Traditional fluffy sourdough tandoori roti', descriptionUrdu: 'نرم و ملائم خمیری روٹی' },

  // Sides & Chutney
  { id: 'special-lahori-imli-chutney', restaurantId: 'lahori_tikka', name: 'Special Lahori Imli Chutney', nameUrdu: 'اسپیشل لاہوری املی چٹنی', pricePKR: 120, category: 'Sides & Chutney', description: 'Tangy tamarind & dried plum chutney bowl', descriptionUrdu: 'کھٹی میٹھی املی اور آلو بخارے کی چٹنی' },
  { id: 'mint-raita-lt', restaurantId: 'lahori_tikka', name: 'Mint Raita', nameUrdu: 'پودینہ رائتہ', pricePKR: 100, category: 'Sides & Chutney', description: 'Fresh yogurt dip infused with mint and cumin', descriptionUrdu: 'پودینے اور زیرے کا دہی رائتہ' },
  { id: 'plum-chutney', restaurantId: 'lahori_tikka', name: 'Aloo Bukhara Chutney', nameUrdu: 'آلو بخارا چٹنی', pricePKR: 150, category: 'Sides & Chutney', description: 'Sweet thick dried plum chutney', descriptionUrdu: 'میٹھی اور لذت دار آلو بخارے کی چٹنی' },
];

export const MARIAM_ISP_MENU: MenuItem[] = [
  { id: 'isp-basic-20', restaurantId: 'mariam_isp', name: 'Starter Fibre 20 Mbps', nameUrdu: 'اسٹارٹر فائبر ۲۰ ایم بی پی ایس', pricePKR: 2000, category: 'Fibre Packages & Upgrades', description: 'Unlimited 20 Mbps Fibre Broadband + Free Dual-band Router', descriptionUrdu: 'لا محدود ۲۰ ایم بی فائبر براڈبینڈ' },
  { id: 'isp-ultra-50', restaurantId: 'mariam_isp', name: 'Ultra Fibre 50 Mbps', nameUrdu: 'الٹرا فائبر ۵۰ ایم بی پی ایس', pricePKR: 3500, category: 'Fibre Packages & Upgrades', description: '50 Mbps Low Latency Gaming & 4K Streaming Fibre', descriptionUrdu: '۵۰ ایم بی فاسٹ گیمنگ انٹرنیٹ' },
  { id: 'isp-giga-100', restaurantId: 'mariam_isp', name: 'Giga Fibre 100 Mbps', nameUrdu: 'گیگا فائبر ۱۰۰ ایم بی پی ایس', pricePKR: 5500, category: 'Fibre Packages & Upgrades', description: '100 Mbps Enterprise Unlimited Fibre Connection', descriptionUrdu: '۱۰۰ ایم بی انٹرپرائز فائبر انٹرنیٹ' },
  { id: 'isp-static-ip', restaurantId: 'mariam_isp', name: 'Static Public IPv4 Address', nameUrdu: 'اسٹیٹک آئی پی', pricePKR: 500, category: 'Account Balance & Billing Inquiries', description: 'Dedicated static IP address for remote access and CCTV', descriptionUrdu: 'ڈیڈیکیٹڈ اسٹیٹک آئی پی ایڈریس' },
  { id: 'isp-router-upgrade', restaurantId: 'mariam_isp', name: 'Wi-Fi 6 Mesh Router Upgrade', nameUrdu: 'وایو فائو ۶ میش راؤٹر', pricePKR: 4500, category: 'Router & Signal Troubleshooting', description: 'High power dual-band Wi-Fi 6 Mesh router unit', descriptionUrdu: 'وائی فائی ۶ ڈبل بینڈ میش راؤٹر' },
];

export const SUPER_IDEAL_BAKERS_MENU: MenuItem[] = [
  // FEAST FLAVOURS (Pizzas)
  { id: 'sib-chicken-tikka-pizza', restaurantId: 'super_ideal_bakers', name: 'Chicken Tikka Pizza', nameUrdu: 'چکن تکہ پیزا', pricePKR: 950, category: 'FEAST FLAVOURS (Pizzas)', description: 'Chicken Tikka, onions, lots of cheese', descriptionUrdu: 'چکن تکہ، پیاز اور وافر چیز' },
  { id: 'sib-chicken-fajita-pizza', restaurantId: 'super_ideal_bakers', name: 'Chicken Fajita Pizza', nameUrdu: 'چکن فجیتا پیزا', pricePKR: 950, category: 'FEAST FLAVOURS (Pizzas)', description: 'Marinated chicken, onions, green pepper, spices, lots of cheese', descriptionUrdu: 'میرینیٹڈ چکن، شملہ مرچ، پیاز اور چیز' },
  { id: 'sib-fajita-sicilian-pizza', restaurantId: 'super_ideal_bakers', name: 'Fajita Sicilian Pizza', nameUrdu: 'فجیتا سسلین پیزا', pricePKR: 1000, category: 'FEAST FLAVOURS (Pizzas)', description: 'Fajita chicken, onions, green pepper, olives, lots of cheese', descriptionUrdu: 'فجیتا چکن، زیتون، شملہ مرچ اور چیز' },
  { id: 'sib-chicken-supreme-pizza', restaurantId: 'super_ideal_bakers', name: 'Chicken Supreme Pizza', nameUrdu: 'چکن سپریم پیزا', pricePKR: 1150, category: 'FEAST FLAVOURS (Pizzas)', description: 'Fajita, Tikka, Sausages, smoked chicken, mushrooms, onions, green pepper, olives, lots of cheese', descriptionUrdu: 'تکہ، فجیتا، سوسیجز، مشルーム اور زیتون' },
  { id: 'sib-cheese-lovers-pizza', restaurantId: 'super_ideal_bakers', name: 'Cheese Lovers Pizza', nameUrdu: 'چیز لوورز پیزا', pricePKR: 850, category: 'FEAST FLAVOURS (Pizzas)', description: 'Classic cheese and tomato base', descriptionUrdu: 'خالص چیڈر اور موزرَیلا چیز پیزا' },
  { id: 'sib-very-veggie-pizza', restaurantId: 'super_ideal_bakers', name: 'Very Veggie Pizza', nameUrdu: 'ویری ویجی پیزا', pricePKR: 800, category: 'FEAST FLAVOURS (Pizzas)', description: 'Tomatoes, onions, mushrooms, black olives, green pepper, lots of cheese', descriptionUrdu: 'تازہ سبزیاں، زیتون اور پگھلی ہوئی چیز' },

  // SPECIAL PIZZAS
  { id: 'sib-super-ideal-special-pizza', restaurantId: 'super_ideal_bakers', name: 'Super Ideal Special Pizza', nameUrdu: 'سپر آئیڈیل اسپیشل پیزا', pricePKR: 1250, category: 'SPECIAL PIZZAS', description: 'Chicken tikka, fajita, smoked, sausages, onions, green pepper, mushrooms, black olives, ranch burger sauce', descriptionUrdu: 'سپر آئیڈیل سیکرٹ رینچ ساس اور مکس بی بی کیو' },
  { id: 'sib-shahi-pizza', restaurantId: 'super_ideal_bakers', name: 'Shahi Pizza', nameUrdu: 'شاہی پیزا', pricePKR: 1150, category: 'SPECIAL PIZZAS', description: 'Creamy ranch sauce, tikka, onions, lots of cheese', descriptionUrdu: 'کریمی رینچ ساس، چکن تکہ اور چیز' },
  { id: 'sib-bon-fire-pizza', restaurantId: 'super_ideal_bakers', name: 'Bon Fire Pizza', nameUrdu: 'بون فائر پیزا', pricePKR: 1200, category: 'SPECIAL PIZZAS', description: 'Bon fire sauce, fajita, onions, green pepper, jalapeno, tomatoes, lots of cheese', descriptionUrdu: 'اسپائسی بون فائر ساس، ہیلاپینیو اور فجیتا' },
  { id: 'sib-cheese-kebab-pizza', restaurantId: 'super_ideal_bakers', name: 'Cheese Kebab Pizza', nameUrdu: 'چیز کباب پیزا', pricePKR: 1250, category: 'SPECIAL PIZZAS', description: 'Special sauce, steak kebab, onions, jalapeno, lots of cheese', descriptionUrdu: 'اسپیک کباب، ہیلاپینیو اور چیز' },
  { id: 'sib-extra-pizza-topping', restaurantId: 'super_ideal_bakers', name: 'Extra Pizza Topping', nameUrdu: 'ایکسٹرا پیزا ٹاپنگ', pricePKR: 60, category: 'SPECIAL PIZZAS', description: 'Extra Cheese, Mushrooms, Olives or Meat topping', descriptionUrdu: 'ایکسٹرا چیز یا ٹاپنگ' },

  // BURGERS
  { id: 'sib-zinger-burger', restaurantId: 'super_ideal_bakers', name: 'Zinger Burger', nameUrdu: 'زنگر برگر', pricePKR: 180, category: 'BURGERS', description: 'Crispy fried Zinger fillet, mayo, fresh lettuce in toasted bun', descriptionUrdu: 'کرسپی زنگر فلے برگر' },
  { id: 'sib-chicken-burger', restaurantId: 'super_ideal_bakers', name: 'Chicken Burger', nameUrdu: 'چکن برگر', pricePKR: 170, category: 'BURGERS', description: 'Seasoned chicken patty, crisp lettuce, house mayo', descriptionUrdu: 'جوسی چکن پیٹی برگر' },
  { id: 'sib-tower-burger', restaurantId: 'super_ideal_bakers', name: 'Tower Burger', nameUrdu: 'ٹاور برگر', pricePKR: 300, category: 'BURGERS', description: 'Double crispy fillet stacked with cheese slice & hash brown', descriptionUrdu: 'ڈبل کرسپی فلے اور چیز ٹاور برگر' },
  { id: 'sib-super-ideal-special-burger', restaurantId: 'super_ideal_bakers', name: 'Super Ideal Special Burger', nameUrdu: 'سپر آئیڈیل اسپیشل برگر', pricePKR: 399, category: 'BURGERS', description: 'Loaded signature burger with extra chicken, cheese slice & secret sauce', descriptionUrdu: 'سپر آئیڈیل لودڈ اسپیشل برگر' },
  { id: 'sib-extra-cheese-slice-burger', restaurantId: 'super_ideal_bakers', name: 'Extra Cheese Slice', nameUrdu: 'ایکسٹرا چیز سلائس', pricePKR: 30, category: 'BURGERS', description: 'Melted cheddar cheese slice', descriptionUrdu: 'چیڈر چیز سلائس' },

  // SANDWICHES
  { id: 'sib-supreme-sandwich', restaurantId: 'super_ideal_bakers', name: 'Supreme Sandwich', nameUrdu: 'سپریم سینڈوچ', pricePKR: 150, category: 'SANDWICHES', description: 'Grilled bread stuffed with shredded supreme chicken & mayo', descriptionUrdu: 'سپریم چکن گرلڈ سینڈوچ' },
  { id: 'sib-fajita-sandwich', restaurantId: 'super_ideal_bakers', name: 'Fajita Sandwich', nameUrdu: 'فجیتا سینڈوچ', pricePKR: 150, category: 'SANDWICHES', description: 'Spiced fajita chicken filling in plain or bran bread', descriptionUrdu: 'فجیتا چکن سینڈوچ' },
  { id: 'sib-tikka-sandwich', restaurantId: 'super_ideal_bakers', name: 'Tikka Sandwich', nameUrdu: 'تکہ سینڈوچ', pricePKR: 150, category: 'SANDWICHES', description: 'Smoky chicken tikka chunks with house dressing', descriptionUrdu: 'چکن تکہ سینڈوچ' },
  { id: 'sib-bbq-sandwich', restaurantId: 'super_ideal_bakers', name: 'BBQ Sandwich', nameUrdu: 'بی بی کیو سینڈوچ', pricePKR: 150, category: 'SANDWICHES', description: 'Flame grilled BBQ chicken sandwich', descriptionUrdu: 'بی بی کیو چکن سینڈوچ' },
  { id: 'sib-special-sandwich-cheese', restaurantId: 'super_ideal_bakers', name: 'Special Sandwich (with Cheese)', nameUrdu: 'اسپیک سینڈوچ (چیز کے ساتھ)', pricePKR: 180, category: 'SANDWICHES', description: 'Extra loaded grilled chicken sandwich topped with melted cheese', descriptionUrdu: 'چیزی اسپیشل گرلڈ سینڈوچ' },

  // SHAWARMA & PRATHA ROLL
  { id: 'sib-pratha-roll', restaurantId: 'super_ideal_bakers', name: 'Pratha Roll', nameUrdu: 'پراٹھا رول', pricePKR: 110, category: 'SHAWARMA & PRATHA ROLL', description: 'Crisp paratha wrapped with seasoned chicken & garlic sauce', descriptionUrdu: 'کرسپی پراٹھا چکن رول' },
  { id: 'sib-chicken-shawarma', restaurantId: 'super_ideal_bakers', name: 'Chicken Shawarma', nameUrdu: 'چکن شوارما', pricePKR: 100, category: 'SHAWARMA & PRATHA ROLL', description: 'Traditional pita wrap filled with slow roasted chicken & mayo', descriptionUrdu: 'کلاسک چکن شوارما' },
  { id: 'sib-zinger-shawarma', restaurantId: 'super_ideal_bakers', name: 'Zinger Shawarma', nameUrdu: 'زنگر شوارما', pricePKR: 140, category: 'SHAWARMA & PRATHA ROLL', description: 'Crispy zinger strips in shawarma wrap with hot sauce', descriptionUrdu: 'کرسپی زنگر شوارما' },
  { id: 'sib-malai-boti-shawarma', restaurantId: 'super_ideal_bakers', name: 'Malai Boti Shawarma', nameUrdu: 'ملائی بوٹی شوارما', pricePKR: 140, category: 'SHAWARMA & PRATHA ROLL', description: 'Tender creamy malai boti shawarma wrap', descriptionUrdu: 'ملائی بوٹی شوارما' },
  { id: 'sib-platter-shawarma', restaurantId: 'super_ideal_bakers', name: 'Platter Shawarma', nameUrdu: 'پلیٹر شوارما', pricePKR: 180, category: 'SHAWARMA & PRATHA ROLL', description: 'Deconstructed shawarma platter with double chicken, salad & pita', descriptionUrdu: 'اوپن پلیٹر شوارما' },

  // PASTA
  { id: 'sib-alfredo-pasta', restaurantId: 'super_ideal_bakers', name: 'Alfredo Pasta', nameUrdu: 'الفریڈو پاستا', pricePKR: 350, category: 'PASTA', description: 'Creamy white alfredo fettuccine pasta with grilled chicken slices', descriptionUrdu: 'کریمی الفریڈو چکن پاستا' },

  // SALADS
  { id: 'sib-russian-salad', restaurantId: 'super_ideal_bakers', name: 'Russian Salad', nameUrdu: 'رشین سلاد', pricePKR: 600, category: 'SALADS', description: 'Creamy sweet Russian salad with apples, peas, pineapple & mayo (Per Kg)', descriptionUrdu: 'روایتی کریمی رشین سلاد' },
  { id: 'sib-caesar-salad', restaurantId: 'super_ideal_bakers', name: 'Caesar Salad', nameUrdu: 'سیزر سلاد', pricePKR: 600, category: 'SALADS', description: 'Crisp iceberg lettuce, croutons, parmesan & Caesar dressing (Per Kg)', descriptionUrdu: 'تازہ آئس برگ اور چیز سیزر سلاد' },
];

export const ALL_RESTAURANTS_MENUS: Record<RestaurantId, MenuItem[]> = {
  chatkhara: CHATKHARA_MENU,
  nom_nosh: NOM_NOSH_MENU,
  lahori_tikka: LAHORI_TIKKA_MENU,
  mariam_isp: MARIAM_ISP_MENU,
  super_ideal_bakers: SUPER_IDEAL_BAKERS_MENU,
};

export function getItemPrice(itemName: string, restaurantId?: string): number {
  if (!itemName) return 500;
  const normalized = itemName.toLowerCase().trim();

  // Pick target menu list
  let targetMenu: MenuItem[] = [];
  if (restaurantId && ALL_RESTAURANTS_MENUS[restaurantId as RestaurantId]) {
    targetMenu = ALL_RESTAURANTS_MENUS[restaurantId as RestaurantId];
  } else {
    targetMenu = [...CHATKHARA_MENU, ...NOM_NOSH_MENU, ...LAHORI_TIKKA_MENU];
  }

  // Exact or substring match
  const found = targetMenu.find((item) => {
    const itemNorm = item.name.toLowerCase();
    return normalized.includes(itemNorm) || itemNorm.includes(normalized);
  });

  if (found) return found.pricePKR;

  // Search across ALL menus if not found in specific restaurant menu
  const globalFound = [...CHATKHARA_MENU, ...NOM_NOSH_MENU, ...LAHORI_TIKKA_MENU].find((item) => {
    const itemNorm = item.name.toLowerCase();
    return normalized.includes(itemNorm) || itemNorm.includes(normalized);
  });

  if (globalFound) return globalFound.pricePKR;

  // Key word fallbacks
  if (normalized.includes('karahi')) return 1400;
  if (normalized.includes('handi')) return 1300;
  if (normalized.includes('burger') || normalized.includes('smash') || normalized.includes('zinger')) return 650;
  if (normalized.includes('wings')) return 550;
  if (normalized.includes('fries') || normalized.includes('loaded')) return 400;
  if (normalized.includes('tikka')) return 550;
  if (normalized.includes('kebab') || normalized.includes('kabab')) return 800;
  if (normalized.includes('brain') || normalized.includes('bheja') || normalized.includes('katakat')) return 1100;
  if (normalized.includes('margarita') || normalized.includes('drink')) return 250;
  if (normalized.includes('combo') || normalized.includes('deal') || normalized.includes('platter')) return 1200;
  if (normalized.includes('naan')) return 100;
  if (normalized.includes('roti') || normalized.includes('chapatti')) return 40;

  return 500; // default fallback
}
