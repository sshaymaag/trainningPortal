const userModel = require('../models/userModel.js');
const crypto = require('crypto');
const axios = require('axios');
const nodemailer = require('nodemailer');

function createTransporter() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return null;
  }
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function sendMail(to, subject, body) {
  const transporter = createTransporter();
  if (!transporter) {
    return false;
  }
  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_USER,
      to,
      subject,
      html: body,
    });
    console.log('Email sent:', info.response);
    return true;
  } catch (error) {
    console.error('Email send failed:', error.message);
    return false;
  }
}

function hash_SHA256(val) {
  return crypto.createHash('sha256').update(val).digest('hex');
}

function generateRandomString(length = 10) {
  const characters = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let randomString = '';
  for (let i = 0; i < length; i++) {
    randomString += characters[Math.floor(Math.random() * characters.length)];
  }
  return randomString;
}

const userController = {
  getLoginPage: function (req, res) {
    const message = req.session.message || null;
    const verifyUrl = req.session.verifyUrl || null;
    delete req.session.message;
    delete req.session.verifyUrl;
    res.render('login', {
      title: 'Se connecter — NovaSkill Academy',
      message,
      verifyUrl,
    });
  },

  login: async function (req, res, next) {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      const password = req.body.password || '';
      const user = await userModel.getUserByEmail(email);

      if (user && user.password === hash_SHA256(password)) {
        const randomString = generateRandomString(10);
        const date = Date.now().toString();
        const salt = process.env.SESSION_SECRET || 'my-app-secret-salt';
        const sessionKey = hash_SHA256(randomString + date + user.id + salt);
        res.cookie('Cookie', sessionKey, {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
        });
        await userModel.updateSessionKey(sessionKey, user.id);
        return res.redirect('/');
      }

      req.session.message = 'Email ou mot de passe incorrect.';
      return res.redirect('/login');
    } catch (err) {
      next(err);
    }
  },

  getSignupPage: function (req, res) {
    const message2 = req.session.m || null;
    delete req.session.m;
    const recaptchaEnabled = process.env.ENABLE_RECAPTCHA === 'true' && Boolean(process.env.CAPTCHA_SITE_KEY);
    res.render('signup', {
      title: "S'inscrire — NovaSkill Academy",
      message2,
      recaptchaEnabled,
    });
  },

  signup: async function (req, res, next) {
    try {
      const email = (req.body.email || '').trim().toLowerCase();
      const nom = (req.body.nom || '').trim();
      const prenom = (req.body.prenom || '').trim();
      const password = req.body.password || '';

      if (process.env.ENABLE_RECAPTCHA === 'true' && process.env.CAPTCHA_PRIVATE_KEY) {
        const recaptchaResponse = req.body['g-recaptcha-response'];
        const verificationUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${process.env.CAPTCHA_PRIVATE_KEY}&response=${recaptchaResponse}`;
        try {
          const response = await axios.post(verificationUrl);
          if (!response.data || !response.data.success) {
            req.session.m = 'La vérification reCAPTCHA a échoué, veuillez réessayer.';
            return res.redirect('/signup');
          }
        } catch (error) {
          console.error('reCAPTCHA error:', error.message);
          req.session.m = 'Erreur lors de la vérification reCAPTCHA.';
          return res.redirect('/signup');
        }
      }

      const n = await userModel.getNumberUsersByEmail(email);
      if (n[0].n !== 0) {
        req.session.m = 'Un compte existe déjà avec cette adresse email.';
        return res.redirect('/signup');
      }

      const randomString = generateRandomString(10);
      const date = Date.now().toString();
      const salt = process.env.SESSION_SECRET || 'my-app-secret-salt';
      const verifyToken = hash_SHA256(randomString + date + email + salt);

      await userModel.createUser(email, nom, prenom, hash_SHA256(password), verifyToken);

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const verifyLink = `${baseUrl}/verify?token=${verifyToken}`;
      const sent = await sendMail(
        email,
        'Vérifiez votre compte NovaSkill Academy',
        `<p>Bienvenue sur NovaSkill Academy !</p><p><a href="${verifyLink}">Activer mon compte</a></p>`
      );

      if (sent) {
        req.session.message = 'Compte créé ! Vérifiez votre boîte mail pour activer votre compte.';
      } else {
        req.session.message = 'Compte créé ! Vous pouvez vous connecter ou activer votre email via le lien ci-dessous.';
        req.session.verifyUrl = verifyLink;
      }
      return res.redirect('/login');
    } catch (err) {
      next(err);
    }
  },

  verifySignup: async function (req, res, next) {
    try {
      const { token } = req.query;
      if (!token) return res.redirect('/');

      const user = await userModel.getUnverifiedUsersByToken(token);
      if (!user || user.Mail_Verified === 1 || !user.Verify_Token) {
        return res.redirect('/');
      }

      if (token === user.Verify_Token) {
        await userModel.activateUserByToken(token);
        const randomString = generateRandomString(10);
        const date = Date.now().toString();
        const salt = process.env.SESSION_SECRET || 'my-app-secret-salt';
        const sessionKey = hash_SHA256(randomString + date + user.id + salt);
        res.cookie('Cookie', sessionKey, {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
        });
        await userModel.updateSessionKey(sessionKey, user.id);
      }
      return res.redirect('/');
    } catch (err) {
      next(err);
    }
  },

  logout: function (req, res) {
    if (req.session) {
      delete req.session.user;
    }
    res.clearCookie('Cookie');
    res.redirect('/login');
  },
};

module.exports = userController;
