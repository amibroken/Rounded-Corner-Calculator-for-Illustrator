## Corner Harmony скрипт для Adobe Illustrator

В UX/UI-дизайне радиус внутреннего скругления должен соответствовать внешнему и отступу между ними. Расчёт вручную требует времени и ошибок. Скрипт сам определяет, какой шейп прямой, какой скруглён, считает нужный радиус и показывает результат в окне с предпросмотром. Если шейпы смещены, скрипт может выровнять и подогнать их, а затем скруглить только те углы, где отступы равны

### 🚀 Features

- Скругление по формуле R1 = R2 − G (внутренний шейп) и R1 = R2 + G (внешний).
- Автоопределение прямых и скруглённых углов, включая шейпы с двумя прямыми углами и круги.
- Режимы Selection (все углы) и Direct Selection (только выделенные углы).
- Выбор углов в окне, предпросмотр и кнопка «Скопировать параметры угла».
- Работа с шейпами вне рамок: скругляются только углы с равными отступами, остальные помечаются недоступными.
- Выравнивание отступов: выбор главного шейпа, иконки выравнивания, режим «без трансформации» с предельным отступом и режим подгонки размера.
- Сохранение формы круга при подгонке размера.
- Отступ можно вводить выражением (28*2), менять стрелками (шаг 1 px) и выбирать единицы измерения.
- Окна в цветовой схеме Illustrator, подтверждение шага и «Назад»/«Отменить».


### Getting Started

1. Скачайте скрипт на свой копмьютер
2. Поместите `RoundedCornerCalculator.jsx` в папку Illustrator Scripts:
	- OS X: `/Applications/Adobe Illustrator [vers.]/Presets.localized/en_GB/Scripts`
	- Windows (32 bit): `C:\Program Files (x86)\Adobe\Adobe Illustrator [vers.]\Presets\en_GB\Scripts\`
	- Windows (64 bit): `C:\Program Files\Adobe\Adobe Illustrator [vers.] (64 Bit)\Presets\en_GB\Scripts\`
3. Перезапустите Illustrator
4. Скрипт будет доступен в File → Scripts
  
Либо вы можете запустить его через скрипт-менеджер (например [Scripshon Trees] или [LAScripts])

[Scripshon Trees]: https://exchange.adobe.com/creativecloud.details.15873.scripshon-trees.html
[LAScripts]: https://ladyginpro.ru/products/lascripts/


**English verison**

[![Download](https://img.shields.io/badge/Download-MatchObjects.jsx-blue.svg)](/RoundCorner.jsx)

**Русская версия**

[![Download](https://img.shields.io/badge/Download-MatchObjects.jsx-blue.svg)](/RoundCorner.jsx)


![script_screenshot1_eng](https://ibb.co/TBnyd4dZ)

![script_screenshot2_eng](https://ibb.co/HWnv6d0)

![script_screenshot12_ru](https://ibb.co/yB5PdCZS)

![script_screenshot2_ru](https://ibb.co/Z6xcVxpz)

