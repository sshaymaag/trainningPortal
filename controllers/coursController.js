const coursModel = require('../models/coursModel');
const fs = require('fs').promises;
const multer = require('multer');
const path = require('path');
const { normalizeUrlPath, removePublicFile } = require('../utilities/media.js');

async function PasswordForPDF(input, outputName, pass) {
  const muhammara = require('@muhammara/native');
  const Recipe = muhammara.Recipe;
  const outputFile = path.join('public', 'cours', outputName);
  const pdfDoc = new Recipe(input, outputFile);
  pdfDoc
    .encrypt({
      userPassword: pass,
      ownerPassword: pass,
      userProtectionFlag: 4,
    })
    .endPDF();
}

function generateRandomString(length) {
  const characters = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let randomString = '';
  for (let i = 0; i < length; i++) {
    randomString += characters[Math.floor(Math.random() * characters.length)];
  }
  return randomString;
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/cours');
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `tmp.${Date.now()}.${safeName}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const filetypes = /pdf/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    if (mimetype && extname) {
      cb(null, true);
    } else {
      cb(new Error('Seuls les fichiers PDF sont acceptés.'), false);
    }
  },
}).fields([
  { name: 'coursPdf' },
  { name: 'label' },
  { name: 'montant' },
  { name: 'description' },
  { name: 'payant' },
]);

const coursController = {
  getCoursAPIEndpoint: async function (req, res, next) {
    try {
      const q = (req.query.q || '').trim();
      if (!q) {
        return res.json([]);
      }
      const matchedData = await coursModel.Top10CoursByKeyword(q);
      return res.json(matchedData);
    } catch (err) {
      next(err);
    }
  },

  getAddCoursPage: async function (req, res) {
    const message = req.session.m || null;
    delete req.session.m;
    res.render('addCours', { title: 'Ajouter un cours', message });
  },

  getManageCoursPage: async function (req, res, next) {
    try {
      const currentUser = res.locals.currentUser;
      const formateurId = currentUser ? currentUser.id : null;
      const isFormateur = currentUser && currentUser.type === 'formateur';

      const cours = isFormateur
        ? await coursModel.getByTutorWithStats(formateurId)
        : await coursModel.getAllCours();

      const normalizedCours = cours.map((c) => ({
        ...c,
        cours_path: normalizeUrlPath(c.cours_path),
      }));
      res.render('manageCours', {
        title: isFormateur ? 'Mes cours' : 'Gérer les cours',
        cours: normalizedCours,
        formateurId,
      });
    } catch (err) {
      next(err);
    }
  },

  addCours: function (req, res) {
    upload(req, res, async (err) => {
      try {
        if (err) {
          req.session.m = err.message || 'Erreur lors du téléchargement du fichier PDF.';
          return res.redirect('/addCours');
        }
        const label = (req.body.label || '').trim();
        const payant = req.body.payant === '0' ? 0 : 1;
        const montant = payant === 1 && req.body.montant ? parseFloat(req.body.montant) || 0 : 0.0;
        const description = (req.body.description || '').trim();
        const coursPdf = req.files && req.files.coursPdf ? req.files.coursPdf : [];
        const currentUser = res.locals.currentUser;

        if (!coursPdf.length) {
          req.session.m = 'Veuillez sélectionner un fichier PDF.';
          return res.redirect('/addCours');
        }

        const password = generateRandomString(16);
        for (const file of coursPdf) {
          const toInsertPDFname = `${file.fieldname}.${Date.now()}.${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`;
          await PasswordForPDF(file.path, toInsertPDFname, password);
          await fs.unlink(file.path).catch(() => {});
          const coursPath = `/cours/${toInsertPDFname}`;
          await coursModel.addCour(currentUser.id, label, coursPath, description, montant, payant, password);
        }
        return res.redirect('/manageCours');
      } catch (e) {
        console.error(e);
        req.session.m = "Impossible d'ajouter le cours.";
        return res.redirect('/addCours');
      }
    });
  },

  getdeleteCoursFile: async function (req, res, next) {
    try {
      const coursId = req.params.id;
      const cours = await coursModel.findCourById(coursId);
      const currentUser = res.locals.currentUser;
      if (!cours) return res.status(404).json({ message: 'Cours introuvable.' });
      if (currentUser && currentUser.type === 'formateur' && Number(cours.tutor_id) !== Number(currentUser.id)) {
        return res.status(403).json({ message: 'Action non autorisée.' });
      }
      await coursModel.updateCoursPathById(coursId, null);
      if (cours && cours.cours_path) {
        removePublicFile(cours.cours_path);
      }
      res.json({ message: 'Fichier supprimé avec succès.' });
    } catch (err) {
      next(err);
    }
  },

  getUpdateCours: async function (req, res, next) {
    try {
      const coursId = req.params.id;
      const cours = await coursModel.findCourById(coursId);
      if (!cours) return res.redirect('/manageCours');
      const currentUser = res.locals.currentUser;
      if (currentUser && currentUser.type === 'formateur' && Number(cours.tutor_id) !== Number(currentUser.id)) {
        return res.status(403).render('error', {
          title: 'Accès refusé',
          statusCode: 403,
          heading: 'Accès restreint',
          message: 'Vous pouvez uniquement modifier vos propres cours.',
        });
      }
      const message = req.session.m || null;
      delete req.session.m;
      res.render('updateCours', {
        title: 'Modifier un cours',
        cours: {
          ...cours,
          cours_path: normalizeUrlPath(cours.cours_path),
        },
        message,
      });
    } catch (err) {
      next(err);
    }
  },

  updateCours: function (req, res) {
    upload(req, res, async (err) => {
      try {
        const Id = req.body.id;
        if (err) {
          req.session.m = err.message || 'Erreur lors de la mise à jour du PDF.';
          return res.redirect(`/updateCours/${Id}`);
        }
        const existingCours = await coursModel.findCourById(Id);
        if (!existingCours) return res.redirect('/manageCours');
        const currentUser = res.locals.currentUser;
        if (currentUser && currentUser.type === 'formateur' && Number(existingCours.tutor_id) !== Number(currentUser.id)) {
          return res.status(403).render('error', {
            title: 'Accès refusé',
            statusCode: 403,
            heading: 'Accès restreint',
            message: 'Vous pouvez uniquement modifier vos propres cours.',
          });
        }

        const label = (req.body.label || existingCours.titre).trim();
        const payant = req.body.payant === '0' ? 0 : 1;
        const montant = payant === 1 && req.body.montant ? parseFloat(req.body.montant) || 0 : 0.0;
        const description = (req.body.description || '').trim();
        const tutorId = existingCours.tutor_id || res.locals.currentUser.id;
        const uploadedFiles = req.files && req.files.coursPdf ? req.files.coursPdf : [];

        if (uploadedFiles.length > 0) {
          const file = uploadedFiles[0];
          const toInsertPDFname = `${file.fieldname}.${Date.now()}.${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`;
          const password = generateRandomString(16);
          await PasswordForPDF(file.path, toInsertPDFname, password);
          await fs.unlink(file.path).catch(() => {});
          if (existingCours.cours_path) {
            removePublicFile(existingCours.cours_path);
          }
          const coursPath = `/cours/${toInsertPDFname}`;
          await coursModel.updateCourById(Id, tutorId, label, coursPath, description, montant, payant, password);
        } else {
          await coursModel.updateCourById(
            Id,
            tutorId,
            label,
            existingCours.cours_path,
            description,
            montant,
            payant,
            existingCours.password
          );
        }
        return res.redirect('/manageCours');
      } catch (e) {
        console.error(e);
        return res.redirect('/manageCours');
      }
    });
  },

  getdeleteCours: async function (req, res, next) {
    try {
      const coursId = req.params.id;
      const cours = await coursModel.findCourById(coursId);
      const currentUser = res.locals.currentUser;
      if (cours && currentUser && currentUser.type === 'formateur' && Number(cours.tutor_id) !== Number(currentUser.id)) {
        return res.status(403).render('error', {
          title: 'Accès refusé',
          statusCode: 403,
          heading: 'Accès restreint',
          message: 'Vous pouvez uniquement supprimer vos propres cours.',
        });
      }
      if (cours && cours.cours_path) {
        removePublicFile(cours.cours_path);
      }
      await coursModel.deleteCourById(coursId);
      res.redirect('/manageCours');
    } catch (err) {
      next(err);
    }
  },
};

module.exports = coursController;
