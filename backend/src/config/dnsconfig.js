// config/dnsConfig.js
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4']);
console.log("🌐 Node.js DNS forced to Google Servers (8.8.8.8)");