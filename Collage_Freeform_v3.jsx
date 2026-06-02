/*
Halil Collage Freeform v3.jsx
Original After Effects ScriptUI panel for creating Super-Collage-like draggable video/photo collages.

Public Super Collage feature targets this v3 tries to cover:
- Preset layouts / mosaics
- Customize collage in the Composition viewer
- Move corner points and slide edges
- Adjustable gaps / rounded corners
- Dynamic content fitting plus manual pan / zoom

Important:
- This is original code. It does not use, copy, reverse-engineer, or modify Super Collage code.
- It creates expression-driven masks and transform expressions on selected layers.
- Test on a duplicate comp first.

Install:
1) Save as Halil_Collage_Freeform_v3.jsx
2) Put into: Adobe After Effects > Scripts > ScriptUI Panels
3) Restart After Effects
4) Open: Window > Halil_Collage_Freeform_v3.jsx

Use:
1) Open a comp and select your video/photo layers.
2) Choose a layout preset, gap, radius, and optional organic warp.
3) Click Create / Rebuild Freeform Collage.
4) Drag HC3_*_P_row_col nulls in the Composition panel.
5) For edge sliding, use Select Next Vertical Edge / Horizontal Edge, then drag the selected nulls together.
*/

(function HalilCollageFreeformV3(thisObj) {

    var SCRIPT_NAME = "Halil Collage Freeform v3";
    var PREFIX_TAG = "HC3_";
    var lastBuild = null;
    var edgeVIndex = 1;
    var edgeHIndex = 1;
    var cellIndex = 0;

    function q(s) {
        s = String(s);
        s = s.replace(/\\/g, "\\\\");
        s = s.replace(/\"/g, "\\\"");
        return '"' + s + '"';
    }

    function clampNum(n, fallback, min, max) {
        if (isNaN(n)) n = fallback;
        if (n < min) n = min;
        if (n > max) n = max;
        return n;
    }

    function uniquePrefix() {
        return PREFIX_TAG + (new Date()).getTime();
    }

    function presetList() {
        return [
            {
                name: "Custom grid from Rows / Columns",
                custom: true
            },
            {
                name: "2 pieces - vertical split",
                rows: 1, cols: 2,
                xStops: [0, 0.5, 1], yStops: [0, 1],
                cells: [cell(0,0,1,1), cell(0,1,1,1)]
            },
            {
                name: "2 pieces - horizontal split",
                rows: 2, cols: 1,
                xStops: [0, 1], yStops: [0, 0.5, 1],
                cells: [cell(0,0,1,1), cell(1,0,1,1)]
            },
            {
                name: "3 pieces - hero left",
                rows: 2, cols: 2,
                xStops: [0, 0.62, 1], yStops: [0, 0.5, 1],
                cells: [cell(0,0,2,1), cell(0,1,1,1), cell(1,1,1,1)]
            },
            {
                name: "3 pieces - hero top",
                rows: 2, cols: 2,
                xStops: [0, 0.5, 1], yStops: [0, 0.58, 1],
                cells: [cell(0,0,1,2), cell(1,0,1,1), cell(1,1,1,1)]
            },
            {
                name: "3 pieces - vertical strips",
                rows: 1, cols: 3,
                xStops: [0, 0.3333, 0.6667, 1], yStops: [0, 1],
                cells: [cell(0,0,1,1), cell(0,1,1,1), cell(0,2,1,1)]
            },
            {
                name: "3 pieces - horizontal strips",
                rows: 3, cols: 1,
                xStops: [0, 1], yStops: [0, 0.3333, 0.6667, 1],
                cells: [cell(0,0,1,1), cell(1,0,1,1), cell(2,0,1,1)]
            },
            {
                name: "4 pieces - clean 2 x 2",
                rows: 2, cols: 2,
                xStops: [0, 0.5, 1], yStops: [0, 0.5, 1],
                cells: [cell(0,0,1,1), cell(0,1,1,1), cell(1,0,1,1), cell(1,1,1,1)]
            },
            {
                name: "4 pieces - big left mosaic",
                rows: 3, cols: 3,
                xStops: [0, 0.58, 0.79, 1], yStops: [0, 0.42, 0.72, 1],
                cells: [cell(0,0,3,1), cell(0,1,1,2), cell(1,1,1,2), cell(2,1,1,2)]
            },
            {
                name: "5 pieces - magazine mosaic",
                rows: 3, cols: 3,
                xStops: [0, 0.38, 0.68, 1], yStops: [0, 0.45, 0.70, 1],
                cells: [cell(0,0,2,2), cell(0,2,1,1), cell(1,2,1,1), cell(2,0,1,1), cell(2,1,1,2)]
            },
            {
                name: "6 pieces - story wall",
                rows: 3, cols: 3,
                xStops: [0, 0.34, 0.66, 1], yStops: [0, 0.35, 0.66, 1],
                cells: [cell(0,0,2,1), cell(0,1,1,1), cell(0,2,1,1), cell(1,1,1,2), cell(2,0,1,2), cell(2,2,1,1)]
            },
            {
                name: "7 pieces - social mosaic",
                rows: 3, cols: 4,
                xStops: [0, 0.25, 0.50, 0.75, 1], yStops: [0, 0.36, 0.68, 1],
                cells: [cell(0,0,2,2), cell(0,2,1,1), cell(0,3,1,1), cell(1,2,1,2), cell(2,0,1,1), cell(2,1,1,1), cell(2,2,1,2)]
            },
            {
                name: "8 pieces - asymmetric grid",
                rows: 4, cols: 4,
                xStops: [0, 0.26, 0.51, 0.74, 1], yStops: [0, 0.26, 0.52, 0.75, 1],
                cells: [cell(0,0,2,2), cell(0,2,1,1), cell(0,3,1,1), cell(1,2,1,2), cell(2,0,1,1), cell(2,1,1,1), cell(2,2,2,1), cell(2,3,2,1)]
            },
            {
                name: "9 pieces - 3 x 3",
                rows: 3, cols: 3,
                xStops: [0, 0.3333, 0.6667, 1], yStops: [0, 0.3333, 0.6667, 1],
                cells: [cell(0,0,1,1), cell(0,1,1,1), cell(0,2,1,1), cell(1,0,1,1), cell(1,1,1,1), cell(1,2,1,1), cell(2,0,1,1), cell(2,1,1,1), cell(2,2,1,1)]
            }
        ];
    }

    function cell(r, c, rs, cs) {
        return { r: r, c: c, rs: rs, cs: cs };
    }

    function makeCustomLayout(rows, cols) {
        var xStops = [], yStops = [], cells = [];
        var i;
        for (i = 0; i <= cols; i++) xStops.push(i / cols);
        for (i = 0; i <= rows; i++) yStops.push(i / rows);
        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) cells.push(cell(r, c, 1, 1));
        }
        return { name: "Custom", rows: rows, cols: cols, xStops: xStops, yStops: yStops, cells: cells };
    }

    function getOrAddSlider(layer, name, value) {
        var fx = layer.property("ADBE Effect Parade");
        var existing = null;
        for (var i = 1; i <= fx.numProperties; i++) {
            if (fx.property(i).name === name) {
                existing = fx.property(i);
                break;
            }
        }
        if (existing === null) {
            existing = fx.addProperty("ADBE Slider Control");
            existing.name = name;
        }
        try { existing.property(1).setValue(value); } catch (e) {}
        return existing;
    }

    function getOrAddCheckbox(layer, name, value) {
        var fx = layer.property("ADBE Effect Parade");
        var existing = null;
        for (var i = 1; i <= fx.numProperties; i++) {
            if (fx.property(i).name === name) {
                existing = fx.property(i);
                break;
            }
        }
        if (existing === null) {
            existing = fx.addProperty("ADBE Checkbox Control");
            existing.name = name;
        }
        try { existing.property(1).setValue(value ? 1 : 0); } catch (e) {}
        return existing;
    }

    function handleName(prefix, r, c) {
        return prefix + "_P_" + r + "_" + c;
    }

    function layerByName(comp, nm) {
        try { return comp.layer(nm); } catch (e) { return null; }
    }

    function deselectAll(comp) {
        for (var i = 1; i <= comp.numLayers; i++) {
            try { comp.layer(i).selected = false; } catch (e) {}
        }
    }

    function addHandle(comp, name, x, y, label) {
        var n = comp.layers.addNull(comp.duration);
        n.name = name;
        n.guideLayer = true;
        n.label = label;
        n.threeDLayer = false;
        try { n.shy = false; } catch (e0) {}
        try { n.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([50, 50]); } catch (e1) {}
        try { n.property("ADBE Transform Group").property("ADBE Position").setValue([x, y]); } catch (e2) {}
        try { n.property("ADBE Transform Group").property("ADBE Scale").setValue([70, 70]); } catch (e3) {}
        return n;
    }

    function createController(comp, prefix, inset, radius, fillCrop) {
        var ctrl = comp.layers.addNull(comp.duration);
        ctrl.name = prefix + "_CTRL";
        ctrl.label = 14;
        ctrl.guideLayer = true;
        ctrl.shy = false;
        ctrl.property("ADBE Transform Group").property("ADBE Position").setValue([80, 80]);
        ctrl.property("ADBE Transform Group").property("ADBE Scale").setValue([120, 120]);
        getOrAddSlider(ctrl, "Cell Inset px", inset);
        getOrAddSlider(ctrl, "Corner Radius px", radius);
        getOrAddSlider(ctrl, "Global Zoom %", 0);
        getOrAddCheckbox(ctrl, "Fill / Crop", fillCrop);
        return ctrl;
    }

    function handlePosExpr(prefix, r, c) {
        return "thisComp.layer(" + q(handleName(prefix, r, c)) + ").transform.position";
    }

    function pointsForCellExpr(prefix, ctrlName, cellObj) {
        var r = cellObj.r, c = cellObj.c, rs = cellObj.rs, cs = cellObj.cs;
        var s = "";
        s += "var CTRL=thisComp.layer(" + q(ctrlName) + ");\n";
        s += "var inset=Math.max(0,CTRL.effect(\"Cell Inset px\")(\"Slider\"));\n";
        s += "var p0=" + handlePosExpr(prefix, r, c) + ";\n";
        s += "var p1=" + handlePosExpr(prefix, r, c + cs) + ";\n";
        s += "var p2=" + handlePosExpr(prefix, r + rs, c + cs) + ";\n";
        s += "var p3=" + handlePosExpr(prefix, r + rs, c) + ";\n";
        s += "function add(a,b){return [a[0]+b[0],a[1]+b[1]];}\n";
        s += "function sub(a,b){return [a[0]-b[0],a[1]-b[1]];}\n";
        s += "function mul(a,k){return [a[0]*k,a[1]*k];}\n";
        s += "function len(a){return Math.sqrt(a[0]*a[0]+a[1]*a[1]);}\n";
        s += "function norm(a){var l=len(a); return (l<0.0001)?[0,0]:[a[0]/l,a[1]/l];}\n";
        s += "var ctr=[(p0[0]+p1[0]+p2[0]+p3[0])/4,(p0[1]+p1[1]+p2[1]+p3[1])/4];\n";
        s += "function insetPoint(p){var v=sub(p,ctr); var l=len(v); if(l<0.0001) return p; var amt=Math.min(inset,l*0.85); return add(ctr,mul(v,(l-amt)/l));}\n";
        s += "var pts=[insetPoint(p0),insetPoint(p1),insetPoint(p2),insetPoint(p3)];\n";
        return s;
    }

    function bboxExpr(prefix, ctrlName, cellObj) {
        var s = pointsForCellExpr(prefix, ctrlName, cellObj);
        s += "var minX=pts[0][0], maxX=pts[0][0], minY=pts[0][1], maxY=pts[0][1];\n";
        s += "for(var i=1;i<pts.length;i++){minX=Math.min(minX,pts[i][0]); maxX=Math.max(maxX,pts[i][0]); minY=Math.min(minY,pts[i][1]); maxY=Math.max(maxY,pts[i][1]);}\n";
        s += "var cw=Math.max(1,maxX-minX); var ch=Math.max(1,maxY-minY);\n";
        return s;
    }

    function positionExpression(prefix, ctrlName, cellObj) {
        var s = bboxExpr(prefix, ctrlName, cellObj);
        s += "var px=effect(\"HC Pan X\")(\"Slider\");\n";
        s += "var py=effect(\"HC Pan Y\")(\"Slider\");\n";
        s += "[(minX+maxX)/2+px,(minY+maxY)/2+py];";
        return s;
    }

    function scaleExpression(prefix, ctrlName, cellObj) {
        var s = bboxExpr(prefix, ctrlName, cellObj);
        s += "var sw=Math.max(1,thisLayer.width); var sh=Math.max(1,thisLayer.height);\n";
        s += "var sx=cw/sw*100; var sy=ch/sh*100;\n";
        s += "var fill=CTRL.effect(\"Fill / Crop\")(\"Checkbox\")>=1;\n";
        s += "var base=fill?Math.max(sx,sy):Math.min(sx,sy);\n";
        s += "var zoom=100+CTRL.effect(\"Global Zoom %\")(\"Slider\")+effect(\"HC Zoom %\")(\"Slider\");\n";
        s += "var finalScale=base*zoom/100;\n";
        s += "[finalScale,finalScale];";
        return s;
    }

    function maskExpression(prefix, ctrlName, cellObj) {
        var s = pointsForCellExpr(prefix, ctrlName, cellObj);
        s += "var radius=Math.max(0,CTRL.effect(\"Corner Radius px\")(\"Slider\"));\n";
        s += "function dot(a,b){return a[0]*b[0]+a[1]*b[1];}\n";
        s += "function localPt(p){var a=fromComp(p); return [a[0],a[1]];}\n";
        s += "function localVec(p,v){var a=fromComp(p); var b=fromComp([p[0]+v[0],p[1]+v[1]]); return [b[0]-a[0],b[1]-a[1]];}\n";
        s += "if(radius<0.01){\n";
        s += "  var lp=[]; for(var a=0;a<pts.length;a++){lp.push(localPt(pts[a]));}\n";
        s += "  createPath(lp,[],[],true);\n";
        s += "}else{\n";
        s += "  var pp=[]; var ins=[]; var outs=[];\n";
        s += "  for(var i=0;i<pts.length;i++){\n";
        s += "    var prev=pts[(i+pts.length-1)%pts.length]; var cur=pts[i]; var next=pts[(i+1)%pts.length];\n";
        s += "    var dPrev=norm(sub(prev,cur)); var dNext=norm(sub(next,cur));\n";
        s += "    var lPrev=len(sub(prev,cur)); var lNext=len(sub(next,cur));\n";
        s += "    var rr=Math.min(radius,lPrev/2,lNext/2);\n";
        s += "    if(rr<0.01){ pp.push(localPt(cur)); ins.push([0,0]); outs.push([0,0]); }\n";
        s += "    else{\n";
        s += "      var aPt=add(cur,mul(dPrev,rr));\n";
        s += "      var bPt=add(cur,mul(dNext,rr));\n";
        s += "      var dirA=mul(dPrev,-1);\n";
        s += "      var dirB=dNext;\n";
        s += "      var cosine=Math.max(-1,Math.min(1,dot(dirA,dirB)));\n";
        s += "      var ang=Math.acos(cosine);\n";
        s += "      var k=(4/3)*Math.tan(ang/4)*rr;\n";
        s += "      if(isNaN(k)||k<0.0001) k=rr*0.55228475;\n";
        s += "      pp.push(localPt(aPt)); ins.push([0,0]); outs.push(localVec(aPt,mul(dirA,k)));\n";
        s += "      pp.push(localPt(bPt)); ins.push(localVec(bPt,mul(dirB,-k))); outs.push([0,0]);\n";
        s += "    }\n";
        s += "  }\n";
        s += "  createPath(pp,ins,outs,true);\n";
        s += "}\n";
        return s;
    }

    function removeOldAutoMasks(layer) {
        var masks = layer.property("ADBE Mask Parade");
        if (!masks) return;
        for (var i = masks.numProperties; i >= 1; i--) {
            var m = masks.property(i);
            if (m.name.indexOf("HC Auto Cell") === 0 || m.name.indexOf("HC2 Auto Freeform Cell") === 0 || m.name.indexOf("HC3 Auto Freeform Cell") === 0) {
                try { m.remove(); } catch (e) {}
            }
        }
    }

    function removeLayerExpressions(layer) {
        try { layer.property("ADBE Transform Group").property("ADBE Position").expression = ""; } catch (e1) {}
        try { layer.property("ADBE Transform Group").property("ADBE Scale").expression = ""; } catch (e2) {}
    }

    function addWirePath(contents, name, expr, color, width) {
        var group = contents.addProperty("ADBE Vector Group");
        group.name = name;
        var gc = group.property("ADBE Vectors Group");
        var pathGroup = gc.addProperty("ADBE Vector Shape - Group");
        pathGroup.name = name + " Path";
        pathGroup.property("ADBE Vector Shape").expression = expr;
        var stroke = gc.addProperty("ADBE Vector Graphic - Stroke");
        stroke.name = name + " Stroke";
        try { stroke.property("ADBE Vector Stroke Color").setValue(color); } catch (e1) {}
        try { stroke.property("ADBE Vector Stroke Width").setValue(width); } catch (e2) {}
        try { stroke.property("ADBE Vector Stroke Opacity").setValue(65); } catch (e3) {}
    }

    function wireExpr(prefix, isRow, index, rows, cols) {
        var s = "var pts=[];\n";
        if (isRow) {
            for (var c = 0; c <= cols; c++) s += "pts.push(thisComp.layer(" + q(handleName(prefix, index, c)) + ").transform.position);\n";
        } else {
            for (var r = 0; r <= rows; r++) s += "pts.push(thisComp.layer(" + q(handleName(prefix, r, index)) + ").transform.position);\n";
        }
        s += "createPath(pts,[],[],false);";
        return s;
    }

    function cellWireExpr(prefix, cellObj) {
        var r = cellObj.r, c = cellObj.c, rs = cellObj.rs, cs = cellObj.cs;
        var s = "var pts=[];\n";
        s += "pts.push(thisComp.layer(" + q(handleName(prefix, r, c)) + ").transform.position);\n";
        s += "pts.push(thisComp.layer(" + q(handleName(prefix, r, c + cs)) + ").transform.position);\n";
        s += "pts.push(thisComp.layer(" + q(handleName(prefix, r + rs, c + cs)) + ").transform.position);\n";
        s += "pts.push(thisComp.layer(" + q(handleName(prefix, r + rs, c)) + ").transform.position);\n";
        s += "createPath(pts,[],[],true);";
        return s;
    }

    function createWireLayer(comp, prefix, layout) {
        var sh = comp.layers.addShape();
        sh.name = prefix + "_WIRE_GUIDES";
        sh.guideLayer = true;
        sh.label = 10;
        sh.shy = false;
        try { sh.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([0, 0]); } catch (e1) {}
        try { sh.property("ADBE Transform Group").property("ADBE Position").setValue([0, 0]); } catch (e2) {}
        try { sh.property("ADBE Transform Group").property("ADBE Scale").setValue([100, 100]); } catch (e3) {}
        var contents = sh.property("ADBE Root Vectors Group");
        var r, c;
        for (r = 0; r <= layout.rows; r++) addWirePath(contents, "Mesh Row " + r, wireExpr(prefix, true, r, layout.rows, layout.cols), [0.1, 0.65, 1], 2);
        for (c = 0; c <= layout.cols; c++) addWirePath(contents, "Mesh Column " + c, wireExpr(prefix, false, c, layout.rows, layout.cols), [1, 0.25, 0.1], 2);
        for (var i = 0; i < layout.cells.length; i++) addWirePath(contents, "Cell Outline " + (i + 1), cellWireExpr(prefix, layout.cells[i]), [1, 1, 1], 1);
        return sh;
    }

    function buildUI(thisObj) {
        var pal = (thisObj instanceof Panel) ? thisObj : new Window("palette", SCRIPT_NAME, undefined, { resizeable: true });
        pal.orientation = "column";
        pal.alignChildren = ["fill", "top"];
        pal.spacing = 8;
        pal.margins = 10;

        var info = pal.add("statictext", undefined, "Select video/photo layers, choose a preset, then drag handles in the Comp viewer.", { multiline: true });
        info.preferredSize.width = 420;

        var presets = presetList();
        var presetNames = [];
        for (var i = 0; i < presets.length; i++) presetNames.push(presets[i].name);

        var presetGroup = pal.add("group");
        presetGroup.orientation = "row";
        presetGroup.add("statictext", undefined, "Preset");
        var presetDrop = presetGroup.add("dropdownlist", undefined, presetNames);
        presetDrop.selection = 0;
        presetDrop.preferredSize.width = 290;

        var rowGroup = pal.add("group");
        rowGroup.orientation = "row";
        rowGroup.add("statictext", undefined, "Rows");
        var rowsTxt = rowGroup.add("edittext", undefined, "2");
        rowsTxt.characters = 5;
        rowGroup.add("statictext", undefined, "Columns");
        var colsTxt = rowGroup.add("edittext", undefined, "2");
        colsTxt.characters = 5;

        var gapGroup = pal.add("group");
        gapGroup.orientation = "row";
        gapGroup.add("statictext", undefined, "Gap / inset px");
        var insetTxt = gapGroup.add("edittext", undefined, "16");
        insetTxt.characters = 6;
        gapGroup.add("statictext", undefined, "Radius px");
        var radiusTxt = gapGroup.add("edittext", undefined, "24");
        radiusTxt.characters = 6;

        var organicGroup = pal.add("group");
        organicGroup.orientation = "row";
        organicGroup.add("statictext", undefined, "Organic warp px");
        var organicTxt = organicGroup.add("edittext", undefined, "0");
        organicTxt.characters = 6;
        organicGroup.add("statictext", undefined, "Use 0 for clean straight preset");

        var optionGroup = pal.add("group");
        optionGroup.orientation = "row";
        var fillCheck = optionGroup.add("checkbox", undefined, "Fill / crop videos");
        fillCheck.value = true;
        var wiresCheck = optionGroup.add("checkbox", undefined, "Show mesh + cell guides");
        wiresCheck.value = true;

        var btn = pal.add("button", undefined, "Create / Rebuild Freeform Collage");
        btn.onClick = function () {
            var selectedPreset = presets[presetDrop.selection.index];
            var rows = clampNum(parseInt(rowsTxt.text, 10), 2, 1, 12);
            var cols = clampNum(parseInt(colsTxt.text, 10), 2, 1, 12);
            var layout = selectedPreset.custom ? makeCustomLayout(rows, cols) : selectedPreset;
            createFreeformMesh(
                layout,
                clampNum(parseFloat(insetTxt.text), 16, 0, 500),
                clampNum(parseFloat(radiusTxt.text), 24, 0, 1000),
                clampNum(parseFloat(organicTxt.text), 0, 0, 1000),
                fillCheck.value,
                wiresCheck.value
            );
        };

        var guideText = pal.add("statictext", undefined, "Edge sliding: click an edge-selection button, then drag the selected point handles together in the Comp viewer.", { multiline: true });
        guideText.preferredSize.width = 420;

        var selectGroup1 = pal.add("group");
        selectGroup1.orientation = "row";
        var allBtn = selectGroup1.add("button", undefined, "Select All Handles");
        var cornerBtn = selectGroup1.add("button", undefined, "Select Corners");
        allBtn.onClick = function () { selectAllHandles(); };
        cornerBtn.onClick = function () { selectCornerHandles(); };

        var selectGroup2 = pal.add("group");
        selectGroup2.orientation = "row";
        var vBtn = selectGroup2.add("button", undefined, "Select Next Vertical Edge");
        var hBtn = selectGroup2.add("button", undefined, "Select Next Horizontal Edge");
        vBtn.onClick = function () { selectNextVerticalEdge(); };
        hBtn.onClick = function () { selectNextHorizontalEdge(); };

        var selectGroup3 = pal.add("group");
        selectGroup3.orientation = "row";
        var cellBtn = selectGroup3.add("button", undefined, "Select Next Cell Corners");
        var contentBtn = selectGroup3.add("button", undefined, "Select Collage Layers");
        cellBtn.onClick = function () { selectNextCellCorners(); };
        contentBtn.onClick = function () { selectContentLayers(); };

        pal.layout.layout(true);
        pal.onResizing = pal.onResize = function () { this.layout.resize(); };
        return pal;
    }

    function selectedUsableLayers(comp) {
        var out = [];
        for (var i = 0; i < comp.selectedLayers.length; i++) {
            var L = comp.selectedLayers[i];
            if (L.property("ADBE Transform Group") && L.property("ADBE Mask Parade") && L.name.indexOf(PREFIX_TAG) !== 0) out.push(L);
        }
        out.sort(function (a, b) { return a.index - b.index; });
        return out;
    }

    function createFreeformMesh(layout, inset, radius, organic, fillCrop, showWires) {
        if (!app.project || !(app.project.activeItem instanceof CompItem)) {
            alert("Open a composition first.");
            return;
        }

        var comp = app.project.activeItem;
        var selected = selectedUsableLayers(comp);
        if (selected.length < 1) {
            alert("Select the video/photo layers you want to place in the collage first.");
            return;
        }
        if (selected.length > layout.cells.length) {
            alert("This layout has " + layout.cells.length + " cells, but you selected " + selected.length + " layers. Choose a bigger preset/grid or select fewer layers.");
            return;
        }

        app.beginUndoGroup("Create Halil Freeform Collage v3");
        try {
            var prefix = uniquePrefix();
            var ctrlName = prefix + "_CTRL";
            var ctrl = createController(comp, prefix, inset, radius, fillCrop);

            var r, c;
            for (r = 0; r <= layout.rows; r++) {
                for (c = 0; c <= layout.cols; c++) {
                    var x = comp.width * layout.xStops[c];
                    var y = comp.height * layout.yStops[r];
                    if (organic > 0 && r > 0 && r < layout.rows && c > 0 && c < layout.cols) {
                        x += (Math.random() * 2 - 1) * organic;
                        y += (Math.random() * 2 - 1) * organic;
                    }
                    x = Math.max(0, Math.min(comp.width, x));
                    y = Math.max(0, Math.min(comp.height, y));
                    var label = 11;
                    if ((r === 0 || r === layout.rows) && (c === 0 || c === layout.cols)) label = 2;
                    else if (r === 0 || r === layout.rows || c === 0 || c === layout.cols) label = 9;
                    addHandle(comp, handleName(prefix, r, c), x, y, label);
                }
            }

            if (showWires) createWireLayer(comp, prefix, layout);

            var contentNames = [];
            for (var k = 0; k < selected.length; k++) {
                var layer = selected[k];
                var cellObj = layout.cells[k];
                contentNames.push(layer.name);

                try { layer.threeDLayer = false; } catch (e1) {}
                try { layer.parent = null; } catch (e2) {}
                try { layer.locked = false; } catch (e3) {}

                getOrAddSlider(layer, "HC Pan X", 0);
                getOrAddSlider(layer, "HC Pan Y", 0);
                getOrAddSlider(layer, "HC Zoom %", 0);

                removeOldAutoMasks(layer);
                removeLayerExpressions(layer);

                var masks = layer.property("ADBE Mask Parade");
                var mask = masks.addProperty("ADBE Mask Atom");
                mask.name = "HC3 Auto Freeform Cell " + (k + 1);
                try { mask.property("ADBE Mask Mode").setValue(MaskMode.ADD); } catch (e4) {}
                try { mask.property("ADBE Mask Feather").setValue([0, 0]); } catch (e5) {}
                mask.property("ADBE Mask Shape").expression = maskExpression(prefix, ctrlName, cellObj);

                var tr = layer.property("ADBE Transform Group");
                try { tr.property("ADBE Anchor Point").setValue([layer.width / 2, layer.height / 2]); } catch (e6) {}
                tr.property("ADBE Position").expression = positionExpression(prefix, ctrlName, cellObj);
                tr.property("ADBE Scale").expression = scaleExpression(prefix, ctrlName, cellObj);
            }

            lastBuild = { prefix: prefix, rows: layout.rows, cols: layout.cols, cells: layout.cells, contentNames: contentNames };
            edgeVIndex = 1;
            edgeHIndex = 1;
            cellIndex = 0;

            alert("Done. Drag " + prefix + "_P_row_col handles. Use the select buttons to slide a whole vertical/horizontal edge as a group.");
        } catch (err) {
            alert("Freeform Collage v3 error: " + err.toString());
        } finally {
            app.endUndoGroup();
        }
    }

    function getActiveCompOrLast() {
        if (!app.project || !(app.project.activeItem instanceof CompItem)) return null;
        return app.project.activeItem;
    }

    function ensureLast() {
        if (lastBuild === null) {
            alert("Create a v3 collage first, then use the selection helpers.");
            return false;
        }
        if (!getActiveCompOrLast()) {
            alert("Open the comp that contains the collage first.");
            return false;
        }
        return true;
    }

    function selectLayerNames(comp, names) {
        deselectAll(comp);
        for (var i = 0; i < names.length; i++) {
            var L = layerByName(comp, names[i]);
            if (L) {
                try { L.selected = true; } catch (e) {}
            }
        }
    }

    function selectAllHandles() {
        if (!ensureLast()) return;
        var comp = getActiveCompOrLast();
        var names = [];
        for (var r = 0; r <= lastBuild.rows; r++) {
            for (var c = 0; c <= lastBuild.cols; c++) names.push(handleName(lastBuild.prefix, r, c));
        }
        selectLayerNames(comp, names);
    }

    function selectCornerHandles() {
        if (!ensureLast()) return;
        var comp = getActiveCompOrLast();
        var p = lastBuild.prefix;
        selectLayerNames(comp, [handleName(p,0,0), handleName(p,0,lastBuild.cols), handleName(p,lastBuild.rows,lastBuild.cols), handleName(p,lastBuild.rows,0)]);
    }

    function selectNextVerticalEdge() {
        if (!ensureLast()) return;
        if (lastBuild.cols < 1) return;
        var comp = getActiveCompOrLast();
        var maxInternal = Math.max(1, lastBuild.cols - 1);
        if (edgeVIndex < 1 || edgeVIndex > maxInternal) edgeVIndex = 1;
        var c = edgeVIndex;
        var names = [];
        for (var r = 0; r <= lastBuild.rows; r++) names.push(handleName(lastBuild.prefix, r, c));
        selectLayerNames(comp, names);
        edgeVIndex++;
        if (edgeVIndex > maxInternal) edgeVIndex = 1;
    }

    function selectNextHorizontalEdge() {
        if (!ensureLast()) return;
        if (lastBuild.rows < 1) return;
        var comp = getActiveCompOrLast();
        var maxInternal = Math.max(1, lastBuild.rows - 1);
        if (edgeHIndex < 1 || edgeHIndex > maxInternal) edgeHIndex = 1;
        var r = edgeHIndex;
        var names = [];
        for (var c = 0; c <= lastBuild.cols; c++) names.push(handleName(lastBuild.prefix, r, c));
        selectLayerNames(comp, names);
        edgeHIndex++;
        if (edgeHIndex > maxInternal) edgeHIndex = 1;
    }

    function selectNextCellCorners() {
        if (!ensureLast()) return;
        var comp = getActiveCompOrLast();
        if (lastBuild.cells.length < 1) return;
        if (cellIndex < 0 || cellIndex >= lastBuild.cells.length) cellIndex = 0;
        var co = lastBuild.cells[cellIndex];
        var p = lastBuild.prefix;
        var names = [
            handleName(p, co.r, co.c),
            handleName(p, co.r, co.c + co.cs),
            handleName(p, co.r + co.rs, co.c + co.cs),
            handleName(p, co.r + co.rs, co.c)
        ];
        selectLayerNames(comp, names);
        cellIndex++;
        if (cellIndex >= lastBuild.cells.length) cellIndex = 0;
    }

    function selectContentLayers() {
        if (!ensureLast()) return;
        var comp = getActiveCompOrLast();
        selectLayerNames(comp, lastBuild.contentNames);
    }

    var myPal = buildUI(thisObj);
    if (myPal instanceof Window) {
        myPal.center();
        myPal.show();
    }

})(this);
