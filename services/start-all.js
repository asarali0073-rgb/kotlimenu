// Starts all 4 microservices (each on its own port) inside one Node process.
require('./auth-service/index.js');         // :4001
require('./restaurant-service/index.js');   // :4002
require('./menu-service/index.js');         // :4003
require('./notification-service/index.js'); // :4004
