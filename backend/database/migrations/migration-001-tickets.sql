-- Version simple, sans connexion : chaque ticket scanné.
-- La Date/Heure imprimée sur le ticket est unique : un 2e scan de la même date/heure = « déjà traité ».
USE inventaire_kablem;

CREATE TABLE IF NOT EXISTS tickets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  date_heure DATETIME NOT NULL,        -- Date/Heure du ticket (identifiant unique)
  reference VARCHAR(100) NULL,
  quantite INT NULL,
  odl VARCHAR(100) NULL,
  machine VARCHAR(100) NULL,
  qr_brut TEXT NOT NULL,               -- texte exact du QR
  scanne_le TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uk_date_heure (date_heure)
);
