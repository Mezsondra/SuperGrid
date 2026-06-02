/*
SuperGrid.jsx  —  CEP host engine
Modern CEP rebuild of the SuperGrid / Halil Collage Freeform tool.

This file is the ExtendScript "host" half of the CEP extension. The HTML panel
(client/js/main.js) calls the SG_* functions below through
CSInterface.evalScript(...). All UI now lives in HTML/CSS; this file keeps the
proven mesh + expression engine from Collage_Freeform_v3.jsx and adds:
  1) Animation   — staggered build-in (slide / scale / fade) via one Animate % control
  2) Styling     — per-cell borders, drop shadows, background fill
  3) Content     — index-driven cells so layers can be swapped between cells

It does not copy, reverse-engineer, or modify any third-party plugin code.
*/

#include "json2.js"

// ---------------------------------------------------------------------------
// Constants + small helpers
// ---------------------------------------------------------------------------
var SG_PREFIX = "SG_";
var SG_lastBuild = null;
var SG_edgeVIndex = 1;
var SG_edgeHIndex = 1;
var SG_cellIndex = 0;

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
    return SG_PREFIX + (new Date()).getTime();
}

function jsonOut(ok, data) {
    var payload = { ok: ok };
    if (data) { for (var k in data) { if (data.hasOwnProperty(k)) payload[k] = data[k]; } }
    return JSON.stringify(payload);
}

// ---------------------------------------------------------------------------
// Presets (ported from v3)
// ---------------------------------------------------------------------------
function cell(r, c, rs, cs) { return { r: r, c: c, rs: rs, cs: cs }; }

