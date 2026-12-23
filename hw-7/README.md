# ДЗ №7. Доступность: Hacker News и KickBoard

**Автор:** Саломанов Семен

**Дата:** 23 декабря 2026 года

Для задания я взял [Hacker News](https://news.ycombinator.com/) и свой проект [KickBoard](https://webprogramminghomework.vercel.app/). В первом случае проверил, насколько хорошо читается текст под новостями. Во втором — как определяется выбранный фильтр на странице матчей.

## 1. Hacker News: плохо виден текст под новостями

Под заголовком каждой новости есть строка с баллами, автором, временем публикации и ссылкой на комментарии. Она написана мелким серым шрифтом на светлом фоне. Из-за этого человеку с ослабленным зрением сложнее прочитать информацию и найти обсуждение.

![Строки под новостями Hacker News: серый текст с баллами и комментариями.](./assets/hacker-news-detail.jpg)

### Как проверить

1. Открыть [Hacker News](https://news.ycombinator.com/).
2. Найти строку под заголовком новости.
3. Открыть инструменты разработчика и выбрать элемент `.subtext`.
4. Посмотреть цвет текста и фон, затем рассчитать их контраст.

Я получил такие значения:

| Параметр | Значение |
| --- | --- |
| Цвет текста | `#828282` |
| Цвет фона | `#F6F6EF` |
| Размер шрифта | `7pt`, примерно `9,33px` |
| Контраст | `3,54:1` |
| Минимум по WCAG для такого текста | `4,5:1` |

По [WCAG 1.4.3, уровень AA](https://www.w3.org/TR/WCAG22/#contrast-minimum), обычному тексту нужен контраст от 4,5:1. У этой строки он ниже.

[Измерения CSS](./assets/measurements.json) и [полный скриншот страницы](./assets/hacker-news-before.jpg) сохранены рядом с отчетом. Цвета для расчета я взял из CSS.

### Как исправить

Предлагаю сделать текст темнее: заменить `#828282` на `#595959`. Правило нужно добавить после текущих стилей:

```css
.subtext,
.subtext td,
.subtext a:link,
.subtext a:visited {
    color: #595959;
}
```

С этим цветом контраст получается **6,45:1**, то есть выше нужного минимума. Размер шрифта и фон остаются прежними.

| Вариант | Цвет текста | Контраст |
| --- | --- | --- |
| До | `#828282` | `3,54:1` |
| После | `#595959` | `6,45:1` |

Проверить расчет можно из корня репозитория:

```powershell
node hw-7/calculate-contrast.mjs
```

## 2. KickBoard: выбранный фильтр определялся только по цвету

Вторая проблема нашлась на странице [«Матчи» моего проекта](https://webprogramminghomework.vercel.app/matches.html). Там есть четыре кнопки: «Вчера», «Сегодня», «Завтра» и «Все».

Выбранная кнопка выделялась красным. В JavaScript ей добавлялся класс `filter--active`, но информация о выборе не передавалась вспомогательным технологиям. Пользователь скринридера мог найти кнопку и нажать ее, но не получал состояние выбранного фильтра.

Так выглядела кнопка в HTML:

```html
<button class="filter filter--active"
        type="button"
        data-match-filter="today">Сегодня</button>
```

При переключении менялся только класс:

```javascript
buttons.forEach((item) => item.classList.remove("filter--active"));
button.classList.add("filter--active");
```

### Как проверить

1. Открыть страницу «Матчи».
2. Выбрать «Завтра» или «Все».
3. В инструментах разработчика посмотреть HTML кнопки.
4. Проверить, передается ли состояние выбора через `aria-pressed`.

В исходной версии ни у одной из четырех кнопок этого атрибута не было. Сохранил [разметку и обработчик до исправления](./assets/kickboard-before.json).

По [WCAG 4.1.2, уровень A](https://www.w3.org/TR/WCAG22/#name-role-value), у элемента интерфейса должны определяться имя, роль и состояние. Здесь не передавалось именно состояние выбора. Для таких кнопок подходит [`aria-pressed`](https://www.w3.org/WAI/ARIA/apg/patterns/button/).

### Что я исправил

В [matches.html](../hw-1/matches.html) добавил `aria-pressed`: у «Сегодня» начальное значение `true`, у остальных кнопок — `false`. Кнопки также объединил в группу с названием «Выбор даты».

```html
<div class="filters" role="group" aria-label="Выбор даты">
    <button class="filter" type="button"
            data-match-filter="yesterday" aria-pressed="false">Вчера</button>
    <button class="filter filter--active" type="button"
            data-match-filter="today" aria-pressed="true">Сегодня</button>
    <button class="filter" type="button"
            data-match-filter="tomorrow" aria-pressed="false">Завтра</button>
    <button class="filter" type="button"
            data-match-filter="all" aria-pressed="false">Все</button>
</div>
```

В [app.js](../hw-1/js/app.js) обновление класса и атрибута перенес в `applyFilter`:

```javascript
buttons.forEach((button) => {
    const selected = button.dataset.matchFilter === filter;
    button.classList.toggle("filter--active", selected);
    button.setAttribute("aria-pressed", String(selected));
});
```

Теперь внешний вид кнопки и ее состояние обновляются вместе. При выборе «Завтра» эта кнопка получает `aria-pressed="true"`, а остальные — `false`.

### Результат проверки

Проверил начальное состояние и переключение всех четырех фильтров в JavaScript. Каждый раз выбранной оставалась одна кнопка, а список матчей соответствовал ее фильтру.

| Действие | Кнопка с `aria-pressed="true"` |
| --- | --- |
| Загрузка страницы | Сегодня |
| Выбор «Вчера» | Вчера |
| Выбор «Сегодня» | Сегодня |
| Выбор «Завтра» | Завтра |
| Выбор «Все» | Все |

[Результаты проверки](./assets/kickboard-after.json) сохранены в отчете.

## Что получилось

Для Hacker News предложил более темный цвет текста. В KickBoard внес правку в HTML и JavaScript: теперь выбранный фильтр можно определить через `aria-pressed`.

В [demo.html](./demo.html) собрал примеры до и после для обоих случаев. Его можно открыть в браузере.

## Ссылки

- [Hacker News](https://news.ycombinator.com/).
- [KickBoard — Матчи](https://webprogramminghomework.vercel.app/matches.html).
- [WCAG 1.4.3: контраст текста](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
- [WCAG 4.1.2: имя, роль и состояние элемента](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html).
- [W3C: кнопки и aria-pressed](https://www.w3.org/WAI/ARIA/apg/patterns/button/).
- [W3C: формула относительной яркости](https://www.w3.org/WAI/WCAG22/Understanding/relative-luminance.html).
