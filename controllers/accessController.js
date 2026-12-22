const payementModel = require('../models/payementModel');
const courEtudiantModel = require('../models/courEtudiantModel');
const coursModel = require('../models/coursModel');
const userModel = require('../models/userModel');

function csvEscape(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r;]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const accessController = {
  getManageAccessPage: async function (req, res, next) {
    try {
      const [payments, users, courses] = await Promise.all([
        payementModel.getAllPaymentsWithDetails(),
        userModel.getAllUsers(),
        coursModel.getAllCours(),
      ]);

      const pendingRequests = payments.filter((p) => p.status === 'pending');
      const approvedRecords = payments.filter((p) => p.status === 'approved');
      const rejectedRecords = payments.filter((p) => p.status === 'rejected');
      const historyRecords = payments.filter((p) => p.status !== 'pending');
      const paidCourses = courses.filter((c) => Number(c.payant) === 1);

      const stats = {
        pendingCount: pendingRequests.length,
        pendingAmount: pendingRequests.reduce((sum, p) => sum + (parseFloat(p.payement_montant) || 0), 0),
        approvedCount: approvedRecords.length,
        approvedAmount: approvedRecords.reduce((sum, p) => sum + (parseFloat(p.payement_montant) || 0), 0),
        rejectedCount: rejectedRecords.length,
        totalCount: payments.length,
      };

      const message = req.session.m || null;
      const messageType = req.session.mType || 'info';
      delete req.session.m;
      delete req.session.mType;

      res.render('manageAcces', {
        title: 'Validation des paiements & accès — Administration',
        pendingRequests,
        historyRecords,
        stats,
        students: users.filter((u) => u.type === 'user' || u.type === 'formateur'),
        allUsers: users,
        allCourses: courses,
        paidCourses: paidCourses.length ? paidCourses : courses,
        message,
        messageType,
      });
    } catch (err) {
      next(err);
    }
  },

  approveRequest: async function (req, res, next) {
    try {
      const payment = await payementModel.findById(req.params.id);
      if (!payment) {
        req.session.m = 'Demande introuvable.';
        req.session.mType = 'warning';
        return res.redirect('/manageAcces');
      }
      const adminNote = (req.body && req.body.note ? String(req.body.note) : '').trim();
      await payementModel.updateStatusWithNote(payment.id, 'approved', adminNote || null);
      await courEtudiantModel.addCourEtudiant(payment.id_cours, payment.id_etudiant);
      req.session.m = "Paiement validé : l'accès au cours a été débloqué pour l'étudiant.";
      req.session.mType = 'success';
      return res.redirect('/manageAcces');
    } catch (err) {
      next(err);
    }
  },

  approveBulk: async function (req, res, next) {
    try {
      let ids = req.body.requestIds;
      if (!ids) {
        req.session.m = 'Aucune demande sélectionnée.';
        req.session.mType = 'warning';
        return res.redirect('/manageAcces');
      }
      if (!Array.isArray(ids)) ids = [ids];

      let approvedCount = 0;
      for (const id of ids) {
        const payment = await payementModel.findById(id);
        if (payment && payment.status === 'pending') {
          await payementModel.updateStatus(payment.id, 'approved');
          await courEtudiantModel.addCourEtudiant(payment.id_cours, payment.id_etudiant);
          approvedCount += 1;
        }
      }

      if (approvedCount > 0) {
        req.session.m = `${approvedCount} demande${approvedCount > 1 ? 's validées' : ' validée'} et accès débloqué${approvedCount > 1 ? 's' : ''}.`;
        req.session.mType = 'success';
      } else {
        req.session.m = 'Aucune demande en attente valide n’a été trouvée dans la sélection.';
        req.session.mType = 'warning';
      }
      return res.redirect('/manageAcces');
    } catch (err) {
      next(err);
    }
  },

  rejectRequest: async function (req, res, next) {
    try {
      const payment = await payementModel.findById(req.params.id);
      if (payment) {
        const reason = (req.body && req.body.note ? String(req.body.note) : '').trim();
        await payementModel.updateStatusWithNote(
          payment.id,
          'rejected',
          reason || 'Demande refusée par le secrétariat'
        );
        await courEtudiantModel.deleteCourEtudiant(payment.id_cours, payment.id_etudiant);
        req.session.m = 'La demande a été refusée.';
        req.session.mType = 'warning';
      }
      return res.redirect('/manageAcces');
    } catch (err) {
      next(err);
    }
  },

  grantDirectAccess: async function (req, res, next) {
    try {
      const id_etudiant = req.body.id_etudiant;
      const id_cours = req.body.id_cours;
      const method = (req.body.method || 'sur_place').trim();
      const note = (req.body.note || '').trim();

      const cours = await coursModel.findCourById(id_cours);
      if (!cours || !id_etudiant) {
        req.session.m = 'Veuillez sélectionner un étudiant et un cours valides.';
        req.session.mType = 'warning';
        return res.redirect('/manageAcces');
      }

      const montant =
        req.body.montant !== undefined && req.body.montant !== ''
          ? Math.max(0, parseFloat(req.body.montant) || 0)
          : Number(cours.montant) || 0;
      const receiptRef = `RECU-${Date.now().toString().slice(-6)}`;

      await payementModel.createOrUpdateRequest(
        id_cours,
        id_etudiant,
        montant,
        method,
        receiptRef,
        'approved',
        note || 'Validé directement au secrétariat'
      );
      await courEtudiantModel.addCourEtudiant(id_cours, id_etudiant);
      req.session.m = `Accès accordé avec succès pour le cours « ${cours.titre} » (${receiptRef}).`;
      req.session.mType = 'success';
      return res.redirect('/manageAcces');
    } catch (err) {
      next(err);
    }
  },

  revokeAccess: async function (req, res, next) {
    try {
      const { id_cours, id_etudiant } = req.body;
      if (id_cours && id_etudiant) {
        await courEtudiantModel.deleteCourEtudiant(id_cours, id_etudiant);
        await payementModel.deletePayement(id_cours, id_etudiant);
        req.session.m = "L'accès au cours a été révoqué.";
        req.session.mType = 'warning';
      }
      return res.redirect('/manageAcces');
    } catch (err) {
      next(err);
    }
  },

  exportCsv: async function (req, res, next) {
    try {
      const payments = await payementModel.getAllPaymentsWithDetails();
      const headers = ['ID', 'Date', 'Etudiant', 'Email', 'Cours', 'Montant (EUR)', 'Methode', 'Reference', 'Statut', 'Note'];
      const lines = [headers.join(';')];

      payments.forEach((p) => {
        const dateStr = p.payement_date
          ? new Date(p.payement_date).toISOString().slice(0, 10)
          : '';
        lines.push(
          [
            p.id,
            dateStr,
            `${p.student_prenom || ''} ${p.student_nom || ''}`.trim(),
            p.student_email || '',
            p.cours_titre || '',
            p.payement_montant ?? 0,
            p.payement_method || '',
            p.payement_transaction_id || '',
            p.status || '',
            p.note || '',
          ]
            .map(csvEscape)
            .join(';')
        );
      });

      const fileName = `paiements-novaskill-${new Date().toISOString().slice(0, 10)}.csv`;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      return res.send('\uFEFF' + lines.join('\r\n'));
    } catch (err) {
      next(err);
    }
  },
};

module.exports = accessController;
