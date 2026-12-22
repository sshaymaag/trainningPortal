const coursModel = require('../models/coursModel');
const courEtudiantModel = require('../models/courEtudiantModel');
const payementModel = require('../models/payementModel');
const { normalizeUrlPath } = require('../utilities/media.js');

module.exports = {
  requestCourseAccess: async function (req, res, next) {
    try {
      const { courId, method, note } = req.body;
      const user = res.locals.currentUser;
      if (!user) {
        req.session.message = 'Veuillez vous connecter pour demander l’accès à un cours.';
        return res.redirect('/login');
      }

      const selectedCour = await coursModel.findCourById(courId);
      if (!selectedCour) {
        return res.redirect('/allCours');
      }

      const existingAccess = await courEtudiantModel.findCourEtudiant(courId, user.id);
      if (existingAccess || selectedCour.payant === 0) {
        return res.redirect(`/cour/${courId}`);
      }

      const chosenMethod = (method || 'sur_place').trim();
      const studentNote = (note || '').trim();
      const requestRef = `REQ-${Date.now().toString().slice(-6)}-${user.id}`;

      await payementModel.createOrUpdateRequest(
        selectedCour.id,
        user.id,
        Number(selectedCour.montant) || 0,
        chosenMethod,
        requestRef,
        'pending',
        studentNote || 'Paiement prévu au centre / virement'
      );

      req.session.message =
        "Votre demande a été enregistrée ! Dès réception de votre règlement par l'administration, l'accès sera débloqué ici.";
      return res.redirect(`/coursDetails/${selectedCour.id}`);
    } catch (err) {
      next(err);
    }
  },

  cancelCourseRequest: async function (req, res, next) {
    try {
      const user = res.locals.currentUser;
      const { courId } = req.body;
      if (!user || !courId) {
        return res.redirect('/mes-cours');
      }

      const existing = await payementModel.findByCourseAndStudent(courId, user.id);
      if (existing && existing.status === 'pending') {
        await payementModel.deletePayement(courId, user.id);
        req.session.message = 'Votre demande en attente a été annulée.';
      }
      const redirectTo = req.body.redirectTo === 'mes-cours' ? '/mes-cours' : `/coursDetails/${courId}`;
      return res.redirect(redirectTo);
    } catch (err) {
      next(err);
    }
  },

  viewCourse: async function (req, res, next) {
    try {
      const { id } = req.params;
      const courData = await coursModel.findCourById(id);
      if (!courData) {
        return res.status(404).render('error', {
          title: 'Cours introuvable',
          statusCode: 404,
          heading: 'Cours introuvable',
          message: "Ce cours n'existe pas ou a été supprimé.",
        });
      }

      const currentUser = res.locals.currentUser;
      if (!currentUser) {
        req.session.message = 'Connectez-vous pour consulter le support PDF de ce cours.';
        return res.redirect('/login');
      }

      const isStaff =
        currentUser.type === 'secretaire' ||
        (currentUser.type === 'formateur' && currentUser.id === courData.tutor_id);
      const enrolled = await courEtudiantModel.findCourEtudiant(id, currentUser.id);

      if (courData.payant !== 0 && !enrolled && !isStaff) {
        req.session.message =
          "Ce cours nécessite une validation de paiement par l'administration avant d'être consulté.";
        return res.redirect(`/coursDetails/${id}`);
      }

      res.render('viewCourse', {
        title: `${courData.titre} — Lecteur de cours`,
        cour: {
          ...courData,
          cours_path: normalizeUrlPath(courData.cours_path),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  myCourses: async function (req, res, next) {
    try {
      const currentUser = res.locals.currentUser;
      const [enrolledCours, allCours, payments] = await Promise.all([
        courEtudiantModel.findCoursByEtudiant(currentUser.id),
        coursModel.getAllCours(),
        payementModel.findByStudent(currentUser.id),
      ]);

      const freeCours = allCours.filter((c) => c.payant === 0);
      const pendingRequests = payments.filter((p) => p.status === 'pending');
      const rejectedRequests = payments.filter((p) => p.status === 'rejected');
      const message = req.session.message || null;
      delete req.session.message;

      res.render('mesCours', {
        title: 'Mes cours — NovaSkill Academy',
        enrolledCours: enrolledCours.map((c) => ({
          ...c,
          cours_path: normalizeUrlPath(c.cours_path),
        })),
        pendingRequests,
        rejectedRequests,
        message,
        freeCours: freeCours.map((c) => ({
          ...c,
          cours_path: normalizeUrlPath(c.cours_path),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
};
