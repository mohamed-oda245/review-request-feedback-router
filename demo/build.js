const fs = require('fs');
const R = __dirname.replace(/\/demo$/, '');
const mod = (n) => 'define(' + JSON.stringify(n) + ', function (module, exports) {\n' + fs.readFileSync(R + '/src/' + n + '.js', 'utf8') + '\n});\n\n';
let out = '/* Browser bundle of src/: requests, router, summary. Same code as the tests. */\n(function () {\n  var modules = {}, cache = {};\n';
out += '  function define(n, f) { modules[n] = f; }\n  function req(n) { if (cache[n]) return cache[n].exports; var m = { exports: {} }; cache[n] = m; modules[n](m, m.exports); return m.exports; }\n\n';
for (const n of ['requests', 'router', 'summary']) out += mod(n);
out += '  window.RRR = { requests: req("requests"), router: req("router"), summary: req("summary") };\n})();\n';
fs.writeFileSync(__dirname + '/bundle.js', out);
console.log('demo/bundle.js', out.length, 'bytes');