function presetList() {
    return [
        { name: "Custom grid from Rows / Columns", custom: true, rows: 2, cols: 2 },
        { name: "2 pieces - vertical split", rows: 1, cols: 2,
          xStops: [0, 0.5, 1], yStops: [0, 1],
          cells: [cell(0,0,1,1), cell(0,1,1,1)] },
        { name: "2 pieces - horizontal split", rows: 2, cols: 1,
          xStops: [0, 1], yStops: [0, 0.5, 1],
          cells: [cell(0,0,1,1), cell(1,0,1,1)] },
        { name: "3 pieces - hero left", rows: 2, cols: 2,
          xStops: [0, 0.62, 1], yStops: [0, 0.5, 1],
          cells: [cell(0,0,2,1), cell(0,1,1,1), cell(1,1,1,1)] },
        { name: "3 pieces - hero top", rows: 2, cols: 2,
          xStops: [0, 0.5, 1], yStops: [0, 0.58, 1],
          cells: [cell(0,0,1,2), cell(1,0,1,1), cell(1,1,1,1)] },
        { name: "3 pieces - vertical strips", rows: 1, cols: 3,
          xStops: [0, 0.3333, 0.6667, 1], yStops: [0, 1],
          cells: [cell(0,0,1,1), cell(0,1,1,1), cell(0,2,1,1)] },
        { name: "3 pieces - horizontal strips", rows: 3, cols: 1,
          xStops: [0, 1], yStops: [0, 0.3333, 0.6667, 1],
          cells: [cell(0,0,1,1), cell(1,0,1,1), cell(2,0,1,1)] },
        { name: "4 pieces - clean 2 x 2", rows: 2, cols: 2,
          xStops: [0, 0.5, 1], yStops: [0, 0.5, 1],
          cells: [cell(0,0,1,1), cell(0,1,1,1), cell(1,0,1,1), cell(1,1,1,1)] },
        { name: "4 pieces - big left mosaic", rows: 3, cols: 3,
          xStops: [0, 0.58, 0.79, 1], yStops: [0, 0.42, 0.72, 1],
          cells: [cell(0,0,3,1), cell(0,1,1,2), cell(1,1,1,2), cell(2,1,1,2)] },
        { name: "5 pieces - magazine mosaic", rows: 3, cols: 3,
          xStops: [0, 0.38, 0.68, 1], yStops: [0, 0.45, 0.70, 1],
          cells: [cell(0,0,2,2), cell(0,2,1,1), cell(1,2,1,1), cell(2,0,1,1), cell(2,1,1,2)] },
        { name: "6 pieces - story wall", rows: 3, cols: 3,
          xStops: [0, 0.34, 0.66, 1], yStops: [0, 0.35, 0.66, 1],
          cells: [cell(0,0,2,1), cell(0,1,1,1), cell(0,2,1,1), cell(1,1,1,2), cell(2,0,1,2), cell(2,2,1,1)] },
        { name: "7 pieces - social mosaic", rows: 3, cols: 4,
          xStops: [0, 0.25, 0.50, 0.75, 1], yStops: [0, 0.36, 0.68, 1],
          cells: [cell(0,0,2,2), cell(0,2,1,1), cell(0,3,1,1), cell(1,2,1,2), cell(2,0,1,1), cell(2,1,1,1), cell(2,2,1,2)] },
        { name: "8 pieces - asymmetric grid", rows: 4, cols: 4,
          xStops: [0, 0.26, 0.51, 0.74, 1], yStops: [0, 0.26, 0.52, 0.75, 1],
          cells: [cell(0,0,2,2), cell(0,2,1,1), cell(0,3,1,1), cell(1,2,1,2), cell(2,0,1,1), cell(2,1,1,1), cell(2,2,2,1), cell(2,3,2,1)] },
        { name: "9 pieces - 3 x 3", rows: 3, cols: 3,
          xStops: [0, 0.3333, 0.6667, 1], yStops: [0, 0.3333, 0.6667, 1],
          cells: [cell(0,0,1,1), cell(0,1,1,1), cell(0,2,1,1), cell(1,0,1,1), cell(1,1,1,1), cell(1,2,1,1), cell(2,0,1,1), cell(2,1,1,1), cell(2,2,1,1)] }
    ];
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

// ---------------------------------------------------------------------------
// Effect helpers
// ---------------------------------------------------------------------------
function findEffectByName(layer, name) {
    var fx = layer.property("ADBE Effect Parade");
    if (!fx) return null;
    for (var i = 1; i <= fx.numProperties; i++) {
        if (fx.property(i).name === name) return fx.property(i);
    }
    return null;
}

function getOrAddSlider(layer, name, value) {
    var existing = findEffectByName(layer, name);
    if (existing === null) {
        existing = layer.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
        existing.name = name;
    }
    try { existing.property(1).setValue(value); } catch (e) {}
    return existing;
}

function getOrAddCheckbox(layer, name, value) {
    var existing = findEffectByName(layer, name);
    if (existing === null) {
        existing = layer.property("ADBE Effect Parade").addProperty("ADBE Checkbox Control");
        existing.name = name;
    }
    try { existing.property(1).setValue(value ? 1 : 0); } catch (e) {}
    return existing;
}

function getOrAddColor(layer, name, value) {
    var existing = findEffectByName(layer, name);
    if (existing === null) {
        existing = layer.property("ADBE Effect Parade").addProperty("ADBE Color Control");
        existing.name = name;
    }
    try { existing.property(1).setValue(value); } catch (e) {}
    return existing;
}

function getOrAddEffect(layer, matchName, displayName) {
    var fx = layer.property("ADBE Effect Parade");
    for (var i = 1; i <= fx.numProperties; i++) {
        if (fx.property(i).matchName === matchName) return fx.property(i);
    }
    var e = fx.addProperty(matchName);
    if (displayName) { try { e.name = displayName; } catch (er) {} }
    return e;
}

// ---------------------------------------------------------------------------
// Layer helpers (ported from v3)
// ---------------------------------------------------------------------------
function handleName(prefix, r, c) { return prefix + "_P_" + r + "_" + c; }

function layerByName(comp, nm) { try { return comp.layer(nm); } catch (e) { return null; } }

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

function createController(comp, prefix, s) {
    var ctrl = comp.layers.addNull(comp.duration);
    ctrl.name = prefix + "_CTRL";
    ctrl.label = 14;
    ctrl.guideLayer = true;
    ctrl.shy = false;
    ctrl.property("ADBE Transform Group").property("ADBE Position").setValue([80, 80]);
    ctrl.property("ADBE Transform Group").property("ADBE Scale").setValue([120, 120]);
    // Core (v3)
    getOrAddSlider(ctrl, "Cell Inset px", s.inset);
    getOrAddSlider(ctrl, "Corner Radius px", s.radius);
    getOrAddSlider(ctrl, "Global Zoom %", 0);
    getOrAddCheckbox(ctrl, "Fill / Crop", s.fillCrop);
    // Animation
    getOrAddSlider(ctrl, "Animate %", 100);
    getOrAddSlider(ctrl, "Anim Type", s.animType);    // 0 none,1 slide,2 scale,3 fade+scale,4 slide+fade
    getOrAddSlider(ctrl, "Stagger %", s.stagger);     // per-cell delay, % of timeline
    getOrAddSlider(ctrl, "Direction", s.direction);   // 0 up,1 down,2 left,3 right,4 center
    getOrAddSlider(ctrl, "Ease", s.ease);             // 0 linear,1 smooth,2 back
    // Styling
    getOrAddSlider(ctrl, "Border Width px", s.borderWidth);
    getOrAddSlider(ctrl, "Border Opacity %", 100);
    getOrAddColor(ctrl, "Border Color", s.borderColor);
    getOrAddCheckbox(ctrl, "Shadow On", s.shadowOn);
    getOrAddSlider(ctrl, "Shadow Distance", s.shadowDistance);
    getOrAddSlider(ctrl, "Shadow Softness", s.shadowSoftness);
    getOrAddSlider(ctrl, "Shadow Opacity %", s.shadowOpacity);
    getOrAddColor(ctrl, "Shadow Color", s.shadowColor);
    getOrAddColor(ctrl, "Background Color", s.bgColor);
    return ctrl;
}

// ---------------------------------------------------------------------------
// Expression builders
// ---------------------------------------------------------------------------
function cellCoordsFn(layout) {
    var s = "function cellCoords(idx){\n";
    for (var i = 0; i < layout.cells.length; i++) {
        var cc = layout.cells[i];
        s += " if(idx==" + i + "){return [" + cc.r + "," + cc.c + "," + cc.rs + "," + cc.cs + "];}\n";
    }
    s += " return [0,0,1,1];\n}\n";
    return s;
}

// Index-driven points: the layer reads its own "HC Cell Index" slider, so
// swapping two layers' cell index swaps their content between cells.
function pointsForCellExpr(prefix, ctrlName, layout) {
    var s = "";
    s += "var PRE=" + q(prefix) + ";\n";
    s += "var CTRL=thisComp.layer(" + q(ctrlName) + ");\n";
    s += "var inset=Math.max(0,CTRL.effect(\"Cell Inset px\")(\"Slider\"));\n";
    s += "var idx=Math.round(effect(\"HC Cell Index\")(\"Slider\"));\n";
    s += cellCoordsFn(layout);
    s += "var cc=cellCoords(idx); var r=cc[0],c=cc[1],rs=cc[2],cs=cc[3];\n";
    s += "function H(a,b){return thisComp.layer(PRE+\"_P_\"+a+\"_\"+b).transform.position;}\n";
    s += "function add(a,b){return [a[0]+b[0],a[1]+b[1]];}\n";
    s += "function sub(a,b){return [a[0]-b[0],a[1]-b[1]];}\n";
    s += "function mul(a,k){return [a[0]*k,a[1]*k];}\n";
    s += "function len(a){return Math.sqrt(a[0]*a[0]+a[1]*a[1]);}\n";
    s += "function norm(a){var l=len(a); return (l<0.0001)?[0,0]:[a[0]/l,a[1]/l];}\n";
    s += "var p0=H(r,c); var p1=H(r,c+cs); var p2=H(r+rs,c+cs); var p3=H(r+rs,c);\n";
    s += "var ctr=[(p0[0]+p1[0]+p2[0]+p3[0])/4,(p0[1]+p1[1]+p2[1]+p3[1])/4];\n";
    s += "function insetPoint(p){var v=sub(p,ctr); var l=len(v); if(l<0.0001) return p; var amt=Math.min(inset,l*0.85); return add(ctr,mul(v,(l-amt)/l));}\n";
    s += "var pts=[insetPoint(p0),insetPoint(p1),insetPoint(p2),insetPoint(p3)];\n";
    return s;
}

function bboxExpr(prefix, ctrlName, layout) {
    var s = pointsForCellExpr(prefix, ctrlName, layout);
    s += "var minX=pts[0][0], maxX=pts[0][0], minY=pts[0][1], maxY=pts[0][1];\n";
    s += "for(var i=1;i<pts.length;i++){minX=Math.min(minX,pts[i][0]); maxX=Math.max(maxX,pts[i][0]); minY=Math.min(minY,pts[i][1]); maxY=Math.max(maxY,pts[i][1]);}\n";
    s += "var cw=Math.max(1,maxX-minX); var ch=Math.max(1,maxY-minY);\n";
    return s;
}

// Animation factor t (0..1) for this cell, assumes `idx` already declared.
function animTExpr(ctrlName, n) {
    var s = "";
    s += "var ACT=thisComp.layer(" + q(ctrlName) + ");\n";
    s += "var animPct=ACT.effect(\"Animate %\")(\"Slider\")/100;\n";
    s += "var stag=ACT.effect(\"Stagger %\")(\"Slider\")/100;\n";
    s += "var aType=Math.round(ACT.effect(\"Anim Type\")(\"Slider\"));\n";
    s += "var aDir=Math.round(ACT.effect(\"Direction\")(\"Slider\"));\n";
    s += "var aEase=Math.round(ACT.effect(\"Ease\")(\"Slider\"));\n";
    s += "var nC=" + n + ";\n";
    s += "var span=Math.max(0.0001,1-stag*(nC-1));\n";
    s += "var tRaw=(animPct - idx*stag)/span;\n";
    s += "tRaw=Math.max(0,Math.min(1,tRaw));\n";
    s += "var t=tRaw;\n";
    s += "if(aEase==1){t=tRaw*tRaw*(3-2*tRaw);}\n";
    s += "else if(aEase==2){var bk=1.70158;var x=tRaw-1;t=1+(bk+1)*x*x*x+bk*x*x;}\n";
    return s;
}

function positionExpression(prefix, ctrlName, layout, n) {
    var s = bboxExpr(prefix, ctrlName, layout);
    s += animTExpr(ctrlName, n);
    s += "var px=effect(\"HC Pan X\")(\"Slider\");\n";
    s += "var py=effect(\"HC Pan Y\")(\"Slider\");\n";
    s += "var baseP=[(minX+maxX)/2+px,(minY+maxY)/2+py];\n";
    s += "var off=[0,0];\n";
    s += "if(aType==1||aType==4){\n";
    s += "  var distV=thisComp.height*0.6; var distH=thisComp.width*0.6;\n";
    s += "  if(aDir==0) off=[0,-distV]; else if(aDir==1) off=[0,distV]; else if(aDir==2) off=[-distH,0]; else if(aDir==3) off=[distH,0];\n";
    s += "}\n";
    s += "[baseP[0]+off[0]*(1-t), baseP[1]+off[1]*(1-t)];";
    return s;
}

function scaleExpression(prefix, ctrlName, layout, n) {
    var s = bboxExpr(prefix, ctrlName, layout);
    s += animTExpr(ctrlName, n);
    s += "var sw=Math.max(1,thisLayer.width); var sh=Math.max(1,thisLayer.height);\n";
    s += "var sx=cw/sw*100; var sy=ch/sh*100;\n";
    s += "var fill=CTRL.effect(\"Fill / Crop\")(\"Checkbox\")>=1;\n";
    s += "var base=fill?Math.max(sx,sy):Math.min(sx,sy);\n";
    s += "var zoom=100+CTRL.effect(\"Global Zoom %\")(\"Slider\")+effect(\"HC Zoom %\")(\"Slider\");\n";
    s += "var finalScale=base*zoom/100;\n";
    s += "var aScale=1;\n";
    s += "if(aType==2||aType==3){ aScale=t; }\n";
    s += "[finalScale*aScale, finalScale*aScale];";
    return s;
}

function opacityExpression(ctrlName, n) {
    var s = "var idx=Math.round(effect(\"HC Cell Index\")(\"Slider\"));\n";
    s += animTExpr(ctrlName, n);
    s += "var op=100;\n";
    s += "if(aType==3||aType==4){ op=100*t; }\n";
    s += "op;";
    return s;
}

function maskExpression(prefix, ctrlName, layout) {
    var s = pointsForCellExpr(prefix, ctrlName, layout);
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
        if (m.name.indexOf("HC Auto Cell") === 0 || m.name.indexOf("HC2 Auto Freeform Cell") === 0 ||
            m.name.indexOf("HC3 Auto Freeform Cell") === 0 || m.name.indexOf("SG Auto Cell") === 0) {
            try { m.remove(); } catch (e) {}
        }
    }
}

