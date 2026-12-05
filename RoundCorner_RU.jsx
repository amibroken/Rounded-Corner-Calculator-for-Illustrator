(function () {
    try {
        run();
    } catch (e) {
        alert("Ошибка: " + e.message + "\nСтрока: " + e.line);
    }

    function run() {
        // ---------- CONFIG ----------
        var CONFIG = {
            eps: 0.01,               // радиус меньше этого значения считается прямым углом, pt
            gapTolerance: 0.5,       // допуск равенства отступов, pt
            limitTolerance: 0.01,    // допуск при сравнении отступа с предельным, pt
            confirmAfterAlign: true, // после выравнивания показать подтверждение перед скруглением
            theme: "auto",           // auto | dark | mediumDark | mediumLight | light
            githubUrl: "https://github.com/dimasomewhere",
            dialogTitle: "Скругление углов"
        };

        // Единицы измерения: f — сколько pt в одной единице, dec — знаков после запятой
        var UNITS = [
            { id: "pt", label: "pt", f: 1, dec: 2 },
            { id: "px", label: "px", f: 1, dec: 2 },
            { id: "mm", label: "mm", f: 72 / 25.4, dec: 2 },
            { id: "cm", label: "cm", f: 72 / 2.54, dec: 3 },
            { id: "in", label: "in", f: 72, dec: 3 },
            { id: "pc", label: "pc", f: 12, dec: 2 },
            { id: "Q", label: "Q", f: 72 / 25.4 * 0.25, dec: 2 }
        ];

        // Фигуры иконок выравнивания в рамке 30 x 24: [x, y, ширина, высота]
        var ICON_SHAPES = {
            hl: [[3, 2, 2, 20], [5, 5, 16, 4], [5, 14, 10, 4]],
            hc: [[14, 2, 2, 20], [5, 5, 20, 4], [9, 14, 12, 4]],
            hr: [[25, 2, 2, 20], [9, 5, 16, 4], [15, 14, 10, 4]],
            cc: [[14, 2, 2, 6], [14, 16, 2, 6], [3, 11, 7, 2], [20, 11, 7, 2],
                 [10, 8, 10, 2], [10, 14, 10, 2], [10, 8, 2, 8], [18, 8, 2, 8]],
            vt: [[2, 3, 26, 2], [6, 5, 4, 16], [15, 5, 4, 10]],
            vc: [[2, 11, 26, 2], [6, 4, 4, 16], [15, 7, 4, 10]],
            vb: [[2, 19, 26, 2], [6, 3, 4, 16], [15, 9, 4, 10]]
        };

        var corners = ["TL", "TR", "BR", "BL"];
        var cornerTitle = {
            TL: "Верх-лево", TR: "Верх-право", BR: "Низ-право", BL: "Низ-лево"
        };
        var k = 0.5522847498;
        var c, i, j, name;
        var previewFailed = false;

        // ---------- Тема интерфейса ----------
        // Цвет по схеме Illustrator: Dark, Medium Dark, Medium Light, Light (значения приблизительные)
        function makeTheme(bgArr, dark, force) {
            return { bg: bgArr, dark: dark, force: force, fg: dark ? 0.92 : 0.05 };
        }

        // Схема берётся из настройки Illustrator и сверяется с реальным цветом фона окна ScriptUI.
        // Если светлота совпадает — фон остаётся родным, иначе окно красится в цвет схемы.
        function detectTheme() {
            var table = [
                { bg: 0.20, dark: true },    // Dark
                { bg: 0.33, dark: true },    // Medium Dark
                { bg: 0.72, dark: false },   // Medium Light
                { bg: 0.94, dark: false }    // Light
            ];
            var names = { dark: 0, mediumdark: 1, mediumlight: 2, light: 3 };
            var keys = ["uiBrightness", "UIBrightness"];
            var forced = String(CONFIG.theme).toLowerCase();
            var idx = -1, nat = null, natDark = null, n, v, w, col, pick;

            if (forced !== "auto" && typeof names[forced] !== "undefined") {
                idx = names[forced];
            } else {
                for (n = 0; n < keys.length; n++) {
                    try {
                        v = app.preferences.getRealPreference(keys[n]);
                        if (typeof v === "number") {
                            if (v > 1 && v <= 255) v = v / 255;
                            if (v >= 0 && v <= 1) { idx = Math.round(v * 3); break; }
                        }
                    } catch (e) {}
                }
            }

            try {
                w = new Window("dialog");
                col = w.graphics.backgroundColor.color;
                if (col && col.length >= 3) {
                    nat = [col[0], col[1], col[2]];
                    natDark = (0.299 * col[0] + 0.587 * col[1] + 0.114 * col[2]) < 0.5;
                }
            } catch (e2) {}

            if (idx < 0) {
                if (nat) return makeTheme(nat, natDark, false);
                idx = 1; // схема неизвестна — предполагаем Medium Dark
            }
            pick = table[idx];
            if (nat && forced === "auto" && natDark === pick.dark) {
                return makeTheme(nat, pick.dark, false);
            }
            return makeTheme([pick.bg, pick.bg, pick.bg], pick.dark, true);
        }

        var THEME = detectTheme();

        function paint(ctrl) {
            var g, q, fg = THEME.fg, tone;
            if (!ctrl) { return; }
            try {
                g = ctrl.graphics;
                if (ctrl.isLink) {
                    tone = THEME.dark ? [0.4, 0.65, 1, 1] : [0.05, 0.35, 0.85, 1];
                    g.foregroundColor = g.newPen(g.PenType.SOLID_COLOR, tone, 1);
                } else if (ctrl.isMuted) {
                    tone = THEME.dark ? 0.62 : 0.4;
                    g.foregroundColor = g.newPen(g.PenType.SOLID_COLOR, [tone, tone, tone, 1], 1);
                } else if (ctrl.type !== "button" && ctrl.type !== "edittext" && ctrl.type !== "dropdownlist") {
                    g.foregroundColor = g.newPen(g.PenType.SOLID_COLOR, [fg, fg, fg, 1], 1);
                }
            } catch (e) {}
            if (ctrl.type === "dialog" || ctrl.type === "window" ||
                ctrl.type === "group" || ctrl.type === "panel") {
                for (q = 0; q < ctrl.children.length; q++) {
                    paint(ctrl.children[q]);
                }
            }
        }

        function themeWindow(w) {
            if (THEME.force) {
                try {
                    w.graphics.backgroundColor = w.graphics.newBrush(
                        w.graphics.BrushType.SOLID_COLOR,
                        [THEME.bg[0], THEME.bg[1], THEME.bg[2], 1]);
                } catch (e) {}
            }
            paint(w);
        }

        // Открытие ссылки в браузере (через временную HTML-страницу с переадресацией)
        function openUrl(url) {
            try {
                var f = new File(Folder.temp + "/open_link_dimasomewhere.html");
                f.encoding = "UTF-8";
                f.open("w");
                f.write('<html><head><meta http-equiv="refresh" content="0; url=' + url +
                    '"></head><body><a href="' + url + '">' + url + '</a></body></html>');
                f.close();
                f.execute();
            } catch (e) {}
        }

        // Подпись внизу окна
        function addFooter(w) {
            var f = w.add("group");
            f.orientation = "row";
            f.alignment = "center";
            f.spacing = 4;
            var t1 = f.add("statictext", undefined, "\u00A9 Dima Shirokiy /");
            t1.isMuted = true;
            var lk = f.add("statictext", undefined, "Visit Github");
            lk.isLink = true;
            lk.helpTip = CONFIG.githubUrl;
            lk.addEventListener("click", function () { openUrl(CONFIG.githubUrl); });
            return f;
        }

        // Уведомление в стиле остальных окон скрипта; withBack добавляет кнопку «Назад»
        // (возвращает true, если нажата «Назад»)
        function showMsg(text, withBack) {
            var w = new Window("dialog", CONFIG.dialogTitle);
            w.orientation = "column";
            w.alignChildren = "fill";
            w.margins = 16;
            w.spacing = 14;
            var lines = String(text).split("\n"), est = 0, n;
            for (n = 0; n < lines.length; n++) est += Math.max(1, Math.ceil(lines[n].length / 50));
            var st = w.add("statictext", undefined, String(text), { multiline: true });
            st.preferredSize.width = 380;
            st.preferredSize.height = est * 16 + 6;
            var btns = w.add("group");
            btns.orientation = "row";
            btns.alignment = "right";
            var bOk = btns.add("button", undefined, "OK", { name: "ok" });
            var back = false;
            if (withBack) {
                var bBack = btns.add("button", undefined, "Назад");
                bBack.onClick = function () { back = true; w.close(2); };
            }
            bOk.onClick = function () { w.close(1); };
            addFooter(w);
            themeWindow(w);
            w.show();
            return back;
        }

        // ---------- Документ и выделение ----------
        if (app.documents.length === 0) {
            showMsg("Нет открытого документа.");
            return;
        }

        var doc = app.activeDocument;
        var sel = doc.selection;

        if (!sel || sel.length !== 2) {
            showMsg("Выдели внешний и внутренний объекты.");
            return;
        }

        var a = sel[0];
        var b = sel[1];

        if (a.typename !== "PathItem" || b.typename !== "PathItem") {
            showMsg("Оба объекта должны быть обычными контурами.");
            return;
        }

        function area(obj) {
            var g = obj.geometricBounds;
            return Math.abs((g[2] - g[0]) * (g[1] - g[3]));
        }

        // Внешний — больший по площади; при равной площади — тот, что ниже по порядку
        var outer, inner;
        var areaA = area(a), areaB = area(b);
        if (Math.abs(areaA - areaB) > 0.01) {
            outer = areaA > areaB ? a : b;
        } else {
            var zOk = true, za = 0, zb = 0;
            try { za = a.zOrderPosition; zb = b.zOrderPosition; } catch (e1) { zOk = false; }
            outer = (zOk && za < zb) ? a : b;
        }
        inner = (outer === a) ? b : a;

        // ---------- Единицы измерения ----------
        function findUnit(id) {
            for (var n = 0; n < UNITS.length; n++) {
                if (UNITS[n].id === id) return UNITS[n];
            }
            return UNITS[0];
        }

        // Единицы линейки документа (если определить не удалось — pt)
        function detectUnit() {
            var map = [["Millimeters", "mm"], ["Centimeters", "cm"], ["Inches", "in"],
                       ["Points", "pt"], ["Pixels", "px"], ["Picas", "pc"], ["Qs", "Q"]];
            var n, id = "pt";
            try {
                for (n = 0; n < map.length; n++) {
                    if (typeof RulerUnits[map[n][0]] !== "undefined" &&
                        doc.rulerUnits === RulerUnits[map[n][0]]) {
                        id = map[n][1];
                        break;
                    }
                }
            } catch (e) {}
            return findUnit(id);
        }

        var U = detectUnit();

        function fn(v) { return (v / U.f).toFixed(U.dec); }
        function fu(v) { return fn(v) + " " + U.label; }
        function fmtEdit(v) { return String(Math.round(v * 10000) / 10000).replace(".", ","); }

        // Вычисление выражения из поля ввода (+ - * /, скобки); NaN при ошибке
        function evalExpr(s) {
            var str = String(s).replace(/,/g, ".").replace(/\s+/g, "")
                .replace(/\u00D7/g, "*").replace(/\u00F7/g, "/");
            var pos = 0, bad = false;

            function peek() { return str.charAt(pos); }

            function num() {
                var m = /^(\d+\.?\d*|\.\d+)/.exec(str.substring(pos));
                if (!m) { bad = true; return 0; }
                pos += m[0].length;
                return parseFloat(m[0]);
            }

            function factor() {
                var ch = peek(), v;
                if (ch === "-") { pos++; return -factor(); }
                if (ch === "+") { pos++; return factor(); }
                if (ch === "(") {
                    pos++;
                    v = expr();
                    if (peek() !== ")") { bad = true; return 0; }
                    pos++;
                    return v;
                }
                return num();
            }

            function term() {
                var v = factor(), ch, d;
                while (!bad) {
                    ch = peek();
                    if (ch === "*") {
                        pos++;
                        v = v * factor();
                    } else if (ch === "/") {
                        pos++;
                        d = factor();
                        if (d === 0) { bad = true; return 0; }
                        v = v / d;
                    } else {
                        break;
                    }
                }
                return v;
            }

            function expr() {
                var v = term(), ch;
                while (!bad) {
                    ch = peek();
                    if (ch === "+") { pos++; v = v + term(); }
                    else if (ch === "-") { pos++; v = v - term(); }
                    else { break; }
                }
                return v;
            }

            if (str === "") { return NaN; }
            var res = expr();
            if (bad || pos !== str.length || isNaN(res) || !isFinite(res)) { return NaN; }
            return res;
        }

        // ---------- Помощники ----------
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

        function redraw() {
            try { app.redraw(); } catch (e) {}
        }

        function quadrant(x, y, bnd) {
            var cx = (bnd[0] + bnd[2]) / 2, cy = (bnd[1] + bnd[3]) / 2;
            if (x < cx) return (y > cy) ? "TL" : "BL";
            return (y > cy) ? "TR" : "BR";
        }

        function allSel(items) {
            for (var n = 0; n < items.length; n++) {
                if (!items[n].sel) return false;
            }
            return true;
        }

        // Разбор контура на 4 угла: прямой (1 точка) / скруглённый (дуга из 2 точек) / круг.
        // circleLike — все углы скруглены до максимума (круг или «круглая» форма)
        function parseShape(path, flags) {
            var pts = path.pathPoints, n = pts.length, e = 0.01;
            var g = path.geometricBounds;
            var bw = g[2] - g[0], bh = g[1] - g[3];
            var sh = {
                path: path, isCircle: false, circleLike: false, error: "",
                corners: { TL: null, TR: null, BR: null, BL: null },
                radii: { TL: 0, TR: 0, BR: 0, BL: 0 }
            };
            var n1, key, ci, cj, A, D, vec, V, R, q, noL = [], noR = [], used = [], all, half;

            if (n < 4 || n > 8) { sh.error = "число точек должно быть от 4 до 8"; return sh; }

            if (n === 4) {
                all = true;
                for (n1 = 0; n1 < 4; n1++) {
                    if (dist(pts[n1].anchor, pts[n1].leftDirection) <= e &&
                        dist(pts[n1].anchor, pts[n1].rightDirection) <= e) all = false;
                }
                if (all) {
                    if (Math.abs(bw - bh) <= 0.5) {
                        sh.isCircle = true;
                        sh.circleLike = true;
                        for (key in sh.radii) {
                            sh.radii[key] = bw / 2;
                            sh.corners[key] = { kind: "round", R: bw / 2, items: [] };
                        }
                        return sh;
                    }
                    sh.error = "эллипсы не поддерживаются";
                    return sh;
                }
            }

            for (n1 = 0; n1 < n; n1++) {
                noL.push(dist(pts[n1].anchor, pts[n1].leftDirection) <= e);
                noR.push(dist(pts[n1].anchor, pts[n1].rightDirection) <= e);
                used.push(false);
            }

            // Дуги: точка с рукояткой только вперёд и следующая с рукояткой только назад
            for (ci = 0; ci < n; ci++) {
                cj = (ci + 1) % n;
                if (used[ci] || used[cj]) continue;
                if (noL[ci] && !noR[ci] && !noL[cj] && noR[cj]) {
                    A = pts[ci].anchor;
                    D = pts[cj].anchor;
                    vec = [pts[ci].rightDirection[0] - A[0], pts[ci].rightDirection[1] - A[1]];
                    if (Math.abs(vec[0]) < e) {
                        V = [A[0], D[1]];
                    } else if (Math.abs(vec[1]) < e) {
                        V = [D[0], A[1]];
                    } else {
                        sh.error = "углы повёрнуты или имеют неосевую форму";
                        return sh;
                    }
                    R = (dist(A, V) + dist(D, V)) / 2;
                    q = quadrant(V[0], V[1], g);
                    if (sh.corners[q]) { sh.error = "не удалось определить геометрию углов"; return sh; }
                    sh.corners[q] = {
                        kind: "round", R: R,
                        items: [{ pt: pts[ci], sel: flags[ci] }, { pt: pts[cj], sel: flags[cj] }]
                    };
                    used[ci] = true;
                    used[cj] = true;
                }
            }

            // Прямые углы: обе рукоятки нулевые (совпадающие дубли считаются одним углом)
            for (ci = 0; ci < n; ci++) {
                if (used[ci]) continue;
                if (noL[ci] && noR[ci]) {
                    V = pts[ci].anchor;
                    q = quadrant(V[0], V[1], g);
                    if (!sh.corners[q]) {
                        sh.corners[q] = { kind: "sharp", R: 0, items: [{ pt: pts[ci], sel: flags[ci] }] };
                    } else if (sh.corners[q].kind === "sharp") {
                        sh.corners[q].items.push({ pt: pts[ci], sel: flags[ci] });
                    } else {
                        sh.error = "не удалось определить геометрию углов";
                        return sh;
                    }
                    used[ci] = true;
                } else {
                    sh.error = "не удалось определить геометрию углов";
                    return sh;
                }
            }

            for (ci = 0; ci < 4; ci++) {
                key = corners[ci];
                if (!sh.corners[key]) { sh.error = "не удалось определить геометрию углов"; return sh; }
                sh.radii[key] = sh.corners[key].R;
            }

            half = Math.min(bw, bh) / 2;
            sh.circleLike = (half > CONFIG.eps &&
                sh.radii.TL >= half - 0.5 && sh.radii.TR >= half - 0.5 &&
                sh.radii.BR >= half - 0.5 && sh.radii.BL >= half - 0.5);
            return sh;
        }

        // Строка выбора единиц внизу окна; cb(oldUnit) вызывается после смены
        function addUnitRow(parent, cb) {
            var g = parent.add("group");
            g.orientation = "row";
            g.alignment = "left";
            g.add("statictext", undefined, "Единицы измерения:");
            var ddl = g.add("dropdownlist", undefined, []);
            var n, idx = 0;
            for (n = 0; n < UNITS.length; n++) {
                ddl.add("item", UNITS[n].label);
                if (UNITS[n].id === U.id) idx = n;
            }
            ddl.selection = idx;
            ddl.onChange = function () {
                if (!ddl.selection) return;
                var old = U;
                U = UNITS[ddl.selection.index];
                cb(old);
            };
            return ddl;
        }

        // Стрелки вверх/вниз в поле: шаг 1 px (1 pt), Shift — ×10; зажатие повторяет шаг
        function attachStepper(et, onStep) {
            et.addEventListener("keydown", function (ev) {
                var dir = 0, v, step;
                if (ev.keyName === "Up") dir = 1;
                else if (ev.keyName === "Down") dir = -1;
                if (dir === 0) return;
                v = evalExpr(et.text);
                if (isNaN(v)) v = 0;
                step = 1 / U.f;
                if (ev.shiftKey) step = step * 10;
                v = v + dir * step;
                if (v < 0) v = 0;
                et.text = fmtEdit(v);
                try { ev.preventDefault(); } catch (e) {}
                onStep();
            });
        }

        // Клик по свободному месту окна снимает фокус с поля ввода
        function attachBlur(container, focusTarget) {
            container.addEventListener("mousedown", function (ev) {
                var tp = ev.target ? ev.target.type : "";
                if (tp === "dialog" || tp === "window" || tp === "panel" ||
                    tp === "group" || tp === "statictext") {
                    try { focusTarget.active = true; } catch (e) {}
                }
            });
        }

        // ---------- Геометрия контуров ----------
        function snapshot(path) {
            var pts = path.pathPoints, data = [], n, p;
            for (n = 0; n < pts.length; n++) {
                p = pts[n];
                data.push({
                    a: [p.anchor[0], p.anchor[1]],
                    l: [p.leftDirection[0], p.leftDirection[1]],
                    r: [p.rightDirection[0], p.rightDirection[1]]
                });
            }
            return data;
        }

        // Откат к снимку (с учётом изменения числа точек)
        function restoreSnapshot(path, data) {
            var n, anchors = [], pts;
            if (path.pathPoints.length !== data.length) {
                for (n = 0; n < data.length; n++) anchors.push(data[n].a);
                path.setEntirePath(anchors);
                path.closed = true;
            }
            pts = path.pathPoints;
            for (n = 0; n < data.length; n++) {
                pts[n].anchor = data[n].a;
                pts[n].leftDirection = data[n].l;
                pts[n].rightDirection = data[n].r;
            }
        }

        function translatePath(path, dx, dy) {
            var data = snapshot(path), pts = path.pathPoints, n;
            for (n = 0; n < pts.length; n++) {
                pts[n].anchor = [data[n].a[0] + dx, data[n].a[1] + dy];
                pts[n].leftDirection = [data[n].l[0] + dx, data[n].l[1] + dy];
                pts[n].rightDirection = [data[n].r[0] + dx, data[n].r[1] + dy];
            }
        }

        function limitPair(p, q, max) {
            var sum = p + q;
            if (sum > max && sum > 0) {
                var f = max / sum;
                return [p * f, q * f];
            }
            return [p, q];
        }

        function limitRadii(res, width, height) {
            var maxR = Math.min(width, height) / 2;
            var n, pr;
            for (n = 0; n < 4; n++) {
                res[corners[n]] = Math.max(0, Math.min(res[corners[n]], maxR));
            }
            pr = limitPair(res.TL, res.TR, width);
            res.TL = pr[0]; res.TR = pr[1];
            pr = limitPair(res.BL, res.BR, width);
            res.BL = pr[0]; res.BR = pr[1];
            pr = limitPair(res.TL, res.BL, height);
            res.TL = pr[0]; res.BL = pr[1];
            pr = limitPair(res.TR, res.BR, height);
            res.TR = pr[0]; res.BR = pr[1];
        }

        // Пересборка точек существующего контура «на месте»: у прямого угла одна точка,
        // у скруглённого две. Объект, стиль и положение в стопке сохраняются.
        function setCorners(path, bnd, res) {
            var Lb = bnd[0], Tb = bnd[1], Rb = bnd[2], Bb = bnd[3];
            var list = [], n, pts;

            function towards(P, V, h) {
                var dx = V[0] - P[0], dy = V[1] - P[1];
                var len = Math.sqrt(dx * dx + dy * dy);
                return [P[0] + dx / len * h, P[1] + dy / len * h];
            }

            function addCorner(V, rad, A, D) {
                if (rad > CONFIG.eps) {
                    var h = k * rad;
                    list.push({ a: A, l: A, r: towards(A, V, h) });
                    list.push({ a: D, l: towards(D, V, h), r: D });
                } else {
                    list.push({ a: V, l: V, r: V });
                }
            }

            addCorner([Lb, Tb], res.TL, [Lb, Tb - res.TL], [Lb + res.TL, Tb]);
            addCorner([Rb, Tb], res.TR, [Rb - res.TR, Tb], [Rb, Tb - res.TR]);
            addCorner([Rb, Bb], res.BR, [Rb, Bb + res.BR], [Rb - res.BR, Bb]);
            addCorner([Lb, Bb], res.BL, [Lb + res.BL, Bb], [Lb, Bb + res.BL]);

            var anchors = [];
            for (n = 0; n < list.length; n++) anchors.push(list[n].a);
            path.setEntirePath(anchors);
            path.closed = true;
            pts = path.pathPoints;
            for (n = 0; n < list.length; n++) {
                pts[n].pointType = PointType.CORNER;
                pts[n].leftDirection = list[n].l;
                pts[n].rightDirection = list[n].r;
            }
        }

        // Расчёт новых границ дополнительного шейпа; mb/sb — границы главного и дополнительного (pt),
        // secShape — разбор дополнительного шейпа
        function computeBounds(par, mb, sb, secShape) {
            var mw = mb[2] - mb[0], mh = mb[1] - mb[3];
            var sw = sb[2] - sb[0], sh = sb[1] - sb[3];
            var nw, nh, ncx, ncy, nl, nt;

            if (par.mode === "fit") {
                if (secShape.isCircle && !par.keepCircle) {
                    return { ok: false, msg: "Круг можно подогнать по размеру только с включённой опцией «Сохранить форму круга»" };
                }
                nw = par.mainIsOuter ? mw - 2 * par.gapFit : mw + 2 * par.gapFit;
                nh = par.mainIsOuter ? mh - 2 * par.gapFit : mh + 2 * par.gapFit;
                if (nw <= 0 || nh <= 0) {
                    return { ok: false, msg: "Такой отступ невозможен: размер ≤ 0" };
                }
                ncx = (mb[0] + mb[2]) / 2;
                ncy = (mb[1] + mb[3]) / 2;
                return {
                    ok: true, resized: true, nw: nw, nh: nh,
                    maxRound: (par.keepCircle && secShape.circleLike),
                    nb: [ncx - nw / 2, ncy + nh / 2, ncx + nw / 2, ncy - nh / 2]
                };
            }

            // Без трансформации: размер сохраняется, положение задаётся выравниванием и отступом
            nw = sw;
            nh = sh;
            nl = sb[0];
            nt = sb[1];
            if (par.ah === "left") nl = mb[0] + par.gapKeep;
            else if (par.ah === "right") nl = mb[2] - par.gapKeep - nw;
            else if (par.ah === "center") nl = (mb[0] + mb[2]) / 2 - nw / 2;
            if (par.av === "top") nt = mb[1] - par.gapKeep;
            else if (par.av === "bottom") nt = mb[3] + par.gapKeep + nh;
            else if (par.av === "center") nt = (mb[1] + mb[3]) / 2 + nh / 2;
            return {
                ok: true, resized: false, nw: nw, nh: nh, maxRound: false,
                nb: [nl, nt, nl + nw, nt - nh]
            };
        }

        function applyBounds(path, shape, res) {
            var cur = path.geometricBounds, rad, key, m;
            if (!res.resized) {
                translatePath(path, res.nb[0] - cur[0], res.nb[1] - cur[1]);
            } else {
                rad = {};
                for (key in shape.radii) rad[key] = shape.radii[key];
                if (res.maxRound) {
                    // Форма круга: максимальное скругление при новом размере
                    m = Math.min(res.nw, res.nh) / 2;
                    rad.TL = m; rad.TR = m; rad.BR = m; rad.BL = m;
                } else {
                    limitRadii(rad, res.nw, res.nh);
                }
                setCorners(path, res.nb, rad);
            }
        }

        // ---------- Выделение (сохраняем до любых изменений) ----------
        var opFlags = [], ipFlags = [], directMode = false;
        for (i = 0; i < outer.pathPoints.length; i++) {
            opFlags.push(isAnchorSelected(outer.pathPoints[i]));
            if (opFlags[i]) directMode = true;
        }
        for (i = 0; i < inner.pathPoints.length; i++) {
            ipFlags.push(isAnchorSelected(inner.pathPoints[i]));
            if (ipFlags[i]) directMode = true;
        }

        function flagsFor(path, flags) {
            if (path.pathPoints.length === flags.length) return flags;
            var arr = [], n;
            for (n = 0; n < path.pathPoints.length; n++) arr.push(true);
            return arr;
        }

        var outerShape = parseShape(outer, opFlags);
        var innerShape = parseShape(inner, ipFlags);
        if (outerShape.error) { showMsg("Внешний контур: " + outerShape.error + "."); return; }
        if (innerShape.error) { showMsg("Внутренний контур: " + innerShape.error + "."); return; }

        // ---------- Границы ----------
        var ob, ib, L, T, R, B, l, t, r, btm;
        function readBounds() {
            ob = outer.geometricBounds;
            ib = inner.geometricBounds;
            L = ob[0]; T = ob[1]; R = ob[2]; B = ob[3];
            l = ib[0]; t = ib[1]; r = ib[2]; btm = ib[3];
        }
        readBounds();

        // Исходное состояние обоих контуров — для отката выравнивания
        var snapOuter = snapshot(outer);
        var snapInner = snapshot(inner);

        // ---------- Окно выравнивания отступов (с предпросмотром) ----------
        function showAlignDialog(gl, gr, gt, gb, prev) {
            var minGap = Math.min(Math.min(gl, gr), Math.min(gt, gb));
            if (minGap < 0) minGap = 0;

            var ow = R - L, oh = T - B, iw = r - l, ih = t - btm;
            var origO = outer.geometricBounds, origI = inner.geometricBounds;
            var changedPath = null, changedSnap = null;

            // Предельные отступы для режима «Без трансформации» (внутренний шейп в рамках внешнего)
            var capH = Math.max(0, (ow - iw) / 2);
            var capV = Math.max(0, (oh - ih) / 2);
            var fieldMax = Math.min(capH, capV);
            var tol = CONFIG.limitTolerance;

            var mode = prev ? prev.mode : "fit";
            var ah = prev ? prev.ah : "center";
            var av = prev ? prev.av : "center";
            var defFit = prev ? prev.gapFit : minGap;
            var defKeep = Math.min(prev ? prev.gapKeep : minGap, fieldMax);
            var icons = [];
            var unequal = (Math.max(Math.max(gl, gr), Math.max(gt, gb)) -
                           Math.min(Math.min(gl, gr), Math.min(gt, gb))) > CONFIG.gapTolerance;

            var w = new Window("dialog", CONFIG.dialogTitle + " — отступы");
            w.orientation = "column";
            w.alignChildren = "fill";
            w.margins = 16;
            w.spacing = 10;

            var info = w.add("statictext", undefined, "", { multiline: true });
            info.preferredSize.width = 440;
            info.preferredSize.height = 34;

            // Главный шейп
            var p1 = w.add("panel", undefined, "Главный шейп (не меняется и не двигается)");
            p1.orientation = "column";
            p1.alignChildren = "left";
            p1.margins = [14, 18, 14, 10];
            p1.spacing = 4;
            var rbOuter = p1.add("radiobutton", undefined, "Внешний");
            var rbInner = p1.add("radiobutton", undefined, "Внутренний");
            rbOuter.value = prev ? prev.mainIsOuter : true;
            rbInner.value = !rbOuter.value;

            // Выравнивание (иконки как в панели Align, без фона кнопок)
            var pAl = w.add("panel", undefined, "Выравнивание");
            pAl.orientation = "column";
            pAl.alignChildren = "left";
            pAl.margins = [14, 18, 14, 10];
            pAl.spacing = 6;
            var rowIc = pAl.add("group");
            rowIc.orientation = "row";
            rowIc.spacing = 6;
            var stAlign = pAl.add("statictext", undefined, "", { truncate: "end" });
            stAlign.preferredSize.width = 420;

            var icFg = THEME.dark ? 0.85 : 0.25;
            var icDim = THEME.dark ? 0.45 : 0.6;

            function isActive(kind) {
                if (kind === "hl") return ah === "left";
                if (kind === "hc") return ah === "center";
                if (kind === "hr") return ah === "right";
                if (kind === "vt") return av === "top";
                if (kind === "vc") return av === "center";
                if (kind === "vb") return av === "bottom";
                return ah === "center" && av === "center";
            }

            function parseField(et) {
                var v = evalExpr(et.text);
                return (isNaN(v) || v < 0) ? null : v * U.f;
            }

            // Выравнивание по краю невозможно, если отступ не меньше предельного для этой оси
            function setAlign(kind) {
                var g = parseField(etKeep), edge = "", cap = 0;
                if (kind === "hl") { edge = "левому"; cap = capH; }
                else if (kind === "hr") { edge = "правому"; cap = capH; }
                else if (kind === "vt") { edge = "верхнему"; cap = capV; }
                else if (kind === "vb") { edge = "нижнему"; cap = capV; }

                if (edge !== "" && g !== null && g >= cap - tol) {
                    showMsg("Выравнивание по " + edge + " краю недоступно: отступ от края (" + fu(g) +
                        ") не меньше предельного для этого выравнивания.\n\n" +
                        "Максимально допустимый отступ — " + fu(cap) + " (он должен быть меньше).\n" +
                        "Чтобы использовать это выравнивание, уменьшите отступ от края.");
                    return;
                }

                if (kind === "cc") { ah = "center"; av = "center"; }
                else if (kind === "hl") ah = (ah === "left") ? "none" : "left";
                else if (kind === "hc") ah = (ah === "center") ? "none" : "center";
                else if (kind === "hr") ah = (ah === "right") ? "none" : "right";
                else if (kind === "vt") av = (av === "top") ? "none" : "top";
                else if (kind === "vc") av = (av === "center") ? "none" : "center";
                else if (kind === "vb") av = (av === "bottom") ? "none" : "bottom";
                updatePreview();
            }

            // Кнопка без фона: рисуется только значок; активное состояние — синий цвет значка
            function makeIcon(parent, kind, tip, label) {
                var bt = parent.add("button", undefined, label);
                bt.preferredSize = [30, 28];
                bt.helpTip = tip;
                bt.onDraw = function () {
                    var g = this.graphics, wd = this.size.width, ht = this.size.height;
                    var col, shp = ICON_SHAPES[kind], q, ox, oy, brush;
                    if (!this.enabled) col = [icDim, icDim, icDim, 1];
                    else if (isActive(kind)) col = THEME.dark ? [0.27, 0.56, 1, 1] : [0.1, 0.4, 0.9, 1];
                    else col = [icFg, icFg, icFg, 1];
                    // Заливка цветом окна — чтобы не оставалось следов прежнего состояния
                    g.newPath();
                    g.rectPath(0, 0, wd, ht);
                    g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, [THEME.bg[0], THEME.bg[1], THEME.bg[2], 1]));
                    ox = (wd - 30) / 2;
                    oy = (ht - 24) / 2;
                    brush = g.newBrush(g.BrushType.SOLID_COLOR, col);
                    for (q = 0; q < shp.length; q++) {
                        g.newPath();
                        g.rectPath(ox + shp[q][0], oy + shp[q][1], shp[q][2], shp[q][3]);
                        g.fillPath(brush);
                    }
                };
                bt.onClick = function () { setAlign(kind); };
                icons.push(bt);
                return bt;
            }

            // Порядок как в Illustrator: слева, по центру, справа, по центру (обе оси), сверху, по центру, снизу
            makeIcon(rowIc, "hl", "По левому краю", "Л");
            makeIcon(rowIc, "hc", "По центру (горизонтально)", "Ц");
            makeIcon(rowIc, "hr", "По правому краю", "П");
            makeIcon(rowIc, "cc", "По центру по обеим осям", "ЦЦ");
            makeIcon(rowIc, "vt", "По верхнему краю", "В");
            makeIcon(rowIc, "vc", "По центру (вертикально)", "Ц");
            makeIcon(rowIc, "vb", "По нижнему краю", "Н");

            // Без трансформации
            var pKeep = w.add("panel", undefined, "Без трансформации (только выравнивание)");
            pKeep.orientation = "column";
            pKeep.alignChildren = "left";
            pKeep.margins = [14, 18, 14, 10];
            pKeep.spacing = 4;
            var rbKeep = pKeep.add("radiobutton", undefined,
                "Сохранить размер, расположить по выравниванию (доступно, если главный — внешний)");
            var gKeep = pKeep.add("group");
            gKeep.orientation = "row";
            gKeep.add("statictext", undefined, "Отступ от края:");
            var etKeep = gKeep.add("edittext", undefined, fmtEdit(defKeep / U.f));
            etKeep.characters = 10;
            var stUnitK = gKeep.add("statictext", undefined, U.label);
            stUnitK.characters = 4;
            var bMax = gKeep.add("button", undefined, "Максимально допустимый отступ");
            bMax.helpTip = "Подставить наибольший отступ, при котором шейп помещается в рамки главного";

            // Подгонка размера
            var pFit = w.add("panel", undefined, "Подгонка размера");
            pFit.orientation = "column";
            pFit.alignChildren = "left";
            pFit.margins = [14, 18, 14, 10];
            pFit.spacing = 4;
            var rbFit = pFit.add("radiobutton", undefined,
                "Изменить размер дополнительного шейпа под размеры главного");
            var gFit = pFit.add("group");
            gFit.orientation = "row";
            gFit.add("statictext", undefined, "Отступ между гранями:");
            var etFit = gFit.add("edittext", undefined, fmtEdit(defFit / U.f));
            etFit.characters = 10;
            var stUnitF = gFit.add("statictext", undefined, U.label);
            stUnitF.characters = 4;
            var chkCircle = pFit.add("checkbox", undefined,
                "Сохранить форму круга (максимальное скругление при изменении размера)");
            chkCircle.value = (prev && typeof prev.keepCircleRaw !== "undefined") ? prev.keepCircleRaw : true;

            var stInfo = w.add("statictext", undefined, "", { multiline: true });
            stInfo.preferredSize.width = 440;
            stInfo.preferredSize.height = 34;

            var chkPrev = w.add("checkbox", undefined, "Предпросмотр");
            chkPrev.value = true;

            function refreshTexts() {
                info.text = (unequal ? "Отступы между шейпами различаются" : "Отступы между шейпами") +
                    " (" + U.label + "):\n" +
                    "слева " + fn(gl) + ",  справа " + fn(gr) +
                    ",  сверху " + fn(gt) + ",  снизу " + fn(gb);
                rbOuter.text = "Внешний  (" + fn(ow) + " × " + fn(oh) + " " + U.label + ")";
                rbInner.text = "Внутренний  (" + fn(iw) + " × " + fn(ih) + " " + U.label + ")";
                stUnitK.text = U.label;
                stUnitF.text = U.label;
            }
            refreshTexts();

            function alignText() {
                var hT = { none: "не задано", left: "слева", center: "по центру", right: "справа" };
                var vT = { none: "не задано", top: "сверху", center: "по центру", bottom: "снизу" };
                stAlign.text = "По горизонтали: " + hT[ah] + ";  по вертикали: " + vT[av];
            }

            function secLikeCircle(mainIsOuter) {
                return (mainIsOuter ? innerShape : outerShape).circleLike;
            }

            // Доступность блоков по выбранному режиму и главному шейпу
            function syncEnabled() {
                var outerMain = rbOuter.value, n, keepOn;
                if (!outerMain && mode === "keep") mode = "fit";
                rbKeep.value = (mode === "keep");
                rbFit.value = (mode === "fit");
                rbKeep.enabled = outerMain;
                keepOn = (outerMain && mode === "keep");
                etKeep.enabled = keepOn;
                bMax.enabled = keepOn;
                etFit.enabled = (mode === "fit");
                chkCircle.enabled = (mode === "fit" && secLikeCircle(outerMain));
                for (n = 0; n < icons.length; n++) {
                    icons[n].enabled = keepOn;
                    try { icons[n].notify("onDraw"); } catch (e) {}
                }
                alignText();
            }

            // Параметры из элементов окна (отступы в pt); null — некорректный ввод.
            // Отступ режима «Без трансформации» ограничивается предельным, а выравнивание
            // по краю при достижении предела считается выравниванием по центру.
            function readParams() {
                var par = {
                    mainIsOuter: rbOuter.value, mode: mode, ah: ah, av: av,
                    gapFit: parseField(etFit), gapKeep: parseField(etKeep),
                    keepCircleRaw: chkCircle.value, keepCircle: false
                };
                if (!par.mainIsOuter) par.mode = "fit";
                par.keepCircle = (chkCircle.value && secLikeCircle(par.mainIsOuter));
                if (par.mode === "fit" && par.gapFit === null) return null;
                if (par.mode === "keep" && par.gapKeep === null) return null;
                if (par.gapFit === null) par.gapFit = defFit;
                if (par.gapKeep === null) par.gapKeep = defKeep;
                if (par.mainIsOuter && par.mode === "keep") {
                    if (par.gapKeep > fieldMax) par.gapKeep = fieldMax;
                    if ((par.ah === "left" || par.ah === "right") && par.gapKeep >= capH - tol) par.ah = "center";
                    if ((par.av === "top" || par.av === "bottom") && par.gapKeep >= capV - tol) par.av = "center";
                }
                return par;
            }

            function restorePreview() {
                if (changedPath) {
                    try { restoreSnapshot(changedPath, changedSnap); } catch (e) { previewFailed = true; }
                    changedPath = null;
                    changedSnap = null;
                }
            }

            function updatePreview() {
                var par, res, sec, secShape;
                restorePreview();
                syncEnabled();
                stInfo.text = "";
                par = readParams();
                if (!par) {
                    stInfo.text = "Введите число или выражение (например, 28*2), результат не меньше 0";
                    redraw();
                    return;
                }
                secShape = par.mainIsOuter ? innerShape : outerShape;
                res = par.mainIsOuter ? computeBounds(par, origO, origI, secShape)
                                      : computeBounds(par, origI, origO, secShape);
                if (!res.ok) {
                    stInfo.text = res.msg;
                    redraw();
                    return;
                }
                stInfo.text = (res.resized ? "Дополнительный шейп: " : "Размер не меняется: ") +
                    fn(res.nw) + " × " + fn(res.nh) + " " + U.label;
                if (chkPrev.value) {
                    sec = par.mainIsOuter ? inner : outer;
                    try {
                        changedSnap = snapshot(sec);
                        changedPath = sec;
                        applyBounds(sec, secShape, res);
                    } catch (ex) {
                        previewFailed = true;
                        restorePreview();
                    }
                }
                redraw();
            }

            // Фиксация отступа «Без трансформации»: ограничение предельным значением
            // и автоматический переход на выравнивание по центру нужной оси
            function commitKeep() {
                var v = evalExpr(etKeep.text), pt, msg = "", sw = [];
                if (!isNaN(v) && v >= 0) {
                    pt = v * U.f;
                    if (pt > fieldMax + tol) {
                        msg = "Отступ ограничен максимально допустимым: " + fu(fieldMax) + ".";
                    }
                    if (pt > fieldMax) pt = fieldMax;
                    etKeep.text = fmtEdit(pt / U.f);
                    if ((ah === "left" || ah === "right") && pt >= capH - tol) { ah = "center"; sw.push("горизонтали"); }
                    if ((av === "top" || av === "bottom") && pt >= capV - tol) { av = "center"; sw.push("вертикали"); }
                    if (sw.length > 0) {
                        msg = (msg ? msg + "\n" : "") + "Выравнивание по " + sw.join(" и ") +
                            " переключено на «по центру»: достигнут предельный отступ.";
                    }
                }
                updatePreview();
                if (msg) stInfo.text = msg;
            }

            function setMode(m) {
                mode = m;
                updatePreview();
            }

            rbOuter.onClick = updatePreview;
            rbInner.onClick = updatePreview;
            rbKeep.onClick = function () { setMode("keep"); };
            rbFit.onClick = function () { setMode("fit"); };
            chkPrev.onClick = updatePreview;
            chkCircle.onClick = updatePreview;

            etKeep.onChanging = updatePreview;
            etFit.onChanging = updatePreview;
            etKeep.onChange = commitKeep;
            etFit.onChange = function () {
                var v = evalExpr(etFit.text);
                if (!isNaN(v)) etFit.text = fmtEdit(v);
                updatePreview();
            };
            attachStepper(etKeep, commitKeep);
            attachStepper(etFit, updatePreview);

            bMax.onClick = function () {
                etKeep.text = fmtEdit(fieldMax / U.f);
                commitKeep();
            };

            // Выбор единиц — внизу окна; введённые значения пересчитываются
            addUnitRow(w, function (oldU) {
                var v = evalExpr(etKeep.text);
                if (!isNaN(v)) etKeep.text = fmtEdit(v * oldU.f / U.f);
                v = evalExpr(etFit.text);
                if (!isNaN(v)) etFit.text = fmtEdit(v * oldU.f / U.f);
                refreshTexts();
                updatePreview();
            });

            var btns = w.add("group");
            btns.orientation = "row";
            btns.alignment = "right";
            var bAlign = btns.add("button", undefined, "Выровнять", { name: "ok" });
            var bSkip = btns.add("button", undefined, "Оставить как есть");
            btns.add("button", undefined, "Отмена", { name: "cancel" });

            bAlign.onClick = function () {
                if (!readParams()) {
                    showMsg("Введите число или выражение (например, 28*2), результат не меньше 0.");
                    return;
                }
                w.close(1);
            };
            bSkip.onClick = function () { w.close(2); };

            addFooter(w);
            attachBlur(w, bAlign);

            // При любом закрытии откатываем предпросмотр, итог применяется в основном коде
            w.onClose = function () { restorePreview(); redraw(); return true; };
            w.onShow = function () { updatePreview(); };

            themeWindow(w);

            var res0 = w.show();
            if (res0 === 1) {
                var out = readParams();
                out.apply = true;
                return out;
            }
            if (res0 === 2) return { apply: false };
            return null;
        }

        // Окно после выравнивания: 1 — продолжить, 3 — изменить выравнивание, иначе — отмена
        function showConfirmDialog(note) {
            var w = new Window("dialog", CONFIG.dialogTitle);
            w.orientation = "column";
            w.alignChildren = "fill";
            w.margins = 16;
            w.spacing = 12;
            var st = w.add("statictext", undefined,
                note + "\n\nПродолжить к скруглению углов?", { multiline: true });
            st.preferredSize.width = 380;
            st.preferredSize.height = 60;
            var btns = w.add("group");
            btns.orientation = "row";
            btns.alignment = "right";
            var bGo = btns.add("button", undefined, "Продолжить", { name: "ok" });
            var bChange = btns.add("button", undefined, "Изменить выравнивание");
            var bCancel = btns.add("button", undefined, "Отменить", { name: "cancel" });
            bGo.onClick = function () { w.close(1); };
            bChange.onClick = function () { w.close(3); };
            bCancel.onClick = function () { w.close(0); };
            addFooter(w);
            themeWindow(w);
            return w.show();
        }

        // ---------- Этап выравнивания отступов ----------
        // force — показать окно, даже если отступы равны; false — выход из скрипта
        var lastParams = null;
        function alignStage(force) {
            var gl, gr, gt, gb, gx, gn, al, mainP, secP, secSh, cbd, note, cr;
            readBounds();
            gl = l - L; gr = R - r; gt = T - t; gb = btm - B;
            gx = Math.max(Math.max(gl, gr), Math.max(gt, gb));
            gn = Math.min(Math.min(gl, gr), Math.min(gt, gb));
            if (!force && gx - gn <= CONFIG.gapTolerance) return true;

            while (true) {
                readBounds();
                gl = l - L; gr = R - r; gt = T - t; gb = btm - B;

                al = showAlignDialog(gl, gr, gt, gb, lastParams);
                if (al === null) { redraw(); return false; }
                if (!al.apply) return true;
                lastParams = al;

                mainP = al.mainIsOuter ? outer : inner;
                secP = al.mainIsOuter ? inner : outer;
                secSh = al.mainIsOuter ? innerShape : outerShape;
                cbd = computeBounds(al, mainP.geometricBounds, secP.geometricBounds, secSh);
                if (!cbd.ok) {
                    showMsg(cbd.msg);
                    continue;
                }
                applyBounds(secP, secSh, cbd);
                readBounds();
                redraw();

                note = al.mode === "fit"
                    ? "Размер подогнан под главный шейп, отступ " + fu(al.gapFit) + "."
                    : "Дополнительный шейп выровнен.";

                if (CONFIG.confirmAfterAlign || previewFailed) {
                    cr = showConfirmDialog(note);
                    if (cr === 1) return true;
                    // Откат выравнивания
                    restoreSnapshot(outer, snapOuter);
                    restoreSnapshot(inner, snapInner);
                    readBounds();
                    redraw();
                    if (cr === 3) continue;
                    return false;
                }
                return true;
            }
        }

        // ---------- Анализ углов ----------
        var gapH = {}, gapV = {};
        var plan = {};
        var anyOk = false;

        // Возвращает текст ошибки или пустую строку
        function analyze() {
            var oC, iC, p, oR, iR, cc2, nm;
            outerShape = parseShape(outer, flagsFor(outer, opFlags));
            innerShape = parseShape(inner, flagsFor(inner, ipFlags));
            if (outerShape.error) return "Внешний контур: " + outerShape.error + ".";
            if (innerShape.error) return "Внутренний контур: " + innerShape.error + ".";
            readBounds();

            // Отступы угла по горизонтали и вертикали (< 0, если угол вне шейпа)
            gapH = { TL: l - L, TR: R - r, BR: R - r, BL: l - L };
            gapV = { TL: T - t, TR: T - t, BR: btm - B, BL: btm - B };

            // status: ok | notselected | outside | unequal | same
            plan = {};
            anyOk = false;
            for (cc2 = 0; cc2 < 4; cc2++) {
                nm = corners[cc2];
                oC = outerShape.corners[nm];
                iC = innerShape.corners[nm];
                p = {
                    name: nm, status: "ok", target: "", value: 0, gap: 0,
                    gh: gapH[nm], gv: gapV[nm], oldR: 0, bothRound: false, copied: false
                };
                oR = outerShape.radii[nm] > CONFIG.eps;
                iR = innerShape.radii[nm] > CONFIG.eps;

                if (directMode && !(allSel(oC.items) && allSel(iC.items))) {
                    p.status = "notselected";
                } else if (p.gh < -CONFIG.gapTolerance || p.gv < -CONFIG.gapTolerance) {
                    p.status = "outside";
                } else if (Math.abs(p.gh - p.gv) > CONFIG.gapTolerance) {
                    p.status = "unequal";
                } else if (oR === iR) {
                    p.status = "same";
                    p.bothRound = oR;
                } else {
                    p.gap = Math.max(0, (p.gh + p.gv) / 2);
                    if (oR) {
                        // Внешний скруглён (R2) -> внутренний: R1 = R2 - G
                        p.target = "inner";
                        p.oldR = innerShape.radii[nm];
                        p.value = Math.max(0, outerShape.radii[nm] - p.gap);
                    } else {
                        // Внутренний скруглён (R2, в т.ч. круг) -> внешний: R1 = R2 + G
                        p.target = "outer";
                        p.oldR = outerShape.radii[nm];
                        p.value = innerShape.radii[nm] + p.gap;
                    }
                    anyOk = true;
                }
                plan[nm] = p;
            }
            return "";
        }

        // Текст по углу в текущих единицах
        function planText(p) {
            if (p.status === "notselected") return "недоступно: угол не выделен";
            if (p.status === "outside") return "недоступно: угол вне шейпа";
            if (p.status === "unequal") return "недоступно: отступы не равны (" + fn(p.gh) + " / " + fn(p.gv) + " " + U.label + ")";
            if (p.status === "same") return p.bothRound ? "недоступно: оба угла уже скруглены" : "недоступно: оба угла прямые";
            return (p.copied ? "скопировано: " : "") + (p.target === "inner" ? "внутренний" : "внешний") +
                ": R " + fn(p.oldR) + " → " + fu(p.value);
        }

        // Подпись о пропущенных углах
        function skipNote() {
            var names = [], z, st;
            for (z = 0; z < 4; z++) {
                st = plan[corners[z]].status;
                if (st === "outside" || st === "unequal") names.push(cornerTitle[corners[z]]);
            }
            if (names.length === 0) return "";
            return "Скругление возможно не для всех углов: " + names.join(", ") +
                " — угол вне шейпа или отступы по сторонам не равны.";
        }

        // Цикл: выравнивание -> анализ; при отсутствии углов «Назад» возвращает к выравниванию
        var force = false;
        var perr, why, goBack;
        while (true) {
            if (!alignStage(force)) { return; }
            perr = analyze();
            if (perr) { showMsg(perr); return; }
            if (anyOk) break;

            why = "";
            for (c = 0; c < 4; c++) {
                why += "\n" + cornerTitle[corners[c]] + ": " + planText(plan[corners[c]]);
            }
            goBack = showMsg("Нет углов, к которым можно применить скругление:" + why, true);
            if (!goBack) { redraw(); return; }

            // Назад: возвращаем исходную геометрию и снова открываем окно выравнивания
            restoreSnapshot(outer, snapOuter);
            restoreSnapshot(inner, snapInner);
            readBounds();
            redraw();
            force = true;
        }

        // ---------- Расчёт и применение радиусов ----------
        function computeRadii(chosen) {
            var res = { newOuter: {}, newInner: {}, innerChanged: false, outerChanged: false, count: 0 };
            var n, nm;
            for (n = 0; n < 4; n++) {
                nm = corners[n];
                res.newOuter[nm] = outerShape.radii[nm];
                res.newInner[nm] = innerShape.radii[nm];
                if (!chosen[nm]) continue;
                if (plan[nm].target === "inner") {
                    res.newInner[nm] = plan[nm].value;
                    res.innerChanged = true;
                } else {
                    res.newOuter[nm] = plan[nm].value;
                    res.outerChanged = true;
                }
                res.count++;
            }
            return res;
        }

        function applyRadii(res) {
            if (res.innerChanged) {
                limitRadii(res.newInner, ib[2] - ib[0], ib[1] - ib[3]);
                setCorners(inner, ib, res.newInner);
            }
            if (res.outerChanged) {
                limitRadii(res.newOuter, ob[2] - ob[0], ob[1] - ob[3]);
                setCorners(outer, ob, res.newOuter);
            }
        }

        // ---------- Окно выбора углов (с предпросмотром) ----------
        var cornerSnapO = null, cornerSnapI = null, cornerPreviewOn = false;

        function restoreCornerPreview() {
            if (!cornerPreviewOn) return;
            try {
                restoreSnapshot(outer, cornerSnapO);
                restoreSnapshot(inner, cornerSnapI);
            } catch (e) {}
            cornerPreviewOn = false;
        }

        function showDialog() {
            var w = new Window("dialog", CONFIG.dialogTitle);
            w.orientation = "column";
            w.alignChildren = "fill";
            w.margins = 16;
            w.spacing = 12;

            w.add("statictext", undefined,
                "Режим: " + (directMode ? "Direct Selection" : "Selection") +
                ".  Отметьте углы для скругления:");

            var pnl = w.add("panel", undefined, "Углы");
            pnl.orientation = "column";
            pnl.alignChildren = "left";
            pnl.margins = [14, 18, 14, 12];
            pnl.spacing = 10;

            var order = [["TL", "TR"], ["BL", "BR"]];
            var boxes = {}, stMap = {};
            var row, cell, cbx, st, rr, cc, nm, pl;
            var copiedDone = false;
            for (rr = 0; rr < 2; rr++) {
                row = pnl.add("group");
                row.orientation = "row";
                row.alignChildren = "top";
                row.spacing = 24;
                for (cc = 0; cc < 2; cc++) {
                    nm = order[rr][cc];
                    pl = plan[nm];
                    cell = row.add("group");
                    cell.orientation = "column";
                    cell.alignChildren = "left";
                    cell.spacing = 2;
                    cell.preferredSize.width = 270;
                    cbx = cell.add("checkbox", undefined, cornerTitle[nm]);
                    cbx.value = (pl.status === "ok");
                    cbx.enabled = (pl.status === "ok");
                    st = cell.add("statictext", undefined, planText(pl), { truncate: "end" });
                    st.preferredSize.width = 260;
                    boxes[nm] = cbx;
                    stMap[nm] = st;
                }
            }

            var stSkip = w.add("statictext", undefined, skipNote(), { multiline: true });
            stSkip.preferredSize.width = 420;
            stSkip.preferredSize.height = 34;

            var rowOpt = w.add("group");
            rowOpt.orientation = "row";
            rowOpt.alignment = "left";
            rowOpt.spacing = 16;
            var chkPrev2 = rowOpt.add("checkbox", undefined, "Предпросмотр");
            chkPrev2.value = true;
            var bCopy = rowOpt.add("button", undefined, "Скопировать параметры угла");
            bCopy.helpTip = "Радиус доступного угла будет применён к остальным углам с ошибками (отступы не равны и т.п.)";

            function collect() {
                var m = {}, z;
                for (z = 0; z < 4; z++) {
                    m[corners[z]] = (plan[corners[z]].status === "ok" && boxes[corners[z]].value);
                }
                return m;
            }

            // Эталонный угол: первый отмеченный доступный (иначе первый доступный)
            function findRef() {
                var z, p, first = null;
                for (z = 0; z < 4; z++) {
                    p = plan[corners[z]];
                    if (p.status === "ok" && !p.copied) {
                        if (!first) first = p;
                        if (boxes[corners[z]].value) return p;
                    }
                }
                return first;
            }

            // Углы с ошибками, которые ещё прямые на том же шейпе
            function copyList(ref) {
                var list = [], z, nm2, p, rad = (ref.target === "inner") ? innerShape.radii : outerShape.radii;
                for (z = 0; z < 4; z++) {
                    nm2 = corners[z];
                    p = plan[nm2];
                    if (nm2 === ref.name) continue;
                    if ((p.status === "outside" || p.status === "unequal" ||
                         (p.status === "same" && !p.bothRound)) && rad[nm2] <= CONFIG.eps) {
                        list.push(nm2);
                    }
                }
                return list;
            }

            function syncCopy() {
                var ref = findRef();
                bCopy.enabled = (!copiedDone && ref !== null && copyList(ref).length > 0);
            }

            function doCopy() {
                var ref = findRef(), list, z, nm2, p, rad;
                if (!ref) return;
                list = copyList(ref);
                rad = (ref.target === "inner") ? innerShape.radii : outerShape.radii;
                for (z = 0; z < list.length; z++) {
                    nm2 = list[z];
                    p = plan[nm2];
                    p.status = "ok";
                    p.copied = true;
                    p.target = ref.target;
                    p.oldR = rad[nm2];
                    p.value = ref.value;
                    boxes[nm2].enabled = true;
                    boxes[nm2].value = true;
                    stMap[nm2].text = planText(p);
                }
                stSkip.text = skipNote();
                copiedDone = true;
                updatePrev();
            }

            function updatePrev() {
                var res;
                syncCopy();
                restoreCornerPreview();
                if (chkPrev2.value) {
                    res = computeRadii(collect());
                    if (res.count > 0) {
                        try {
                            cornerSnapO = snapshot(outer);
                            cornerSnapI = snapshot(inner);
                            cornerPreviewOn = true;
                            applyRadii(res);
                        } catch (ex) {
                            previewFailed = true;
                            restoreCornerPreview();
                        }
                    }
                }
                redraw();
            }

            for (nm in boxes) { boxes[nm].onClick = updatePrev; }
            chkPrev2.onClick = updatePrev;
            bCopy.onClick = doCopy;

            addUnitRow(w, function () {
                for (var z = 0; z < 4; z++) stMap[corners[z]].text = planText(plan[corners[z]]);
            });

            var btns = w.add("group");
            btns.orientation = "row";
            btns.alignment = "right";
            var bApply = btns.add("button", undefined, "Применить", { name: "ok" });
            btns.add("button", undefined, "Отмена", { name: "cancel" });

            addFooter(w);
            attachBlur(w, bApply);

            w.onShow = function () { updatePrev(); };
            w.onClose = function () { restoreCornerPreview(); redraw(); return true; };

            themeWindow(w);

            if (w.show() !== 1) return null;
            return collect();
        }

        var chosen = showDialog();
        if (!chosen) { redraw(); return; }

        // ---------- Применение ----------
        var result = computeRadii(chosen);
        if (result.count === 0) {
            showMsg("Ни один угол не выбран.");
            return;
        }
        applyRadii(result);
        redraw();
    }
})();