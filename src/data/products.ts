export type CategoryId = 'audio' | 'mobile' | 'computers' | 'gadgets'

export interface Category {
  id: CategoryId
  name: string
}

export interface Product {
  id: string
  name: string
  brand: string
  category: CategoryId
  price: number
  oldPrice?: number
  rating: number
  reviews: number
  image: string
  badge?: 'Хит' | 'Новинка'
  stock: number
  summary: string
  description: string
  specs: [label: string, value: string][]
}

export const categories: Category[] = [
  { id: 'audio', name: 'Аудио' },
  { id: 'mobile', name: 'Смартфоны и планшеты' },
  { id: 'computers', name: 'Компьютеры' },
  { id: 'gadgets', name: 'Гаджеты' },
]

export const products: Product[] = [
  {
    id: 'aura-studio-anc',
    name: 'Наушники Aura Studio ANC',
    brand: 'Aura',
    category: 'audio',
    price: 54990,
    oldPrice: 64990,
    rating: 4.8,
    reviews: 214,
    image: '/images/headphones.webp',
    badge: 'Хит',
    stock: 14,
    summary: 'Полноразмерные беспроводные наушники с активным шумоподавлением.',
    description:
      'Мягкие амбушюры с памятью формы, гибридное шумоподавление и 40-мм драйверы с глубоким басом. Режим прозрачности включается касанием, а быстрая зарядка за 10 минут даёт 5 часов музыки.',
    specs: [
      ['Тип', 'Полноразмерные, закрытые'],
      ['Подключение', 'Bluetooth 5.3, USB-C, 3,5 мм'],
      ['Шумоподавление', 'Активное, гибридное'],
      ['Автономность', 'До 40 часов'],
      ['Вес', '254 г'],
    ],
  },
  {
    id: 'aura-buds-pro',
    name: 'TWS-наушники Aura Buds Pro',
    brand: 'Aura',
    category: 'audio',
    price: 29990,
    rating: 4.6,
    reviews: 389,
    image: '/images/earbuds.webp',
    badge: 'Новинка',
    stock: 32,
    summary: 'Компактные вкладыши с шумоподавлением и беспроводной зарядкой кейса.',
    description:
      'Три пары амбушюр в комплекте, защита IPX4 от пота и брызг, мультиподключение к двум устройствам. Кейс заряжается по проводу или на любой Qi-подставке.',
    specs: [
      ['Тип', 'Внутриканальные TWS'],
      ['Подключение', 'Bluetooth 5.3, мультипоинт'],
      ['Защита', 'IPX4'],
      ['Автономность', '8 ч + 24 ч с кейсом'],
      ['Зарядка кейса', 'USB-C, Qi'],
    ],
  },
  {
    id: 'boom-go',
    name: 'Портативная колонка Boom Go',
    brand: 'Boom',
    category: 'audio',
    price: 34990,
    oldPrice: 39990,
    rating: 4.7,
    reviews: 156,
    image: '/images/speaker.webp',
    stock: 9,
    summary: 'Громкая влагозащищённая колонка для дома, дачи и походов.',
    description:
      'Круговой звук 360°, пассивные излучатели для плотного баса и защита IP67: колонку не страшно уронить в бассейн. Две колонки объединяются в стереопару одной кнопкой.',
    specs: [
      ['Мощность', '30 Вт'],
      ['Защита', 'IP67'],
      ['Автономность', 'До 20 часов'],
      ['Подключение', 'Bluetooth 5.3, USB-C'],
      ['Вес', '680 г'],
    ],
  },
  {
    id: 'nova-x12',
    name: 'Смартфон Nova X12',
    brand: 'Nova',
    category: 'mobile',
    price: 219990,
    oldPrice: 249990,
    rating: 4.7,
    reviews: 512,
    image: '/images/smartphone.webp',
    badge: 'Хит',
    stock: 21,
    summary: 'Флагман с OLED-экраном 120 Гц и тройной камерой 50 Мп.',
    description:
      'Яркий 6,7-дюймовый OLED-экран, восьмиядерный процессор и батарея на 5000 мА·ч, которой хватает на два дня. Основная камера с оптической стабилизацией снимает 4K-видео при 60 кадрах в секунду.',
    specs: [
      ['Экран', '6,7″ OLED, 120 Гц'],
      ['Память', '12 / 256 ГБ'],
      ['Камера', '50 + 12 + 10 Мп'],
      ['Аккумулятор', '5000 мА·ч, 67 Вт'],
      ['Защита', 'IP68'],
    ],
  },
  {
    id: 'nova-tab-11',
    name: 'Планшет Nova Tab 11',
    brand: 'Nova',
    category: 'mobile',
    price: 159990,
    rating: 4.5,
    reviews: 98,
    image: '/images/tablet.webp',
    stock: 6,
    summary: 'Лёгкий планшет для учёбы, кино и заметок от руки.',
    description:
      'Экран 11 дюймов с частотой 90 Гц и поддержкой стилуса, четыре динамика и металлический корпус толщиной 6,4 мм. Подходит для видеозвонков, чтения и рисования.',
    specs: [
      ['Экран', '11″ IPS, 2560×1600, 90 Гц'],
      ['Память', '8 / 128 ГБ, microSD'],
      ['Аккумулятор', '8000 мА·ч'],
      ['Звук', '4 динамика'],
      ['Вес', '480 г'],
    ],
  },
  {
    id: 'vertex-air-14',
    name: 'Ноутбук Vertex Air 14',
    brand: 'Vertex',
    category: 'computers',
    price: 489990,
    rating: 4.9,
    reviews: 87,
    image: '/images/laptop.webp',
    badge: 'Новинка',
    stock: 4,
    summary: 'Тонкий алюминиевый ноутбук для работы и творчества.',
    description:
      'Яркий 14-дюймовый экран 2,8K, 16 ГБ оперативной памяти и быстрый SSD на 1 ТБ. Пассивное охлаждение без вентилятора делает ноутбук полностью бесшумным, а батареи хватает на весь рабочий день.',
    specs: [
      ['Экран', '14″ 2,8K, 120 Гц'],
      ['Процессор', '8 ядер'],
      ['Память', '16 ГБ / SSD 1 ТБ'],
      ['Автономность', 'До 18 часов'],
      ['Вес', '1,24 кг'],
    ],
  },
  {
    id: 'vertex-view-27',
    name: 'Монитор Vertex View 27 QHD',
    brand: 'Vertex',
    category: 'computers',
    price: 139990,
    oldPrice: 154990,
    rating: 4.6,
    reviews: 143,
    image: '/images/monitor.webp',
    stock: 11,
    summary: '27-дюймовый IPS-монитор с разрешением 2560×1440 и частотой 165 Гц.',
    description:
      'Точная цветопередача для работы с фото и плавная картинка для игр. Подставка регулируется по высоте и наклону, а порт USB-C с зарядкой 65 Вт подключает ноутбук одним кабелем.',
    specs: [
      ['Диагональ', '27″, IPS'],
      ['Разрешение', '2560×1440'],
      ['Частота', '165 Гц'],
      ['Порты', 'USB-C 65 Вт, HDMI 2.1, DP 1.4'],
      ['Цветовой охват', '99% sRGB'],
    ],
  },
  {
    id: 'keyforge-75',
    name: 'Механическая клавиатура Keyforge 75',
    brand: 'Keyforge',
    category: 'computers',
    price: 42990,
    rating: 4.8,
    reviews: 264,
    image: '/images/keyboard.webp',
    badge: 'Хит',
    stock: 18,
    summary: 'Компактная клавиатура 75% с горячей заменой переключателей.',
    description:
      'Линейные переключатели со смазкой, шумоизоляция корпуса и колпачки PBT, которые не затираются. Работает по кабелю, Bluetooth и радиоканалу 2,4 ГГц.',
    specs: [
      ['Формат', '75%, 84 клавиши'],
      ['Переключатели', 'Линейные, hot-swap'],
      ['Подключение', 'USB-C, Bluetooth, 2,4 ГГц'],
      ['Подсветка', 'RGB'],
      ['Аккумулятор', '4000 мА·ч'],
    ],
  },
  {
    id: 'glide-m2',
    name: 'Беспроводная мышь Glide M2',
    brand: 'Glide',
    category: 'computers',
    price: 18990,
    rating: 4.5,
    reviews: 402,
    image: '/images/mouse.webp',
    stock: 40,
    summary: 'Лёгкая беспроводная мышь с точным сенсором для работы и игр.',
    description:
      'Сенсор 26 000 DPI, вес всего 63 г и тефлоновые ножки для плавного скольжения. Одной зарядки хватает примерно на 70 часов.',
    specs: [
      ['Сенсор', 'Оптический, 26 000 DPI'],
      ['Подключение', '2,4 ГГц, Bluetooth'],
      ['Вес', '63 г'],
      ['Автономность', 'До 70 часов'],
      ['Кнопки', '5'],
    ],
  },
  {
    id: 'pulse-watch-3',
    name: 'Смарт-часы Pulse Watch 3',
    brand: 'Pulse',
    category: 'gadgets',
    price: 79990,
    oldPrice: 89990,
    rating: 4.6,
    reviews: 331,
    image: '/images/smartwatch.webp',
    stock: 15,
    summary: 'Часы с AMOLED-экраном, GPS и мониторингом здоровья.',
    description:
      'Пульс, кислород в крови, сон и стресс круглосуточно, более 100 спортивных режимов и встроенный GPS. Отвечайте на уведомления прямо с запястья.',
    specs: [
      ['Экран', '1,43″ AMOLED'],
      ['Датчики', 'Пульс, SpO₂, GPS'],
      ['Защита', '5 ATM'],
      ['Автономность', 'До 10 дней'],
      ['Совместимость', 'Android, iOS'],
    ],
  },
  {
    id: 'lumen-z5',
    name: 'Беззеркальная камера Lumen Z5',
    brand: 'Lumen',
    category: 'gadgets',
    price: 399990,
    rating: 4.9,
    reviews: 64,
    image: '/images/camera.webp',
    stock: 3,
    summary: 'Полнокадровая беззеркалка для фото и 4K-видео.',
    description:
      'Матрица 33 Мп, пятиосевая стабилизация и быстрый автофокус по глазам людей и животных. Компактный корпус с защитой от пыли и влаги легко взять в путешествие.',
    specs: [
      ['Матрица', 'Полный кадр, 33 Мп'],
      ['Видео', '4K 60p, 10 бит'],
      ['Стабилизация', '5 осей'],
      ['Экран', '3″ поворотный, сенсорный'],
      ['Вес', '658 г'],
    ],
  },
  {
    id: 'volt-pad',
    name: 'Геймпад Volt Pad',
    brand: 'Volt',
    category: 'gadgets',
    price: 24990,
    rating: 4.4,
    reviews: 177,
    image: '/images/gamepad.webp',
    badge: 'Новинка',
    stock: 25,
    summary: 'Беспроводной геймпад для ПК, смартфона и консолей.',
    description:
      'Стики на датчиках Холла без дрейфа, вибромоторы и программируемые задние кнопки. Подключается по Bluetooth, радиоканалу или кабелю.',
    specs: [
      ['Совместимость', 'ПК, Android, iOS, консоли'],
      ['Стики', 'На датчиках Холла'],
      ['Подключение', 'Bluetooth, 2,4 ГГц, USB-C'],
      ['Автономность', 'До 30 часов'],
      ['Вес', '240 г'],
    ],
  },
]

export function getProduct(id: string): Product | undefined {
  return products.find((product) => product.id === id)
}

export function getCategory(id: CategoryId): Category {
  return categories.find((category) => category.id === id)!
}