function removeLayerExpressions(layer) {
    try { layer.property("ADBE Transform Group").property("ADBE Position").expression = ""; } catch (e1) {}
    try { layer.property("ADBE Transform Group").property("ADBE Scale").expression = ""; } catch (e2) {}
    try { layer.property("ADBE Transform Group").property("ADBE Opacity").expression = ""; } catch (e3) {}
}

// ---------------------------------------------------------------------------
// Guide / border / background layers
// ---------------------------------------------------------------------------
function addWirePath(contents, name, expr, color, width, opacity, linkCtrl, ctrlName) {
    var group = contents.addProperty("ADBE Vector Group");
    group.name = name;
    var gc = group.property("ADBE Vectors Group");
    var pathGroup = gc.addProperty("ADBE Vector Shape - Group");
    pathGroup.name = name + " Path";
    pathGroup.property("ADBE Vector Shape").expression = expr;
    var stroke = gc.addProperty("ADBE Vector Graphic - Stroke");
    stroke.name = name + " Stroke";
    if (linkCtrl) {
        stroke.property("ADBE Vector Stroke Color").expression = "thisComp.layer(" + q(ctrlName) + ").effect(\"Border Color\")(\"Color\")";
        stroke.property("ADBE Vector Stroke Width").expression = "thisComp.layer(" + q(ctrlName) + ").effect(\"Border Width px\")(\"Slider\")";
        stroke.property("ADBE Vector Stroke Opacity").expression = "thisComp.layer(" + q(ctrlName) + ").effect(\"Border Opacity %\")(\"Slider\")";
    } else {
        try { stroke.property("ADBE Vector Stroke Color").setValue(color); } catch (e1) {}
        try { stroke.property("ADBE Vector Stroke Width").setValue(width); } catch (e2) {}
        try { stroke.property("ADBE Vector Stroke Opacity").setValue(opacity); } catch (e3) {}
    }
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
    for (r = 0; r <= layout.rows; r++) addWirePath(contents, "Mesh Row " + r, wireExpr(prefix, true, r, layout.rows, layout.cols), [0.1, 0.65, 1], 2, 65, false, null);
    for (c = 0; c <= layout.cols; c++) addWirePath(contents, "Mesh Column " + c, wireExpr(prefix, false, c, layout.rows, layout.cols), [1, 0.25, 0.1], 2, 65, false, null);
    for (var i = 0; i < layout.cells.length; i++) addWirePath(contents, "Cell Outline " + (i + 1), cellWireExpr(prefix, layout.cells[i]), [1, 1, 1], 1, 65, false, null);
    return sh;
}

