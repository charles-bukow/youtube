const { serveHTTP } = require("stremio-addon-sdk");
const addonInterface = require("./addon");

const bindAddr = process.env.STREMIO_BIND_ADDR || "127.0.0.1";
const PORT = process.env.PORT || 7000;

serveHTTP(addonInterface, {
  port: PORT,
  bindAddr: bindAddr,
  cacheMaxAge: 5 * 60 // 5 minutes
});

console.log(`\n=== STREMIO YOUTUBE DOCUMENTARIES ADDON ===`);
console.log(`📡 Server started on:  http://${bindAddr}:${PORT}`);
console.log(`🔗 Add to Stremio:     http://${bindAddr}:${PORT}/manifest.json`);
console.log(`❤️  Healthcheck:        http://${bindAddr}:${PORT}/manifest.json`);
console.log(`===========================================\n`);
