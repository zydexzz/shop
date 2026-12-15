# Импульс — магазин электроники

Демо-магазин на React + Vite + TypeScript, который работает на Cloudflare Workers как статический SPA.
Интерфейс собран на [shadcn/ui](https://ui.shadcn.com) (Base UI) и Tailwind CSS 4, иконки из lucide-react.

- **Каталог**: поиск, фильтр по категориям и сортировка. Состояние хранится в адресе страницы (`?cat=…&q=…&sort=…`).
- **Карточка товара**: описание, характеристики, выбор количества и похожие товары.
- **Корзина** сохраняется в `localStorage`. Доставка бесплатная от 50 000 ₸. Оформление заказа демонстрационное, оплата не подключена.
- **Тема**: светлая или тёмная с переключателем в шапке. По умолчанию берётся системная. Цвета обеих тем заданы переменными в `src/index.css`.
- **Вёрстка mobile first**: две колонки на телефоне, три на планшете, четыре на десктопе.

## Команды

```sh
npm install
npm run dev      # dev-сервер
npm run build    # проверка типов + сборка в .cloudflare/output
npm run preview  # просмотр сборки в рантайме Workers
npm run lint
```

## Деплой

Деплой автоматический: Cloudflare собирает и публикует проект при push в `main`. Вручную деплоить не нужно.

Настройки Worker лежат в `cloudflare.config.ts`.

Статика (страницы, скрипты, фото) отдаётся напрямую, без запуска кода. Маленький Worker из `worker/index.ts` срабатывает только для адресов, которым не соответствует ни один файл: на несуществующие файлы и `/.well-known/` он отвечает 404, а для страниц магазина отдаёт приложение.

При сборке плагин из `config/vite-plugins.ts` встраивает CSS прямо в `index.html` и создаёт файл `_headers` с заголовками безопасности (CSP, HSTS, COOP, запрет встраивания во фреймы) и кэшем для `/assets/` и `/images/`. CSP пропускает только встроенные скрипты из `index.html`, их хэши считаются автоматически.

## Структура

```
src/
  data/products.ts     товары и категории
  cart/                состояние корзины (reducer + context)
  lib/                 роутер, тема, форматирование цен
  index.css            Tailwind и токены светлой и тёмной темы
  components/          шапка, карточка товара, счётчик количества
  components/ui/       компоненты shadcn/ui (кнопка, поле, чипы, список)
  pages/               каталог, товар, корзина, 404
config/vite-plugins.ts предзагрузка баннера, встроенный CSS, заголовки
worker/index.ts        ответы 404 для несуществующих файлов
public/images/         фото товаров в нескольких размерах
public/robots.txt, llms.txt
```

## Фото

Все фото взяты с [Unsplash](https://unsplash.com) по [лицензии Unsplash](https://unsplash.com/license): бесплатное использование, указание автора не обязательно. Фото обрезаны и сжаты в WebP.

У каждого фото товара есть версии шириной 200, 400, 600 и 900 px (`headphones-400.webp` и т. д.), браузер сам выбирает подходящую через `srcset` (`src/lib/images.ts`). У баннера есть широкие версии `hero-800/1200/1600.webp` и квадратная обрезка `hero-square-600/720/900.webp` для телефонов.

Фото кэшируются в браузере на 30 дней, поэтому новое фото сохраняйте под новым именем, а не поверх старого файла.

| Файл | Источник |
| --- | --- |
| hero-*.webp | https://images.unsplash.com/photo-1587831990711-23ca6441447b |
| headphones-*.webp | https://images.unsplash.com/photo-1505740420928-5e560c06d30e |
| earbuds-*.webp | https://images.unsplash.com/photo-1590658268037-6bf12165a8df |
| speaker-*.webp | https://images.unsplash.com/photo-1507878566509-a0dbe19677a5 |
| smartphone-*.webp | https://images.unsplash.com/photo-1511707171634-5f897ff02aa9 |
| tablet-*.webp | https://images.unsplash.com/photo-1561154464-82e9adf32764 |
| laptop-*.webp | https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2 |
| monitor-*.webp | https://images.unsplash.com/photo-1547658718-1cdaa0852790 |
| keyboard-*.webp | https://images.unsplash.com/photo-1618384887929-16ec33fab9ef |
| mouse-*.webp | https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7 |
| smartwatch-*.webp | https://images.unsplash.com/photo-1579586337278-3befd40fd17a |
| camera-*.webp | https://images.unsplash.com/photo-1516035069371-29a1b244cc32 |
| gamepad-*.webp | https://images.unsplash.com/photo-1768166210760-9c9a4299c436 |

Бренды и модели товаров вымышлены.