// Rendered border layer: cell outlines stroked, linked live to the controller.
function createBorderLayer(comp, prefix, layout, ctrlName) {
    var sh = comp.layers.addShape();
    sh.name = prefix + "_BORDERS";
    sh.label = 1;
    sh.shy = false;
    try { sh.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([0, 0]); } catch (e1) {}
    try { sh.property("ADBE Transform Group").property("ADBE Position").setValue([0, 0]); } catch (e2) {}
    var contents = sh.property("ADBE Root Vectors Group");
    for (var i = 0; i < layout.cells.length; i++) {
        addWirePath(contents, "Border " + (i + 1), cellWireExpr(prefix, layout.cells[i]), null, null, null, true, ctrlName);
    }
    return sh;
}

function createBackgroundLayer(comp, prefix, ctrlName, color) {
    var bg = comp.layers.addSolid(color, prefix + "_BG", comp.width, comp.height, comp.pixelAspect, comp.duration);
    bg.property("ADBE Effect Parade"); // ensure effects exist
    var fill = getOrAddEffect(bg, "ADBE Fill", "SG Background Fill");
    try { fill.property("ADBE Fill-0002").expression = "thisComp.layer(" + q(ctrlName) + ").effect(\"Background Color\")(\"Color\")"; } catch (e1) {}
    try { bg.moveToEnd(); } catch (e2) {}
    return bg;
}

