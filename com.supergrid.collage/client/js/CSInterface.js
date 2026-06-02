/*
CSInterface.js  —  minimal CEP bridge

A trimmed CSInterface providing the pieces SuperGrid uses: evalScript() to call
the ExtendScript host, plus host-environment/theme helpers. It talks to the CEP
runtime exposed on window.__adobe_cep__. This is intentionally small; if you
prefer, drop in Adobe's full CEP_Interface.js (same API surface) and it will
keep working.
*/

function CSInterface() {}

/**
 * Evaluate an ExtendScript string in the host (After Effects).
 * @param {string} script   ExtendScript source / function call.
 * @param {function} [callback]  Receives the string the host returned.
 */
CSInterface.prototype.evalScript = function (script, callback) {
    if (typeof callback !== "function") { callback = function () {}; }
    if (window.__adobe_cep__ && window.__adobe_cep__.evalScript) {
        window.__adobe_cep__.evalScript(script, callback);
    } else {
        // Running outside CEP (e.g. plain browser preview) — no host available.
        callback("EvalScript error: host not available");
    }
};

CSInterface.prototype.getApplicationID = function () {
    if (window.__adobe_cep__ && window.__adobe_cep__.getHostEnvironment) {
        try { return JSON.parse(window.__adobe_cep__.getHostEnvironment()).appName; } catch (e) {}
    }
    return "UNKNOWN";
};

CSInterface.prototype.getHostEnvironment = function () {
    if (window.__adobe_cep__ && window.__adobe_cep__.getHostEnvironment) {
        try { return JSON.parse(window.__adobe_cep__.getHostEnvironment()); } catch (e) {}
    }
    return null;
};

/** Returns the extension's root path on disk. */
CSInterface.prototype.getSystemPath = function (pathType) {
    if (window.__adobe_cep__ && window.__adobe_cep__.getSystemPath) {
        return window.__adobe_cep__.getSystemPath(pathType);
    }
    return "";
};
