/* Keep the no-JS fallback while avoiding executable inline scripts. */
document.documentElement.className = document.documentElement.className.replace(/\bno-js\b/g, '') + ' js ';