function applyDropShadow(layer, ctrlName) {
    var ds = getOrAddEffect(layer, "ADBE Drop Shadow", null);
    var C = "thisComp.layer(" + q(ctrlName) + ")";
    try { ds.property("Opacity").expression = "(" + C + ".effect(\"Shadow On\")(\"Checkbox\")>=1)? " + C + ".effect(\"Shadow Opacity %\")(\"Slider\")*2.55 : 0"; } catch (e1) {}
    try { ds.property("Distance").expression = C + ".effect(\"Shadow Distance\")(\"Slider\")"; } catch (e2) {}
    try { ds.property("Softness").expression = C + ".effect(\"Shadow Softness\")(\"Slider\")"; } catch (e3) {}
    try { ds.property("Shadow Color").expression = C + ".effect(\"Shadow Color\")(\"Color\")"; } catch (e4) {}
    return ds;
}

// ---------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------
function selectedUsableLayers(comp) {
    var out = [];
    for (var i = 0; i < comp.selectedLayers.length; i++) {
        var L = comp.selectedLayers[i];
        if (L.property("ADBE Transform Group") && L.property("ADBE Mask Parade") && L.name.indexOf(SG_PREFIX) !== 0) out.push(L);
    }
    out.sort(function (a, b) { return a.index - b.index; });
    return out;
}

// ---------------------------------------------------------------------------
// Default settings + merge
// ---------------------------------------------------------------------------
function defaultSettings() {
    return {
        presetIndex: 7, rows: 2, cols: 2,
        inset: 16, radius: 24, organic: 0, fillCrop: true, showWires: true,
        animType: 0, stagger: 15, direction: 1, ease: 1,
        borders: false, borderWidth: 0, borderColor: [1, 1, 1, 1],
        shadowOn: false, shadowDistance: 10, shadowSoftness: 20, shadowOpacity: 50, shadowColor: [0, 0, 0, 1],
        background: false, bgColor: [0, 0, 0, 1]
    };
}

function mergeSettings(raw) {
    var d = defaultSettings();
    if (raw) { for (var k in raw) { if (raw.hasOwnProperty(k) && raw[k] !== null && raw[k] !== undefined) d[k] = raw[k]; } }
    return d;
}

// ---------------------------------------------------------------------------
// Public API (called from the panel)
// ---------------------------------------------------------------------------
function SG_getPresets() {
    return JSON.stringify(presetList());
}

