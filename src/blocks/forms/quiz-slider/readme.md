## Подключение

```mdx
import QuizSlider from '@/blocks/forms/quiz-slider/QuizSlider.astro';
<QuizSlider />
```

## Название формы

Название формы по умолчанию: **Квиз**. Но можно передавать через пропс: `<QuizSlider formName='Some form name' />`.

## Поля данных

По умолчанию первый слайд открывает квиз, а последний содержит форму. Чтобы начать сразу с выбора автомобиля, используйте первым слайдом такой вопрос.

```json
{
  "id": "model",
  "type": "radio",
  "modelCards": true,
  "title": "Выберите модель",
  "description": "Нажмите на автомобиль, чтобы продолжить.",
  "answerOptions": []
}
```

При пустом `answerOptions` вопрос `model` получает видимые модели из `models.json`. В режиме `modelCards` карточки показывают фото, название, коробку передач, число мест и цену, если она заполнена положительным числом. Если обе характеристики отсутствуют, выводится слоган. На следующих шагах остаётся фото выбранной модели. В заявку передаётся её название.

Для выбора цвета добавьте следом вопрос с `id: "color"`, `type: "radio"` и пустым `answerOptions: []`. Квиз покажет изображения и названия из `colors` выбранной модели и вариант «Любой цвет». При смене модели выбор цвета сбрасывается. Палитра берётся из каталога и не учитывает склад.

### backgroundPosition

Поле `backgroundPosition` позволяет настроить позицию фонового изображения. Поддерживает следующие значения:
- Ключевые слова: `left`, `right`, `center`, `top`, `bottom`
- Процентные значения: `10%`, `20%`, `50%` и т.д.
- Комбинированные значения: `center top`, `left bottom` и т.д.

Если поле не указано, используется значение по умолчанию `center`.

## Пример

```json
[
  {
    "title": "Подберите <b>АВТО</b> с&nbsp;максимальной выгодой от&nbsp;официального дилера в&nbsp;<b>ГОРОДЕ!</b>",
    "description": "<ul><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Подарки при покупке</li><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Автокредит 0.01%</li><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Выгодный Trade-In</li><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Авто в наличии</li><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Официальный дилер</li><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Пишем здесь все, что угодно</li></ul>",
    "backgroundImageUrl": "https://img.upspace.ru/b/jetour/img/models/x90plus/sections/1.webp",
    "backgroundPosition": "center",
    "startButtonText": "Начать подбор авто"
  },
  {
    "id": "model",
    "type": "checkbox",
    "title": "Выберите модель:",
    "answerOptions": [
      "TIGGO 4 PRO",
      "TIGGO 7 PRO",
      "TIGGO 7 PRO MAX",
      "TIGGO 7 PRO MAX AWD",
      "Новый TIGGO 8",
      "TIGGO 8 PRO",
      "TIGGO 8 PRO MAX",
      "Новый TIGGO 8 PRO MAX",
      "ARRIZO 8"
    ],
    "backgroundImageUrl": "https://img.upspace.ru/b/jetour/img/models/t2/sections/1.webp",
    "backgroundPosition": "left center"
  },
  {
    "id": "transmission",
    "type": "radio",
    "title": "Выберите коробку передач:",
    "answerOptions": [
      "Механическая",
      "Автоматическая",
      "Любая"
    ],
    "backgroundImageUrl": "https://img.upspace.ru/b/jetour/img/models/t2/sections/1.webp",
    "backgroundPosition": "right"
  },
  {
    "id": "color",
    "title": "Выберите цвет авто:",
    "type": "radio",
    "answerOptions": [
      "черный",
      "белый",
      "синий",
      "красный",
      "еще не определился"
    ],
    "backgroundImageUrl": "https://img.upspace.ru/b/jetour/img/models/t2/sections/1.webp",
    "backgroundPosition": "20% 50%"
  },
  {
    "id": "tradein",
    "title": "Планируете ли сдавать свой авто в Трейд-ин (обмен старого авто на новый)",
    "type": "radio",
    "answerOptions": [
      "Да",
      "Нет",
      "Еще не определился"
    ],
    "backgroundImageUrl": "https://img.upspace.ru/b/jetour/img/models/t2/sections/1.webp",
    "backgroundPosition": "center"
  },
  {
    "id": "purchaseMethod",
    "title": "Выберите способ покупки:",
    "type": "radio",
    "answerOptions": [
      "Внесу сразу всю сумму",
      "Кредит",
      "Лизинг",
      "Рассмотрю все варианты"
    ],
    "backgroundImageUrl": "https://img.upspace.ru/b/jetour/img/models/t2/sections/1.webp",
    "backgroundPosition": "center"
  },
  {
    "title": "Спасибо! Оставьте номер вашего телефона, чтобы получить подробную консультацию по выбранному автомобилю.",
    "description": "<ul><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Честный автокредит</li><li><span class=\"text-red-500 text-lg\">✓</span>&nbsp;Переплата 0%</li></ul>",
    "backgroundImageUrl": "https://img.upspace.ru/b/jetour/img/models/t2/sections/1.webp",
    "backgroundPosition": "center"
  }
]
```

Если в шаге **"Выберите модель:"** оставить массив с моделями пустым, то модели будут подставляться из файла `models.json`.
