-- ============================================================================
-- Base de donnees : monitoring_solaire
-- Simulation et supervision d'une installation solaire ENSPD
-- Ce script recree un schema propre et coherent pour le backend Flask.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS monitoring_solaire
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE monitoring_solaire;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS alertes;
DROP TABLE IF EXISTS mesures;
DROP TABLE IF EXISTS configuration_simulation;
DROP TABLE IF EXISTS capteurs;
DROP TABLE IF EXISTS installations;
DROP TABLE IF EXISTS utilisateurs;
DROP TABLE IF EXISTS journal_activite;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- Utilisateurs et securite
-- ----------------------------------------------------------------------------
CREATE TABLE utilisateurs (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  nom_utilisateur VARCHAR(100) NOT NULL,
  email           VARCHAR(150) NOT NULL UNIQUE,
  mot_de_passe    VARCHAR(255) NOT NULL,
  role            ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  actif           TINYINT(1) NOT NULL DEFAULT 1,
  date_creation   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- Journal applicatif
-- ----------------------------------------------------------------------------
CREATE TABLE journal_activite (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  date_evenement DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  type           VARCHAR(50) NOT NULL,
  severite       VARCHAR(20) NOT NULL,
  source         VARCHAR(100) NOT NULL,
  message        TEXT NOT NULL
);

-- ----------------------------------------------------------------------------
-- Installation solaire suivie
-- ----------------------------------------------------------------------------
CREATE TABLE installations (
  id                         INT AUTO_INCREMENT PRIMARY KEY,
  nom                        VARCHAR(120) NOT NULL,
  localisation               VARCHAR(150) DEFAULT 'Campus ENSPD - Douala',
  puissance_nominale_wc      FLOAT NOT NULL,
  nombre_panneaux            INT NOT NULL,
  puissance_par_panneau_wc   FLOAT NOT NULL,
  surface_totale_m2          FLOAT NOT NULL,
  rendement_nominal_pct      FLOAT NOT NULL,
  capacite_batterie_wh       FLOAT NOT NULL,
  tension_batterie_nominale  FLOAT NOT NULL,
  statut                     ENUM('actif', 'maintenance', 'arret') NOT NULL DEFAULT 'actif',
  date_creation              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------------------------------------------
-- Configuration de simulation / mode demo
-- ----------------------------------------------------------------------------
CREATE TABLE configuration_simulation (
  id                           INT AUTO_INCREMENT PRIMARY KEY,
  installation_id              INT NOT NULL,
  mode_source                  ENUM('simulation', 'iot', 'hybride') NOT NULL DEFAULT 'simulation',
  meteo                        ENUM('ensoleille', 'partiellement_nuageux', 'nuageux', 'pluvieux') NOT NULL DEFAULT 'partiellement_nuageux',
  facteur_nuage                FLOAT NOT NULL DEFAULT 0.82,
  intervalle_secondes          INT NOT NULL DEFAULT 300,
  charge_batterie_initiale_pct FLOAT NOT NULL DEFAULT 68.0,
  charge_min_pct               FLOAT NOT NULL DEFAULT 20.0,
  charge_max_pct               FLOAT NOT NULL DEFAULT 98.0,
  auto_seed                    TINYINT(1) NOT NULL DEFAULT 1,
  derniere_generation          DATETIME NULL,
  actif                        TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_sim_installation
    FOREIGN KEY (installation_id) REFERENCES installations(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- Inventaire des capteurs
-- ----------------------------------------------------------------------------
CREATE TABLE capteurs (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  installation_id  INT NOT NULL,
  nom              VARCHAR(120) NOT NULL,
  type             VARCHAR(50) NOT NULL,
  unite            VARCHAR(30) NOT NULL,
  etat             ENUM('marche', 'hors_ligne', 'defectueux') NOT NULL DEFAULT 'marche',
  derniere_lecture DATETIME NULL,
  CONSTRAINT fk_capteur_installation
    FOREIGN KEY (installation_id) REFERENCES installations(id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- Mesures horodatees
-- ----------------------------------------------------------------------------
CREATE TABLE mesures (
  id                       BIGINT AUTO_INCREMENT PRIMARY KEY,
  installation_id          INT NOT NULL,
  source                   ENUM('simulation', 'iot') NOT NULL DEFAULT 'simulation',
  tension                  FLOAT NOT NULL DEFAULT 0,
  courant                  FLOAT NOT NULL DEFAULT 0,
  puissance                FLOAT NOT NULL DEFAULT 0,
  energie_wh               FLOAT NOT NULL DEFAULT 0,
  temperature_ambiante     FLOAT NOT NULL DEFAULT 0,
  temperature_panneau      FLOAT NOT NULL DEFAULT 0,
  humidite                 FLOAT NOT NULL DEFAULT 0,
  ensoleillement           FLOAT NOT NULL DEFAULT 0,
  tension_batterie         FLOAT NOT NULL DEFAULT 0,
  charge_batterie_pct      FLOAT NOT NULL DEFAULT 0,
  consommation_estimee_w   FLOAT NOT NULL DEFAULT 0,
  rendement                FLOAT NOT NULL DEFAULT 0,
  meteo                    VARCHAR(40) NOT NULL DEFAULT 'partiellement_nuageux',
  statut_systeme           VARCHAR(30) NOT NULL DEFAULT 'normal',
  date_mesure              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_mesure_installation
    FOREIGN KEY (installation_id) REFERENCES installations(id) ON DELETE CASCADE,
  INDEX idx_mesures_date (date_mesure),
  INDEX idx_mesures_source (source)
);

-- ----------------------------------------------------------------------------
-- Alertes
-- ----------------------------------------------------------------------------
CREATE TABLE alertes (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  installation_id INT NOT NULL,
  capteur_id      INT NULL,
  mesure_id       BIGINT NULL,
  type            VARCHAR(60) NOT NULL,
  message         TEXT NOT NULL,
  niveau          ENUM('info', 'warning', 'error') NOT NULL DEFAULT 'info',
  acquittee       TINYINT(1) NOT NULL DEFAULT 0,
  date_alerte     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alerte_installation
    FOREIGN KEY (installation_id) REFERENCES installations(id) ON DELETE CASCADE,
  CONSTRAINT fk_alerte_capteur
    FOREIGN KEY (capteur_id) REFERENCES capteurs(id) ON DELETE SET NULL,
  CONSTRAINT fk_alerte_mesure
    FOREIGN KEY (mesure_id) REFERENCES mesures(id) ON DELETE SET NULL,
  INDEX idx_alertes_date (date_alerte),
  INDEX idx_alertes_niveau (niveau)
);

-- ----------------------------------------------------------------------------
-- Donnees initiales
-- ----------------------------------------------------------------------------
INSERT INTO installations (
  nom,
  localisation,
  puissance_nominale_wc,
  nombre_panneaux,
  puissance_par_panneau_wc,
  surface_totale_m2,
  rendement_nominal_pct,
  capacite_batterie_wh,
  tension_batterie_nominale,
  statut
) VALUES (
  'ENSPD Panels Solar',
  'Campus ENSPD - Douala',
  2400,
  6,
  400,
  11.6,
  21.4,
  9600,
  48,
  'actif'
);

INSERT INTO configuration_simulation (
  installation_id,
  mode_source,
  meteo,
  facteur_nuage,
  intervalle_secondes,
  charge_batterie_initiale_pct,
  charge_min_pct,
  charge_max_pct,
  auto_seed,
  actif
) VALUES (
  1,
  'simulation',
  'partiellement_nuageux',
  0.82,
  300,
  68,
  20,
  98,
  1,
  1
);

INSERT INTO capteurs (installation_id, nom, type, unite, etat) VALUES
  (1, 'Capteur de courant ACS712', 'courant', 'A', 'marche'),
  (1, 'Capteur de tension DC', 'tension', 'V', 'marche'),
  (1, 'Sonde temperature panneau', 'temperature', 'C', 'marche'),
  (1, 'Sonde humidite DHT11', 'humidite', '%', 'marche'),
  (1, 'Capteur d''ensoleillement', 'irradiance', 'W/m2', 'marche'),
  (1, 'BMS batterie', 'batterie', 'V / %', 'marche');

-- Mot de passe de demo : admin123
INSERT INTO utilisateurs (nom_utilisateur, email, mot_de_passe, role, actif) VALUES
  ('admin', 'admin@enspd.cm', '$2y$10$e0NRl5e7Fh1Q9KQH8oH6/.JqEphR0pQ8nF5tLp1q5pXqU0pZ8m6vC', 'admin', 1),
  ('exploitant', 'exploitant@enspd.cm', '$2y$10$e0NRl5e7Fh1Q9KQH8oH6/.JqEphR0pQ8nF5tLp1q5pXqU0pZ8m6vC', 'user', 1);

INSERT INTO journal_activite (type, severite, source, message) VALUES
  ('systeme', 'info', 'database.sql', 'Schema monitoring_solaire initialise avec succes.'),
  ('simulation', 'info', 'database.sql', 'Mode simulation active pour alimenter le dashboard en donnees realistes.');
