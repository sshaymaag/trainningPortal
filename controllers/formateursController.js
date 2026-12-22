const formateurModel = require('../models/formateursModel.js');
const userModel = require('../models/userModel.js');
const crypto = require('crypto');

const formateursController = {
  getAddformateursPage: async function (req, res) {
    const message2 = req.session.m || null;
    delete req.session.m;
    res.render('addFormateur', { title: 'Ajouter un formateur', message2 });
  },

  getManageformateursPage: async function (req, res, next) {
    try {
      const formateurs = await formateurModel.getAllformateurs();
      res.render('manageFormateurs', { title: 'Gérer les formateurs', formateurs });
    } catch (err) {
      next(err);
    }
  },

  addformateur: async function (req, res, next) {
    try {
      const nom = (req.body.nom || '').trim();
      const prenom = (req.body.prenom || '').trim();
      const email = (req.body.email || '').trim().toLowerCase();
      const password = req.body.password || '';
      const n = await userModel.getNumberUsersByEmail(email);
      if (n[0].n === 0) {
        await formateurModel.createformateur(
          nom,
          prenom,
          email,
          crypto.createHash('sha256').update(password).digest('hex')
        );
        return res.redirect('/manageformateurs');
      }
      req.session.m = 'Cet email est déjà utilisé.';
      return res.redirect('/addformateur');
    } catch (err) {
      next(err);
    }
  },

  getdeleteformateur: async function (req, res, next) {
    try {
      const formateurId = req.params.id;
      await formateurModel.deleteformateur(formateurId);
      res.redirect('/manageformateurs');
    } catch (err) {
      next(err);
    }
  },

  getUpdateformateur: async function (req, res, next) {
    try {
      const formateurId = req.params.id;
      const formateur = await formateurModel.getformateurById(formateurId);
      if (!formateur) return res.redirect('/manageformateurs');
      const message2 = req.session.m || null;
      delete req.session.m;
      res.render('updateFormateur', {
        title: 'Modifier un formateur',
        formateur,
        message2,
      });
    } catch (err) {
      next(err);
    }
  },

  updateformateur: async function (req, res, next) {
    try {
      const Id = req.body.id;
      const nom = (req.body.nom || '').trim();
      const prenom = (req.body.prenom || '').trim();
      const email = (req.body.email || '').trim().toLowerCase();
      const n = await userModel.getNumberUsersByEmail(email);
      const f = await formateurModel.getformateurById(Id);
      if (!f) return res.redirect('/manageformateurs');

      const password = req.body.password || '';
      if ((n[0].n === 1 && f.email === email) || n[0].n === 0) {
        const finalHash =
          !password || password === '12345'
            ? f.password
            : crypto.createHash('sha256').update(password).digest('hex');
        await formateurModel.updateformateurs(Id, nom, prenom, email, finalHash);
        return res.redirect('/manageformateurs');
      }
      req.session.m = 'Cet email est déjà utilisé par un autre compte.';
      return res.redirect(`/updateformateur/${Id}`);
    } catch (err) {
      next(err);
    }
  },
};

module.exports = formateursController;
