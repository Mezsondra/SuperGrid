/*
main.js  —  SuperGrid panel controller (browser side)

Thin UI layer: gathers values, marshals them to JSON, and calls the SG_*
functions in host/SuperGrid.jsx via CSInterface.evalScript. All collage logic
lives in the host script; this file holds no business logic.
*/
(function () {
    "use strict";

    var cs = new CSInterface();
    var presets = [];
    var selectedPreset = 7; // default: clean 2x2

    // ---- host bridge -----------------------------------------------------
    function call(fnCall, cb) {
        cs.evalScript(fnCall, function (raw) {
            var res = null;
            try { res = JSON.parse(raw); } catch (e) { res = { ok: false, message: raw }; }
            if (cb) cb(res);
        });
    }

    function setStatus(msg, kind) {
        var el = document.getElementById("status");
        el.textContent = msg || "";
        el.className = "status" + (kind ? " " + kind : "");
    }

    function handleResult(res) {
        if (!res) return;
        if (res.ok) { if (res.message) setStatus(res.message, "ok"); }
        else setStatus(res.message || "Something went wrong.", "error");
    }

    // ---- helpers ---------------------------------------------------------
    function $(id) { return document.getElementById(id); }
    function num(id) { return parseFloat($(id).value); }
    function intval(id) { return parseInt($(id).value, 10); }
    function checked(id) { return $(id).checked; }

    // "#rrggbb" -> [r,g,b,1] in 0..1 for AE color controls
    function hexToColor(hex) {
        hex = (hex || "#000000").replace("#", "");
        var r = parseInt(hex.substring(0, 2), 16) / 255;
        var g = parseInt(hex.substring(2, 4), 16) / 255;
        var b = parseInt(hex.substring(4, 6), 16) / 255;
        return [r, g, b, 1];
    }

    // ---- settings collection --------------------------------------------
    function collectSettings() {
        return {
            presetIndex: selectedPreset,
            rows: intval("rows"), cols: intval("cols"),
            inset: num("inset"), radius: num("radius"), organic: num("organic"),
            fillCrop: checked("fillCrop"), showWires: checked("showWires"),
            animType: intval("animType"), stagger: num("stagger"),
            direction: intval("direction"), ease: intval("ease"),
            borders: checked("borders"), borderWidth: num("borderWidth"), borderColor: hexToColor($("borderColor").value),
            shadowOn: checked("shadowOn"), shadowDistance: num("shadowDistance"),
            shadowSoftness: num("shadowSoftness"), shadowOpacity: num("shadowOpacity"),
            shadowColor: hexToColor($("shadowColor").value),
            background: checked("background"), bgColor: hexToColor($("bgColor").value)
        };
    }

    // ---- preset thumbnails ----------------------------------------------
    function drawPreset(canvas, preset) {
        var ctx = canvas.getContext("2d");
        var W = canvas.width, H = canvas.height;
        ctx.clearRect(0, 0, W, H);
        var rows, cols, xs, ys, cells;
        if (preset.custom) {
            rows = 2; cols = 2;
            xs = [0, 0.5, 1]; ys = [0, 0.5, 1];
            cells = [{ r: 0, c: 0, rs: 1, cs: 1 }, { r: 0, c: 1, rs: 1, cs: 1 },
                     { r: 1, c: 0, rs: 1, cs: 1 }, { r: 1, c: 1, rs: 1, cs: 1 }];
        } else {
            xs = preset.xStops; ys = preset.yStops; cells = preset.cells;
        }
        var pad = 3, g = 2;
        ctx.fillStyle = "#3a8cf0";
        for (var i = 0; i < cells.length; i++) {
            var ce = cells[i];
            var x0 = pad + xs[ce.c] * (W - 2 * pad);
            var x1 = pad + xs[ce.c + ce.cs] * (W - 2 * pad);
            var y0 = pad + ys[ce.r] * (H - 2 * pad);
            var y1 = pad + ys[ce.r + ce.rs] * (H - 2 * pad);
            ctx.fillRect(x0 + g, y0 + g, Math.max(1, x1 - x0 - 2 * g), Math.max(1, y1 - y0 - 2 * g));
        }
    }

    function renderPresets() {
        var grid = $("presetGrid");
        grid.innerHTML = "";
        presets.forEach(function (p, idx) {
            var cell = document.createElement("div");
            cell.className = "preset-cell" + (idx === selectedPreset ? " active" : "");
            cell.setAttribute("data-idx", idx);
            var cv = document.createElement("canvas");
            cv.width = 84; cv.height = 56;
            cell.appendChild(cv);
            var label = document.createElement("span");
            label.className = "pname";
            label.textContent = p.custom ? "Custom grid" : p.name.replace(/^\d+ pieces - /, "");
            cell.appendChild(label);
            grid.appendChild(cell);
            drawPreset(cv, p);
            cell.addEventListener("click", function () { selectPreset(idx); });
        });
    }

    function selectPreset(idx) {
        selectedPreset = idx;
        var cells = document.querySelectorAll(".preset-cell");
        for (var i = 0; i < cells.length; i++) cells[i].classList.toggle("active", parseInt(cells[i].getAttribute("data-idx"), 10) === idx);
        $("customRow").hidden = !presets[idx].custom;
    }

    // ---- content assignment list ----------------------------------------
    function renderAssignments(list) {
        var ul = $("assignList");
        ul.innerHTML = "";
        if (!list || !list.length) {
            ul.innerHTML = '<li class="empty">No collage yet.</li>';
            return;
        }
        list.forEach(function (a) {
            var li = document.createElement("li");
            li.innerHTML = '<span class="cellnum">Cell ' + a.idx + '</span><span>' + a.name + '</span>';
            ul.appendChild(li);
        });
    }

    function refreshAssignments() {
        call("SG_listAssignments()", function (res) {
            if (res.ok) renderAssignments(res.assignments);
        });
    }

    // ---- enable/disable sub rows ----------------------------------------
    function syncEnabled() {
        var subs = document.querySelectorAll("[data-enabledby]");
        for (var i = 0; i < subs.length; i++) {
            var key = subs[i].getAttribute("data-enabledby");
            subs[i].classList.toggle("disabled", !$(key).checked);
        }
    }

    // ---- wiring ----------------------------------------------------------
    function wireSections() {
        var heads = document.querySelectorAll(".section-head");
        for (var i = 0; i < heads.length; i++) {
            heads[i].addEventListener("click", function () {
                var body = $(this.getAttribute("data-toggle"));
                body.classList.toggle("collapsed");
                this.classList.toggle("collapsed");
            });
        }
    }

    function wireLiveControls() {
        // numeric sliders/inputs that map to a controller slider
        var ctrlInputs = document.querySelectorAll("[data-ctrl]");
        for (var i = 0; i < ctrlInputs.length; i++) {
            ctrlInputs[i].addEventListener("change", function () {
                var name = this.getAttribute("data-ctrl");
                if (this.id === "animScrub") $("animScrubVal").textContent = this.value;
                call("SG_setControl(" + JSON.stringify(name) + "," + parseFloat(this.value) + ")");
            });
            if (ctrlInputs[i].type === "range") {
                ctrlInputs[i].addEventListener("input", function () {
                    if (this.id === "animScrubVal" || this.id === "animScrub") $("animScrubVal").textContent = this.value;
                });
            }
        }
        // color controls
        var colorInputs = document.querySelectorAll("[data-ctrl-color]");
        for (var c = 0; c < colorInputs.length; c++) {
            colorInputs[c].addEventListener("change", function () {
                var name = this.getAttribute("data-ctrl-color");
                call("SG_setControl(" + JSON.stringify(name) + "," + JSON.stringify(hexToColor(this.value)) + ")");
            });
        }
        // checkbox -> controller checkbox
        var checkInputs = document.querySelectorAll("[data-ctrl-check]");
        for (var k = 0; k < checkInputs.length; k++) {
            checkInputs[k].addEventListener("change", function () {
                var name = this.getAttribute("data-ctrl-check");
                call("SG_setControl(" + JSON.stringify(name) + "," + (this.checked ? 1 : 0) + ")");
            });
        }
        // enable/disable toggles
        var toggles = ["borders", "shadowOn", "background"];
        toggles.forEach(function (id) { $(id).addEventListener("change", syncEnabled); });
    }

    function wireButtons() {
        $("createBtn").addEventListener("click", function () {
            setStatus("Creating collage…");
            var s = collectSettings();
            call("SG_createCollage(" + JSON.stringify(JSON.stringify(s)) + ")", function (res) {
                handleResult(res);
                if (res.ok && res.assignments) renderAssignments(res.assignments);
                // reflect the static animate-100 baseline
                $("animScrub").value = 100; $("animScrubVal").textContent = "100";
            });
        });

        $("addAnim").addEventListener("click", function () {
            call("SG_addAnimation(" + intval("animFrames") + "," + intval("animType") + "," +
                num("stagger") + "," + intval("direction") + "," + intval("ease") + ")", handleResult);
        });
        $("removeAnim").addEventListener("click", function () {
            call("SG_removeAnimation()", function (res) {
                handleResult(res);
                $("animScrub").value = 100; $("animScrubVal").textContent = "100";
            });
        });

        $("refreshAssign").addEventListener("click", refreshAssignments);
        $("swapBtn").addEventListener("click", function () {
            call("SG_swapCells(" + intval("swapA") + "," + intval("swapB") + ")", function (res) {
                if (res.ok) renderAssignments(res.assignments); else handleResult(res);
            });
        });
        $("assignSelBtn").addEventListener("click", function () {
            call("SG_assignSelectedToCell(" + intval("assignIdx") + ")", function (res) {
                if (res.ok) renderAssignments(res.assignments); else handleResult(res);
            });
        });

        var selBtns = document.querySelectorAll("[data-sel]");
        for (var i = 0; i < selBtns.length; i++) {
            selBtns[i].addEventListener("click", function () {
                call(this.getAttribute("data-sel") + "()", handleResult);
            });
        }
    }

    // ---- init ------------------------------------------------------------
    function init() {
        wireSections();
        wireButtons();
        wireLiveControls();
        call("SG_getPresets()", function (res) {
            // SG_getPresets returns the raw preset array (not wrapped)
            try { presets = Array.isArray(res) ? res : JSON.parse(res); } catch (e) { presets = []; }
            if (!presets.length) { presets = [{ name: "Custom grid", custom: true }]; }
            renderPresets();
            selectPreset(selectedPreset < presets.length ? selectedPreset : 0);
        });
        syncEnabled();
        setStatus("Ready. Select layers and pick a layout.");
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
}());