function SG_createCollage(argJson) {
    if (!app.project || !(app.project.activeItem instanceof CompItem)) {
        return jsonOut(false, { message: "Open a composition first." });
    }
    var s = mergeSettings(argJson ? JSON.parse(argJson) : null);
    var comp = app.project.activeItem;
    var selected = selectedUsableLayers(comp);
    if (selected.length < 1) {
        return jsonOut(false, { message: "Select the video/photo layers you want to place in the collage first." });
    }

    var presets = presetList();
    var chosen = presets[clampNum(s.presetIndex, 7, 0, presets.length - 1)];
    var layout = chosen.custom ? makeCustomLayout(clampNum(s.rows, 2, 1, 12), clampNum(s.cols, 2, 1, 12)) : chosen;

    if (selected.length > layout.cells.length) {
        return jsonOut(false, { message: "This layout has " + layout.cells.length + " cells but you selected " + selected.length + " layers. Choose a bigger layout or select fewer layers." });
    }

    app.beginUndoGroup("SuperGrid - Create Collage");
    try {
        var prefix = uniquePrefix();
        var ctrlName = prefix + "_CTRL";
        createController(comp, prefix, s);

        var n = layout.cells.length;
        var r, c;
        for (r = 0; r <= layout.rows; r++) {
            for (c = 0; c <= layout.cols; c++) {
                var x = comp.width * layout.xStops[c];
                var y = comp.height * layout.yStops[r];
                if (s.organic > 0 && r > 0 && r < layout.rows && c > 0 && c < layout.cols) {
                    x += (Math.random() * 2 - 1) * s.organic;
                    y += (Math.random() * 2 - 1) * s.organic;
                }
                x = Math.max(0, Math.min(comp.width, x));
                y = Math.max(0, Math.min(comp.height, y));
                var label = 11;
                if ((r === 0 || r === layout.rows) && (c === 0 || c === layout.cols)) label = 2;
                else if (r === 0 || r === layout.rows || c === 0 || c === layout.cols) label = 9;
                addHandle(comp, handleName(prefix, r, c), x, y, label);
            }
        }

        if (s.background) createBackgroundLayer(comp, prefix, ctrlName, s.bgColor);
        if (s.showWires) createWireLayer(comp, prefix, layout);

        var contentNames = [];
        var assignments = [];
        for (var k = 0; k < selected.length; k++) {
            var layer = selected[k];
            contentNames.push(layer.name);
            assignments.push({ idx: k, name: layer.name });

            try { layer.threeDLayer = false; } catch (e1) {}
            try { layer.parent = null; } catch (e2) {}
            try { layer.locked = false; } catch (e3) {}

            getOrAddSlider(layer, "HC Pan X", 0);
            getOrAddSlider(layer, "HC Pan Y", 0);
            getOrAddSlider(layer, "HC Zoom %", 0);
            getOrAddSlider(layer, "HC Cell Index", k);

            removeOldAutoMasks(layer);
            removeLayerExpressions(layer);

            var masks = layer.property("ADBE Mask Parade");
            var mask = masks.addProperty("ADBE Mask Atom");
            mask.name = "SG Auto Cell " + (k + 1);
            try { mask.property("ADBE Mask Mode").setValue(MaskMode.ADD); } catch (e4) {}
            try { mask.property("ADBE Mask Feather").setValue([0, 0]); } catch (e5) {}
            mask.property("ADBE Mask Shape").expression = maskExpression(prefix, ctrlName, layout);

            var tr = layer.property("ADBE Transform Group");
            try { tr.property("ADBE Anchor Point").setValue([layer.width / 2, layer.height / 2]); } catch (e6) {}
            tr.property("ADBE Position").expression = positionExpression(prefix, ctrlName, layout, n);
            tr.property("ADBE Scale").expression = scaleExpression(prefix, ctrlName, layout, n);
            tr.property("ADBE Opacity").expression = opacityExpression(ctrlName, n);

            if (s.shadowOn || true) applyDropShadow(layer, ctrlName); // effect added; gated live by Shadow On
        }

        if (s.borders) createBorderLayer(comp, prefix, layout, ctrlName);

        SG_lastBuild = { prefix: prefix, rows: layout.rows, cols: layout.cols, cells: layout.cells, contentNames: contentNames, n: n };
        SG_edgeVIndex = 1; SG_edgeHIndex = 1; SG_cellIndex = 0;

        return jsonOut(true, { prefix: prefix, n: n, assignments: assignments,
            message: "Created " + n + "-cell collage. Drag the " + prefix + "_P_* handles in the Comp viewer." });
    } catch (err) {
        return jsonOut(false, { message: "SuperGrid error: " + err.toString() });
    } finally {
        app.endUndoGroup();
    }
}

