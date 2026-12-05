## Corner Harmony script for Adobe Illustrator

![promo](promo.png)

*Instructions in other languages: [Русский](README.ru.md)*

In UX/UI design, the inner corner radius should match the outer one and the gap between them. Calculating it by hand is slow and error-prone. The script detects which shape is sharp and which is rounded, calculates the radius, and shows the result in a window with a live preview. If the shapes are offset, it can align and fit them first, then round only the corners where the gaps are equal

### 🚀 Features

- Rounding by R1 = R2 − G (inner shape) and R1 = R2 + G (outer shape)
- Auto-detects sharp and rounded corners, including shapes with two sharp corners and circles
- Selection mode (all corners) and Direct Selection mode (selected corners only)
- Corner picker window with preview and a "Copy corner parameters" button
- Works with shapes that sit partly outside: only corners with equal gaps are rounded, the rest are marked unavailable
- Gap alignment: main shape choice, alignment icons, a "no transformation" mode with a maximum offset, and a fit-size mode
- Keeps the circle shape when fitting the size
- Gaps accept expressions (28*2), arrow-key stepping (1 px) and unit selection
- Windows follow the Illustrator color scheme, with a confirmation step and Back/Cancel


### Getting Started

1. Download the script to your computer
2. Place `RoundedCornerCalculator.jsx` in the Illustrator Scripts folder:
	- OS X: `/Applications/Adobe Illustrator [vers.]/Presets.localized/en_GB/Scripts`
	- Windows (32 bit): `C:\Program Files (x86)\Adobe\Adobe Illustrator [vers.]\Presets\en_GB\Scripts\`
	- Windows (64 bit): `C:\Program Files\Adobe\Adobe Illustrator [vers.] (64 Bit)\Presets\en_GB\Scripts\`
	- Русский вариант: `C:\Program Files\Adobe\Adobe Illustrator [версия]\Стили\ru_RU\Сценарии\`
3. Restart Illustrator
4. Script will be available in File → Scripts


**English verison**

[![Download](https://img.shields.io/badge/Download-MatchObjects.jsx-blue.svg)](/RoundCorner.jsx)

**Русская версия**

[![Download](https://img.shields.io/badge/Download-MatchObjects.jsx-blue.svg)](/RoundCorner.jsx)


### Скриншоты

![script_screenshot2_eng](screenshots/eng_main2.jpg)
![script_screenshot1_eng](screenshots/eng_main.jpg)

