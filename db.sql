DROP DATABASE IF EXISTS lineopole;
CREATE DATABASE lineopole CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lineopole;

CREATE TABLE users (
  id INT NOT NULL AUTO_INCREMENT,
  nom VARCHAR(50),
  prenom VARCHAR(50),
  email VARCHAR(255) UNIQUE,
  password VARCHAR(255) NOT NULL,
  type VARCHAR(50) DEFAULT 'user',
  Mail_Verified TINYINT(1) DEFAULT 0,
  Verify_Token VARCHAR(90),
  session_key VARCHAR(90),
  PRIMARY KEY (id)
);

-- Password for all demo accounts is: 1234
INSERT INTO users (id, nom, prenom, email, password, type, Mail_Verified) VALUES
  (1, 'Laurent', 'Camille', 'admin@novaskill.demo', '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', 'secretaire', 1),
  (2, 'Mercier', 'Thomas', 'thomas.mercier@novaskill.demo', '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', 'formateur', 1),
  (3, 'Moreau', 'Inès', 'ines.moreau@novaskill.demo', '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', 'formateur', 1),
  (4, 'Bernard', 'Lucas', 'lucas.bernard@novaskill.demo', '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4', 'user', 1);

CREATE TABLE events (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  label VARCHAR(200),
  caption TEXT,
  description TEXT
);

INSERT INTO events (id, label, caption, description) VALUES
  (1, 'Hackathon Tech & Prototypage Rapide',
      '48 heures d''innovation collaborative encadrées par nos mentors produit et ingénierie.',
      'Rejoignez nos équipes pluridisciplinaires pour concevoir, prototyper et présenter une application fonctionnelle en conditions réelles.\nAteliers de cadrage produit, revues d''architecture et pitch final devant un jury de professionnels.'),
  (2, 'Masterclass Design System & Ergonomie UI',
      'Une session pratique dédiée à la création d''interfaces cohérentes et accessibles.',
      'Découvrez comment structurer une bibliothèque de composants réutilisables, définir des tokens visuels durables et fluidifier la passation entre designers et développeurs front-end.'),
  (3, 'Demo Day & Rencontres Recruteurs',
      'Présentation des projets de fin de parcours devant nos entreprises partenaires.',
      'Nos apprenants présentent leurs réalisations web, data et design devant un panel de recruteurs et CTO partenaires.\nEntretiens directs, retours personnalisés et networking sur le campus.');

CREATE TABLE events_images (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  eventID INT,
  path VARCHAR(150),
  FOREIGN KEY (eventID) REFERENCES events(id) ON DELETE CASCADE
);

INSERT INTO events_images (eventID, path) VALUES
  (1, '/eventsUploads/event-bootcamp.jpg'),
  (2, '/eventsUploads/event-design.jpg'),
  (3, '/eventsUploads/event-demoday.svg');

CREATE TABLE formations (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  label VARCHAR(200),
  duree INT,
  description TEXT
);

INSERT INTO formations (id, label, duree, description) VALUES
  (1, 'Développement Web Full-Stack', 2,
      'Maîtrisez Node.js, Express, les API REST, React et les bases de données SQL à travers trois projets concrets.\nParcours certifiant avec accompagnement individuel et soutenance devant jury.'),
  (2, 'Design Produit UI/UX & Figma', 2,
      'Apprenez la recherche utilisateur, le wireframing, la création de design systems complets et le prototypage interactif.\nIdéal pour concevoir des interfaces web et mobiles modernes.'),
  (3, 'Data Analytics & Python Appliqué', 2,
      'Exploitez, nettoyez et visualisez des jeux de données complexes avec Python, Pandas et SQL.\nConstruisez des tableaux de bord décisionnels clairs pour les équipes métier.'),
  (4, 'Architecture Cloud & DevOps', 2,
      'Déployez des applications fiables grâce à Docker, l''intégration continue (CI/CD), la surveillance et la sécurisation des environnements serveur.'),
  (5, 'Audit Cybersécurité OWASP', 1,
      'Journée intensive pour identifier et corriger les failles web critiques (injections, XSS, gestion des sessions et contrôle d''accès).'),
  (6, 'Prototypage Mobile & Ergonomie', 1,
      'Atelier pratique d''une journée pour concevoir et tester le parcours complet d''une application mobile orientée utilisateur.'),
  (7, 'Product Management Agile', 1,
      'Priorisez votre backlog, rédigez des user stories actionnables et animez vos rituels produit efficacement en une journée.'),
  (8, 'Modélisation SQL & API REST', 1,
      'Session intensive sur la conception de schémas relationnels propres, l''indexation et l''exposition d''endpoints sécurisés.');

