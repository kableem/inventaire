-- Base de données du projet Inventaire Kablem
-- Inventaire du magasin : chaque ticket produit (QR) est scanné une seule fois par inventaire.
CREATE DATABASE IF NOT EXISTS inventaire_kablem CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE inventaire_kablem;

-- Utilisateurs (même connexion que Magasin Kablem : matricule + mot de passe)
CREATE TABLE IF NOT EXISTS utilisateurs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  matricule VARCHAR(50) NOT NULL UNIQUE,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  mot_de_passe VARCHAR(255) NOT NULL,
  role ENUM('admin', 'chef_magasin', 'magasinier') NOT NULL DEFAULT 'magasinier',
  actif TINYINT(1) NOT NULL DEFAULT 1,
  derniere_connexion TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Compte administrateur par défaut : admin / admin
INSERT IGNORE INTO utilisateurs (id, matricule, nom, prenom, mot_de_passe, role) VALUES
  (1, 'admin', 'Administrateur', 'Inventaire', '$2b$10$cMR/liSl1.OYKZ9F/IL9Ges4pNaJg8iiCfe.nFM/xgoIsmxkZwF6y', 'admin');

-- Campagnes d'inventaire (une seule ouverte à la fois)
CREATE TABLE IF NOT EXISTS inventaires (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(150) NOT NULL,
  statut ENUM('ouvert', 'cloture') NOT NULL DEFAULT 'ouvert',
  cree_par INT NULL,
  cree_le TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  cloture_le TIMESTAMP NULL,
  FOREIGN KEY (cree_par) REFERENCES utilisateurs(id) ON DELETE SET NULL
);

-- Tickets scannés : un ticket (cle) n'est compté qu'une fois par inventaire
CREATE TABLE IF NOT EXISTS scans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  inventaire_id INT NOT NULL,
  cle VARCHAR(255) NOT NULL,           -- identifiant unique du ticket (référence|lot-suffixe|colis, ou le texte du QR)
  qr_brut TEXT NOT NULL,               -- texte exact du QR
  type ENUM('ticket', 'autre') NOT NULL DEFAULT 'ticket',
  reference VARCHAR(100) NULL,
  lot VARCHAR(50) NULL,
  colis INT NULL,
  quantite INT NULL,                   -- confection : pièces dans le colis
  emplacement VARCHAR(30) NULL,
  utilisateur_id INT NULL,
  scanne_le TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
  nb_rescans INT NOT NULL DEFAULT 0,   -- nombre de fois où ce ticket a été rescanné (refusé : déjà traité)
  UNIQUE KEY uk_scan (inventaire_id, cle),
  FOREIGN KEY (inventaire_id) REFERENCES inventaires(id) ON DELETE CASCADE,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
);

-- Chaque rescan refusé (« déjà traité ») : qui, quand
CREATE TABLE IF NOT EXISTS rescans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  scan_id INT NOT NULL,
  utilisateur_id INT NULL,
  scanne_le TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
);
