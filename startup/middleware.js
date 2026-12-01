const cors = require("cors");
const bodyParser = require("body-parser");

// CORS configuration
const corsOptions = {
  origin: process.env.CLIENT_ORIGIN || "*",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  credentials: true,
};

const setupMiddleware = (app) => {
  app.use(cors(corsOptions));
  app.use(bodyParser.json({ limit: "10mb" }));
  app.use(bodyParser.urlencoded({ limit: "10mb", extended: true }));
};

module.exports = setupMiddleware;
