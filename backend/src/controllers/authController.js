const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const Provider = require('../models/Provider');
const Customer = require('../models/Customer');
const Admin = require('../models/Admin');

// ─── PROVIDER ───────────────────────────────────────

exports.registerProvider = async (req, res) => {
  try {
    const { name, type, email, password, phone, address, timezone } = req.body;

    const existing = await Provider.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: 'Email déjà utilisé' });
    }

    const password_hash = await bcrypt.hash(password, 12);

    const provider = await Provider.create({
      provider_id: uuidv4(),
      name, type, email, password_hash,
      phone, address,
      timezone: timezone || 'Africa/Tunis',
      status: 'active'
    });

    const token = jwt.sign(
      { id: provider.provider_id, role: 'provider', email: provider.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({
      message: 'Provider créé avec succès',
      token,
      provider: {
        id: provider.provider_id,
        name: provider.name,
        email: provider.email,
        type: provider.type,
        status: provider.status
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

exports.loginProvider = async (req, res) => {
  try {
    const { email, password } = req.body;

    const provider = await Provider.findOne({ where: { email } });
    // ── CAS 1 : Email introuvable (pas de compte) ──
    if (!provider) {
      return res.status(404).json({
        message: "Aucun compte prestataire n'est associé à cet email",
        error_type: 'user_not_found'
      });
    }

    const isMatch = await bcrypt.compare(password, provider.password_hash);
    // ── CAS 2 : Mot de passe incorrect ──
    if (!isMatch) {
      return res.status(401).json({
        message: 'Mot de passe incorrect',
        error_type: 'wrong_password'
      });
    }

    const token = jwt.sign(
      { id: provider.provider_id, role: 'provider', email: provider.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      message: 'Connexion réussie',
      token,
      provider: {
        id: provider.provider_id,
        name: provider.name,
        email: provider.email,
        type: provider.type,
        status: provider.status
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

// ─── CUSTOMER ───────────────────────────────────────

exports.registerCustomer = async (req, res) => {
  try {
    const { name, email, password, phone, address, city } = req.body;

    const existing = await Customer.findOne({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: 'Email déjà utilisé' });
    }

    const password_hash = await bcrypt.hash(password, 12);

    const customer = await Customer.create({
      customer_id: uuidv4(),
      name, email, password_hash,
      phone, address, city
    });

    const token = jwt.sign(
      { id: customer.customer_id, role: 'customer', email: customer.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.status(201).json({
      message: 'Compte créé avec succès',
      token,
      customer: {
        id: customer.customer_id,
        name: customer.name,
        email: customer.email
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

exports.loginCustomer = async (req, res) => {
  try {
    const { email, password } = req.body;

    const customer = await Customer.findOne({ where: { email } });
    // ── CAS 1 : Email introuvable (pas de compte) ──
    if (!customer) {
      return res.status(404).json({
        message: "Aucun compte n'est associé à cet email",
        error_type: 'user_not_found'
      });
    }

    const isMatch = await bcrypt.compare(password, customer.password_hash);
    // ── CAS 2 : Mot de passe incorrect ──
    if (!isMatch) {
      return res.status(401).json({
        message: 'Mot de passe incorrect',
        error_type: 'wrong_password'
      });
    }

    const token = jwt.sign(
      { id: customer.customer_id, role: 'customer', email: customer.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      message: 'Connexion réussie',
      token,
      customer: {
        id: customer.customer_id,
        name: customer.name,
        email: customer.email
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};

// ─── ADMIN ───────────────────────────────────────

exports.loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    const admin = await Admin.findOne({ where: { email } });
    // ── CAS 1 : Email introuvable ──
    if (!admin) {
      return res.status(404).json({
        message: "Aucun compte administrateur n'est associé à cet email",
        error_type: 'user_not_found'
      });
    }

    if (!admin.is_active) {
      return res.status(403).json({
        message: 'Compte administrateur désactivé',
        error_type: 'account_disabled'
      });
    }

    const isMatch = await bcrypt.compare(password, admin.password_hash);
    // ── CAS 2 : Mot de passe incorrect ──
    if (!isMatch) {
      return res.status(401).json({
        message: 'Mot de passe incorrect',
        error_type: 'wrong_password'
      });
    }

    await admin.update({ last_login_at: new Date() });

    const token = jwt.sign(
      { id: admin.admin_id, role: admin.role, email: admin.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      message: 'Connexion admin réussie',
      token,
      admin: {
        id: admin.admin_id,
        email: admin.email,
        role: admin.role
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur', error: error.message });
  }
};