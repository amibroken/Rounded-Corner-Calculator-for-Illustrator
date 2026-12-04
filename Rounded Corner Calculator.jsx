
(function () {
    var doc = app.activeDocument;
    var sel = doc.selection;

    if (!sel || sel.length !== 2) {
        alert("Выдели внешний и внутренний объекты.");
        return;
    }

    var a = sel[0];
    var b = sel[1];

    if (a.typename !== "PathItem" || b.typename !== "PathItem") {
        alert("Оба объекта должны быть обычными контурами.");
        return;
    }

    function area(obj) {
        var g = obj.geometricBounds;
        return Math.abs((g[2] - g[0]) * (g[1] - g[3]));
    }

    var outer = area(a) > area(b) ? a : b;
    var inner = outer === a ? b : a;

    var op = outer.pathPoints;
    var ip = inner.pathPoints;

    if (op.length !== 8 || (ip.length !== 4 && ip.length !== 8)) {
        alert(
            "Неподходящая структура контуров.\n\n" +
            "Внешний контур должен иметь 8 точек,\n" +
            "внутренний — 4 или 8 точек."
        );
        return;
    }

    var ob = outer.geometricBounds;
    var ib = inner.geometricBounds;

    var L = ob[0], T = ob[1], R = ob[2], B = ob[3];
    var l = ib[0], t = ib[1], r = ib[2], btm = ib[3];

    var gaps = {
        left: l - L,
        right: R - r,
        top: T - t,
        bottom: btm - B
    };

    if (
        gaps.left < 0 || gaps.right < 0 ||
        gaps.top < 0 || gaps.bottom < 0
    ) {
        alert("Внутренний объект должен находиться внутри внешнего.");
        return;
    }

    var corners = ["TL", "TR", "BR", "BL"];
    var k = 0.5522847498;

    function getCorner(x, y, bounds) {
        var cx = (bounds[0] + bounds[2]) / 2;
        var cy = (bounds[1] + bounds[3]) / 2;

        if (x < cx && y > cy) return "TL";
        if (x > cx && y > cy) return "TR";
        if (x > cx && y < cy) return "BR";
        return "BL";
    }

    function isAnchorSelected(point) {
        try {
            return point.selected === PathPointSelection.ANCHORPOINT;
        } catch (e) {
            return false;
        }
    }

    function dist(p1, p2) {
        var dx = p1[0] - p2[0];
        var dy = p1[1] - p2[1];
        return Math.sqrt(dx * dx + dy * dy);
    }

    // Группировка точек по углам
    function groupCorners(points, bounds) {
        var groups = {
            TL: [], TR: [], BR: [], BL: []
        };

        for (var i = 0; i < points.length; i++) {
            var p = points[i];
            var name = getCorner(
                p.anchor[0],
                p.anchor[1],
                bounds
            );

            groups[name].push(p);
        }

        return groups;
    }

    var outerCorners = groupCorners(op, ob);
    var innerCorners = groupCorners(ip, ib);

    // Проверка структуры внешнего контура
    for (var c = 0; c < 4; c++) {
        if (outerCorners[corners[c]].length !== 2) {
            alert("Не удалось определить геометрию внешних углов.");
            return;
        }
    }

    // Проверка структуры внутреннего контура
    for (var c = 0; c < 4; c++) {
        var count = innerCorners[corners[c]].length;

        if (count !== 1 && count !== 2) {
            alert("Не удалось определить геометрию внутреннего контура.");
            return;
        }
    }

    // Определение режима выделения
    var directMode = false;

    for (var i = 0; i < op.length; i++) {
        if (isAnchorSelected(op[i])) directMode = true;
    }

    for (var i = 0; i < ip.length; i++) {
        if (isAnchorSelected(ip[i])) directMode = true;
    }

    // Получение радиуса скругления по управляющим точкам
    function getRadius(points) {
        var handles = [];

        for (var i = 0; i < points.length; i++) {
            var p = points[i];

            var dl = dist(p.anchor, p.leftDirection);
            var dr = dist(p.anchor, p.rightDirection);

            if (dl > 0.01) handles.push(dl);
            if (dr > 0.01) handles.push(dr);
        }

        if (handles.length === 0) return 0;

        var sum = 0;

        for (var i = 0; i < handles.length; i++) {
            sum += handles[i];
        }

        return sum / handles.length / k;
    }

    // Радиусы внешних углов
    var outerRadii = {};

    for (var c = 0; c < 4; c++) {
        var name = corners[c];
        outerRadii[name] = getRadius(outerCorners[name]);
    }

    // Радиусы уже существующих внутренних скруглений
    var currentRadii = {};

    for (var c = 0; c < 4; c++) {
        var name = corners[c];
        currentRadii[name] = getRadius(innerCorners[name]);
    }

    // Проверка выделения углов
    var active = {};

    for (var c = 0; c < 4; c++) {
        var name = corners[c];

        var outerPair = outerCorners[name];
        var innerPair = innerCorners[name];

        var outerSelected =
            isAnchorSelected(outerPair[0]) &&
            isAnchorSelected(outerPair[1]);

        var innerSelected = true;

        for (var j = 0; j < innerPair.length; j++) {
            if (!isAnchorSelected(innerPair[j])) {
                innerSelected = false;
                break;
            }
        }

        active[name] = !directMode ||
            (outerSelected && innerSelected);
    }

    if (directMode) {
        var found = false;

        for (var c = 0; c < 4; c++) {
            if (active[corners[c]]) found = true;
        }

        if (!found) {
            alert(
                "Не найдены соответствующие выбранные углы.\n\n" +
                "На внешнем контуре выдели обе точки скругления.\n" +
                "На внутреннем контуре выдели угловую точку\n" +
                "или обе точки существующего скругления."
            );
            return;
        }
    }

    // Расчёт новых радиусов
    var result = {};

    result.TL = Math.max(
        0,
        outerRadii.TL - (gaps.left + gaps.top) / 2
    );

    result.TR = Math.max(
        0,
        outerRadii.TR - (gaps.right + gaps.top) / 2
    );

    result.BR = Math.max(
        0,
        outerRadii.BR - (gaps.right + gaps.bottom) / 2
    );

    result.BL = Math.max(
        0,
        outerRadii.BL - (gaps.left + gaps.bottom) / 2
    );

    var width = r - l;
    var height = t - btm;

    // Сохраняем радиусы невыбранных углов
    for (var c = 0; c < 4; c++) {
        var name = corners[c];

        if (!active[name]) {
            result[name] = currentRadii[name];
        }
    }

    // Ограничение размеров
    var maxRadius = Math.min(width, height) / 2;

    for (var c = 0; c < 4; c++) {
        var name = corners[c];
        result[name] = Math.max(
            0,
            Math.min(result[name], maxRadius)
        );
    }

    function limitPair(a, b, max) {
        var sum = a + b;

        if (sum > max && sum > 0) {
            var factor = max / sum;
            return [a * factor, b * factor];
        }

        return [a, b];
    }

    var pair = limitPair(result.TL, result.TR, width);
    result.TL = pair[0];
    result.TR = pair[1];

    pair = limitPair(result.BL, result.BR, width);
    result.BL = pair[0];
    result.BR = pair[1];

    pair = limitPair(result.TL, result.BL, height);
    result.TL = pair[0];
    result.BL = pair[1];

    pair = limitPair(result.TR, result.BR, height);
    result.TR = pair[0];
    result.BR = pair[1];

    // Координаты нового контура
    var tl = result.TL;
    var tr = result.TR;
    var br = result.BR;
    var bl = result.BL;

    var coords = [
        [l + tl, t],
        [r - tr, t],
        [r, t - tr],
        [r, btm + br],
        [r - br, btm],
        [l + bl, btm],
        [l, btm + bl],
        [l, t - tl]
    ];

    var path = doc.pathItems.add();

    path.closed = true;
    path.filled = inner.filled;
    path.stroked = inner.stroked;

    if (inner.filled) {
        path.fillColor = inner.fillColor;
    }

    if (inner.stroked) {
        path.strokeColor = inner.strokeColor;
        path.strokeWidth = inner.strokeWidth;
    }

    path.opacity = inner.opacity;
    path.name = inner.name;

    var pp = [];

    for (var i = 0; i < 8; i++) {
        pp[i] = path.pathPoints.add();
        pp[i].anchor = coords[i];
        pp[i].leftDirection = coords[i];
        pp[i].rightDirection = coords[i];
        pp[i].pointType = PointType.CORNER;
    }

    // Управляющие точки Безье
    pp[1].rightDirection = [r - tr + tr * k, t];
    pp[2].leftDirection = [r, t - tr + tr * k];

    pp[3].rightDirection = [r, btm + br - br * k];
    pp[4].leftDirection = [r - br + br * k, btm];

    pp[5].rightDirection = [l + bl - bl * k, btm];
    pp[6].leftDirection = [l, btm + bl - bl * k];

    pp[7].rightDirection = [l, t - tl + tl * k];
    pp[0].leftDirection = [l + tl - tl * k, t];

    // Замена исходного внутреннего объекта
    path.move(inner, ElementPlacement.PLACEBEFORE);
    inner.remove();

    doc.selection = null;

    alert(
        "Готово!\n\n" +
        "Режим: " + (directMode ? "Direct Selection" : "Selection") +
        "\n\n" +
        "TL: " + result.TL.toFixed(3) + " pt\n" +
        "TR: " + result.TR.toFixed(3) + " pt\n" +
        "BR: " + result.BR.toFixed(3) + " pt\n" +
        "BL: " + result.BL.toFixed(3) + " pt"
    );

})();