CREATE TABLE formations_images (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  formationID INT,
  path VARCHAR(150),
  FOREIGN KEY (formationID) REFERENCES formations(id) ON DELETE CASCADE
);

INSERT INTO formations_images (formationID, path) VALUES
  (1, '/formationsUploads/formation-web.jpg'),
  (2, '/formationsUploads/formation-ux.jpg'),
  (3, '/formationsUploads/formation-data.svg'),
  (4, '/formationsUploads/formation-cloud.svg'),
  (5, '/formationsUploads/formation-security.svg'),
  (6, '/formationsUploads/formation-mobile.svg'),
  (7, '/formationsUploads/formation-product.svg'),
  (8, '/formationsUploads/formation-web.jpg');

CREATE TABLE cours (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tutor_id INT DEFAULT NULL,
  titre VARCHAR(100) NOT NULL,
  cours_path VARCHAR(200) UNIQUE DEFAULT NULL,
  description TEXT,
  montant DECIMAL(6, 2) DEFAULT 0.00,
  payant TINYINT(1) DEFAULT 0,
  password VARCHAR(100) DEFAULT NULL,
  FULLTEXT KEY titre (titre),
  FOREIGN KEY (tutor_id) REFERENCES users(id) ON DELETE SET NULL
);

INSERT INTO cours (id, tutor_id, titre, cours_path, description, montant, payant, password) VALUES
  (1, 2, 'Architecture API REST avec Node.js', '/cours/nodejs-api-guide.pdf',
      'Guide complet pour structurer une application Express modulaire : middlewares, sécurité des sessions, validation et gestion d''erreurs.',
      0.00, 0, NULL),
  (2, 2, 'Modélisation Relationnelle & SQL', '/cours/sql-design-patterns.pdf',
      'Apprenez à concevoir des schémas MySQL robustes, maîtriser les jointures et prévenir les injections SQL grâce aux requêtes préparées.',
      0.00, 0, NULL),
  (3, 3, 'Design Systems & UI Architecture', '/cours/react-ui-architecture.pdf',
      'Méthodologie complète pour bâtir une interface moderne : tokens visuels, hiérarchie typographique, composants réutilisables et accessibilité.',
      49.00, 1, NULL),
  (4, 2, 'Analyse de Données avec Python', '/cours/python-data-lab.pdf',
      'Support pratique avec exercices guidés sur le nettoyage de données, les indicateurs clés et l''automatisation de rapports PDF.',
      39.00, 1, NULL);

CREATE TABLE etudiant_cour (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  id_cours INT DEFAULT NULL,
  id_etudiant INT DEFAULT NULL,
  DateEnrollement DATE DEFAULT (CURDATE()),
  UNIQUE KEY id_cours_etudiant (id_cours, id_etudiant),
  FOREIGN KEY (id_cours) REFERENCES cours(id) ON DELETE CASCADE,
  FOREIGN KEY (id_etudiant) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO etudiant_cour (id_cours, id_etudiant) VALUES
  (3, 4);

CREATE TABLE payement (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  id_cours INT DEFAULT NULL,
  id_etudiant INT DEFAULT NULL,
  payement_montant DECIMAL(6, 2) DEFAULT NULL,
  payement_method VARCHAR(30) DEFAULT NULL,
  payement_transaction_id VARCHAR(100) UNIQUE DEFAULT NULL,
  payement_payer_id VARCHAR(100) DEFAULT NULL,
  status VARCHAR(20) DEFAULT 'approved',
  note VARCHAR(255) DEFAULT NULL,
  payement_date DATE DEFAULT (CURDATE()),
  UNIQUE KEY id_cours_etudiant (id_cours, id_etudiant),
  FOREIGN KEY (id_cours) REFERENCES cours(id) ON DELETE CASCADE,
  FOREIGN KEY (id_etudiant) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO payement (id_cours, id_etudiant, payement_montant, payement_method, payement_transaction_id, status, note) VALUES
  (3, 4, 49.00, 'sur_place', 'RECU-2026-014', 'approved', 'Règlement validé à l''accueil du campus'),
  (4, 4, 39.00, 'virement', 'REQ-2026-089', 'pending', 'Virement effectué ce matin — réf. VIR-8842');
