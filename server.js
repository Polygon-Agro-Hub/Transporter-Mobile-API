require("dotenv").config();
const http = require("http");
const express = require("express");
const { initSocket } = require("./socket/socket");
const { verifyDatabaseConnections } = require("./startup/database");
const setupMiddleware = require("./startup/middleware");
const setupSwagger = require("./startup/swagger");
const errorHandler = require("./middlewares/error.middleware");
const officerStatusCache = require("./services/officer-status-cache");

// API Route Modules
const userroute = require("./routes/userAuth-routes");
const complainroute = require("./routes/complain-routes");
const orderroute = require("./routes/order-routes");
const returnroute = require("./routes/return-routes");
const holdroute = require("./routes/hold-routes");
const homeroute = require("./routes/home-routes");
const healthroute = require("./routes/health-routes");
const loadroute = require("./routes/load-routes");
const appversionroute = require("./routes/app-version-routes");
const vehicleroute = require("./routes/vehicle-routes");

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = initSocket(server);

// Base Path & Server Port
const BASE_PATH = "/transporter";
const PORT = process.env.PORT || 3000;

// 1. Core Middlewares (CORS, body parser)
setupMiddleware(app);

// 2. Initial Database Connections & Health Verification
verifyDatabaseConnections();

// 3. Pre-warm rejected officers cache
officerStatusCache.triggerGetRejectOfficers().catch((err) => {
  console.warn("Could not pre-warm rejected officers cache:", err.message);
});

// 4. Setup Swagger UI Documentation
setupSwagger(app, BASE_PATH);

// 5. API Routes
app.use(`${BASE_PATH}/api/auth`, userroute);
app.use(`${BASE_PATH}/api/complain`, complainroute);
app.use(`${BASE_PATH}/api/order`, orderroute);
app.use(`${BASE_PATH}/api/return`, returnroute);
app.use(`${BASE_PATH}/api/hold`, holdroute);
app.use(`${BASE_PATH}/api/home`, homeroute);
app.use(`${BASE_PATH}/api/load`, loadroute);
app.use(`${BASE_PATH}/api/app-version`, appversionroute);
app.use(`${BASE_PATH}/api/vehicle-types`, vehicleroute);
app.use(`${BASE_PATH}`, healthroute);

// 6. Centralized Error Handling Middleware
app.use(errorHandler);

// 7. Attach Socket.io and Express app to the HTTP server instance (Required for Vercel & local)
server.io = io;
server.app = app;

// Only listen locally, Vercel will export the handler and call listen internally
if (!process.env.VERCEL) {
  server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🔌 Socket.IO initialized`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
    console.log(`📍 Base Path: ${BASE_PATH}`);
    console.log(`💓 Health Check URL: ${BASE_PATH}/health`);
  });
}

module.exports = server;
