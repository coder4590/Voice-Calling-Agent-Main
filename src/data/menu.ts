import { MenuItem } from '../types';

export const NOM_NOSH_MENU: MenuItem[] = [
  {
    id: 'zinger-burger',
    name: 'Zinger Burger',
    nameUrdu: 'زنگر برگر',
    pricePKR: 450,
    category: 'Burgers',
    description: 'Crispy fried chicken fillet with fresh lettuce and signature mayo sauce',
    descriptionUrdu: 'کرسپی فرائیڈ چکن، فریش لیٹس اور خصوصی مایو ساس کے ساتھ'
  },
  {
    id: 'chicken-biryani',
    name: 'Chicken Biryani',
    nameUrdu: 'چکن بریانی',
    pricePKR: 350,
    category: 'Rice',
    description: 'Aromatic basmati rice cooked with tender spiced chicken and authentic spices',
    descriptionUrdu: 'خوشبودار باسقتی چاول اور لذیذ چکن کے ساتھ روایت پسند بریانی'
  },
  {
    id: 'family-pizza',
    name: 'Family Pizza (Large)',
    nameUrdu: 'فیملی پیزا (لارج)',
    pricePKR: 1400,
    category: 'Pizza',
    description: 'Large 14-inch pizza loaded with cheese, chicken tikka chunks and bell peppers',
    descriptionUrdu: '۱۴ انچ لارج پیزا، چیز، چکن تکہ اور شملہ مرچ کے ساتھ'
  },
  {
    id: 'regrita-drink',
    name: 'Regrita Drink (1.5L)',
    nameUrdu: 'ریگریٹا ڈرنک (۱.۵ لیٹر)',
    pricePKR: 200,
    category: 'Beverages',
    description: 'Refreshing 1.5 Litre chilled carbonated beverage',
    descriptionUrdu: '۱.۵ لیٹر ٹھنڈا مشروب'
  },
  {
    id: 'french-fries',
    name: 'French Fries',
    nameUrdu: 'فرینچ فرائز',
    pricePKR: 180,
    category: 'Sides',
    description: 'Crispy golden potato fries seasoned with masala',
    descriptionUrdu: 'کرسپی گولڈن آلو کے فرائز مسالے کے ساتھ'
  }
];

export function getItemPrice(itemName: string): number {
  const normalized = itemName.toLowerCase();
  if (normalized.includes('zinger')) return 450;
  if (normalized.includes('biryani')) return 350;
  if (normalized.includes('pizza')) return 1400;
  if (normalized.includes('regrita') || normalized.includes('drink')) return 200;
  if (normalized.includes('fries') || normalized.includes('french')) return 180;
  return 0;
}
