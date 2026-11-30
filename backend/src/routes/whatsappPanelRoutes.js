const express = require("express");
const router = express.Router();
const { authenticate, requireRole } = require("../middlewares/authMiddleware");
const { createWhatsAppSsoLink } = require("../controllers/whatsappSsoController");

router.post("/sso", authenticate, requireRole(1, 2), createWhatsAppSsoLink);

module.exports = router;