function getActiveComp() {
    if (!app.project || !(app.project.activeItem instanceof CompItem)) return null;
    return app.project.activeItem;
}

// Scan the comp for content layers tagged with "HC Cell Index".
function findContentLayers(comp) {
    var out = [];
    for (var i = 1; i <= comp.numLayers; i++) {
        var L = comp.layer(i);
        try {
            var e = findEffectByName(L, "HC Cell Index");
            if (e) out.push({ layer: L, idx: Math.round(e.property(1).value), eff: e });
        } catch (er) {}
    }
    return out;
}

function SG_listAssignments() {
    var comp = getActiveComp();
    if (!comp) return jsonOut(false, { message: "Open a composition first." });
    var list = findContentLayers(comp);
    var assignments = [];
    for (var i = 0; i < list.length; i++) assignments.push({ idx: list[i].idx, name: list[i].layer.name });
    assignments.sort(function (a, b) { return a.idx - b.idx; });
    return jsonOut(true, { assignments: assignments });
}

function SG_swapCells(idxA, idxB) {
    var comp = getActiveComp();
    if (!comp) return jsonOut(false, { message: "Open a composition first." });
    var list = findContentLayers(comp);
    var la = null, lb = null;
    for (var i = 0; i < list.length; i++) {
        if (list[i].idx === idxA) la = list[i];
        if (list[i].idx === idxB) lb = list[i];
    }
    if (!la || !lb) return jsonOut(false, { message: "Could not find both cells to swap." });
    app.beginUndoGroup("SuperGrid - Swap Cells");
    try {
        la.eff.property(1).setValue(idxB);
        lb.eff.property(1).setValue(idxA);
    } finally { app.endUndoGroup(); }
    return SG_listAssignments();
}

function SG_assignSelectedToCell(idx) {
    var comp = getActiveComp();
    if (!comp) return jsonOut(false, { message: "Open a composition first." });
    if (comp.selectedLayers.length < 1) return jsonOut(false, { message: "Select one content layer first." });
    var L = comp.selectedLayers[0];
    var e = findEffectByName(L, "HC Cell Index");
    if (!e) return jsonOut(false, { message: "Selected layer is not part of a SuperGrid collage." });
    app.beginUndoGroup("SuperGrid - Assign Cell");
    try { e.property(1).setValue(idx); } finally { app.endUndoGroup(); }
    return SG_listAssignments();
}

// Live update of a single controller value from the panel.
function SG_setControl(name, value, kind) {
    var comp = getActiveComp();
    if (!comp) return jsonOut(false, { message: "Open a composition first." });
    var prefix = SG_lastBuild ? SG_lastBuild.prefix : null;
    var ctrl = prefix ? layerByName(comp, prefix + "_CTRL") : null;
    if (!ctrl) {
        // fall back: first layer ending in _CTRL
        for (var i = 1; i <= comp.numLayers; i++) {
            if (comp.layer(i).name.indexOf("_CTRL") >= 0 && comp.layer(i).name.indexOf(SG_PREFIX) === 0) { ctrl = comp.layer(i); break; }
        }
    }
    if (!ctrl) return jsonOut(false, { message: "No collage controller found." });
    var e = findEffectByName(ctrl, name);
    if (!e) return jsonOut(false, { message: "Control not found: " + name });
    app.beginUndoGroup("SuperGrid - Set " + name);
    try { e.property(1).setValue(value); } finally { app.endUndoGroup(); }
    return jsonOut(true, {});
}

function SG_addAnimation(durationFrames, animType, stagger, direction, ease) {
    var comp = getActiveComp();
    if (!comp || !SG_lastBuild) return jsonOut(false, { message: "Create a collage first." });
    var ctrl = layerByName(comp, SG_lastBuild.prefix + "_CTRL");
    if (!ctrl) return jsonOut(false, { message: "Controller not found." });
    app.beginUndoGroup("SuperGrid - Add Build-In");
    try {
        findEffectByName(ctrl, "Anim Type").property(1).setValue(animType);
        findEffectByName(ctrl, "Stagger %").property(1).setValue(stagger);
        findEffectByName(ctrl, "Direction").property(1).setValue(direction);
        findEffectByName(ctrl, "Ease").property(1).setValue(ease);
        var p = findEffectByName(ctrl, "Animate %").property(1);
        while (p.numKeys > 0) p.removeKey(1);
        var t0 = comp.time;
        var t1 = t0 + durationFrames / comp.frameRate;
        p.setValueAtTime(t0, 0);
        p.setValueAtTime(t1, 100);
    } catch (err) {
        return jsonOut(false, { message: "Animation error: " + err.toString() });
    } finally { app.endUndoGroup(); }
    return jsonOut(true, { message: "Build-in animation added over " + durationFrames + " frames." });
}

function SG_removeAnimation() {
    var comp = getActiveComp();
    if (!comp || !SG_lastBuild) return jsonOut(false, { message: "Create a collage first." });
    var ctrl = layerByName(comp, SG_lastBuild.prefix + "_CTRL");
    if (!ctrl) return jsonOut(false, { message: "Controller not found." });
    app.beginUndoGroup("SuperGrid - Remove Animation");
    try {
        var p = findEffectByName(ctrl, "Animate %").property(1);
        while (p.numKeys > 0) p.removeKey(1);
        p.setValue(100);
    } finally { app.endUndoGroup(); }
    return jsonOut(true, {});
}

// ---- Selection helpers (ported from v3) ----
function ensureLast() {
    if (SG_lastBuild === null) return false;
    if (!getActiveComp()) return false;
    return true;
}

function selectLayerNames(comp, names) {
    deselectAll(comp);
    for (var i = 0; i < names.length; i++) {
        var L = layerByName(comp, names[i]);
        if (L) { try { L.selected = true; } catch (e) {} }
    }
}

function SG_selectAllHandles() {
    if (!ensureLast()) return jsonOut(false, { message: "Create a collage first." });
    var comp = getActiveComp();
    var names = [];
    for (var r = 0; r <= SG_lastBuild.rows; r++) {
        for (var c = 0; c <= SG_lastBuild.cols; c++) names.push(handleName(SG_lastBuild.prefix, r, c));
    }
    selectLayerNames(comp, names);
    return jsonOut(true, {});
}

function SG_selectCorners() {
    if (!ensureLast()) return jsonOut(false, { message: "Create a collage first." });
    var comp = getActiveComp();
    var p = SG_lastBuild.prefix;
    selectLayerNames(comp, [handleName(p,0,0), handleName(p,0,SG_lastBuild.cols), handleName(p,SG_lastBuild.rows,SG_lastBuild.cols), handleName(p,SG_lastBuild.rows,0)]);
    return jsonOut(true, {});
}

function SG_selectNextVerticalEdge() {
    if (!ensureLast()) return jsonOut(false, { message: "Create a collage first." });
    var comp = getActiveComp();
    var maxInternal = Math.max(1, SG_lastBuild.cols - 1);
    if (SG_edgeVIndex < 1 || SG_edgeVIndex > maxInternal) SG_edgeVIndex = 1;
    var c = SG_edgeVIndex;
    var names = [];
    for (var r = 0; r <= SG_lastBuild.rows; r++) names.push(handleName(SG_lastBuild.prefix, r, c));
    selectLayerNames(comp, names);
    SG_edgeVIndex++; if (SG_edgeVIndex > maxInternal) SG_edgeVIndex = 1;
    return jsonOut(true, {});
}

function SG_selectNextHorizontalEdge() {
    if (!ensureLast()) return jsonOut(false, { message: "Create a collage first." });
    var comp = getActiveComp();
    var maxInternal = Math.max(1, SG_lastBuild.rows - 1);
    if (SG_edgeHIndex < 1 || SG_edgeHIndex > maxInternal) SG_edgeHIndex = 1;
    var r = SG_edgeHIndex;
    var names = [];
    for (var c = 0; c <= SG_lastBuild.cols; c++) names.push(handleName(SG_lastBuild.prefix, r, c));
    selectLayerNames(comp, names);
    SG_edgeHIndex++; if (SG_edgeHIndex > maxInternal) SG_edgeHIndex = 1;
    return jsonOut(true, {});
}

function SG_selectNextCellCorners() {
    if (!ensureLast()) return jsonOut(false, { message: "Create a collage first." });
    var comp = getActiveComp();
    if (SG_cellIndex < 0 || SG_cellIndex >= SG_lastBuild.cells.length) SG_cellIndex = 0;
    var co = SG_lastBuild.cells[SG_cellIndex];
    var p = SG_lastBuild.prefix;
    selectLayerNames(comp, [
        handleName(p, co.r, co.c), handleName(p, co.r, co.c + co.cs),
        handleName(p, co.r + co.rs, co.c + co.cs), handleName(p, co.r + co.rs, co.c)
    ]);
    SG_cellIndex++; if (SG_cellIndex >= SG_lastBuild.cells.length) SG_cellIndex = 0;
    return jsonOut(true, {});
}

function SG_selectContentLayers() {
    if (!ensureLast()) return jsonOut(false, { message: "Create a collage first." });
    var comp = getActiveComp();
    selectLayerNames(comp, SG_lastBuild.contentNames);
    return jsonOut(true, {});
}
