/* ============================================================================
 * Firmware ESP32 - Systeme IoT de supervision solaire - ENSPD
 * NGIMBUS Ange & SIMEN Tifel
 * ----------------------------------------------------------------------------
 * Acquisition des capteurs, calculs, detection d'alertes, signalisation
 * (2 LED + buzzer), transmission Wi-Fi/HTTP (+ secours SMS), watchdog.
 *
 * VERSION CORRIGEE - AJOUTS :
 *   1. Second diviseur de tension pour la BATTERIE (GPIO33) : les seuils
 *      d'alerte portent desormais sur la batterie, plus sur le panneau.
 *   2. Calibration automatique du zero de l'ACS712 au demarrage.
 *   3. Detection des capteurs hors ligne / defectueux.
 *   4. Message indiquant la cause du redemarrage du systeme.
 *   5. Correction du watchdog (initialise une seule fois dans setup).
 *   6. Luminosite faible determinee par seuil logiciel (la LDR reste sur GPIO35).
 * ============================================================================ */

#include <WiFi.h>
#include <HTTPClient.h>
#include "DHT.h"
#include <HardwareSerial.h>
#include <esp_task_wdt.h>
#include <esp_system.h>          // <-- AJOUT : pour connaitre la cause du redemarrage
#include <PZEM004Tv30.h>         // bibliotheque du module PZEM-004T

/* ============================================================================
 * 1. CONFIGURATION GENERALE
 * ============================================================================ */

// --- Wi-Fi ---
const char* WIFI_SSID = "ZTE Blade A54 de Ange Ngimbus";
const char* WIFI_PASS = "bonbonlait3";

// --- Serveur (back-end Flask) ---
const char* SERVER_URL = "http://10.186.250.61:5000/api/inserer_mesure";
const char* API_KEY    = "ENSPD_SOLAR_2026";

// --- Numero de telephone pour les SMS de secours ---
const char* NUMERO_SMS = "+237696417120";

// --- Broches : capteurs analogiques (ADC1 uniquement, compatible Wi-Fi) ---
#define PIN_COURANT           34   // ACS712 (via diviseur 10k/10k)
#define PIN_TENSION_PANNEAU   32   // Diviseur 100k/10k sur le PANNEAU
#define PIN_TENSION_BATTERIE  33   // <-- AJOUT : diviseur 100k/10k sur la BATTERIE
#define PIN_LUMINOSITE        35   // LDR (sortie analogique) - reste inchangee

// --- Broches : capteurs numeriques ---
#define PIN_DHT               16   // DHT11

// --- Broches : liaisons serie (UART) ---
#define RX_PZEM    26
#define TX_PZEM    27
#define RX_SIM800  18
#define TX_SIM800  19

// --- Broches : signalisation ---
#define PIN_LED_ALERTE 21   // LED rouge (alerte) -- la LED verte est sur 3,3V, sans GPIO
#define PIN_BUZZER     13

// --- Constantes de calcul ---
const float VREF            = 3.3;
const float ADC_MAX         = 4095.0;
const float RATIO_DIV       = 11.0;    // diviseurs 100k/10k (panneau ET batterie)
const float SENSIBILITE_ACS = 0.185;   // V/A pour ACS712-05B
float zeroCourant           = 1.25;    // sera recalibre automatiquement au demarrage

// --- Seuils d'alerte ---
const float SEUIL_TEMPERATURE       = 50.0;  // deg C
const float SEUIL_HUMIDITE          = 90.0;  // pourcent
const float SEUIL_BATTERIE_FAIBLE   = 11.5;  // V (batterie plomb 12V) - avertissement
const float SEUIL_BATTERIE_CRITIQUE = 11.0;  // V - coupure imminente
const int   SEUIL_LUMINOSITE        = 500;   // en dessous : luminosite jugee faible

// --- Plages de validite des capteurs (pour detecter une panne) ---
const float COURANT_MIN_VALIDE   = -1.0;   // A
const float COURANT_MAX_VALIDE   = 30.0;   // A
const float BATTERIE_MIN_VALIDE  = 5.0;    // V
const float BATTERIE_MAX_VALIDE  = 16.0;   // V
const float PANNEAU_MAX_VALIDE   = 25.0;   // V

// --- Calcul du rendement ---
const float SURFACE_PANNEAU = 0.378;   // m2 (a ajuster selon le panneau reel)
// Facteur de conversion approximatif luminosite (brut LDR) -> W/m2
// A CALIBRER : relever la valeur brute en plein soleil (~1000 W/m2)
const float COEF_LUX_VERS_WM2 = 1000.0 / 4095.0;

// --- Energie cumulee ---
float energieCumulee_Wh = 0.0;

// --- Anti-spam de l'alerte critique (un seul SMS par episode de coupure) ---
bool alerteCoupureEnvoyee = false;

// --- Cause du dernier redemarrage (AJOUT) ---
String causeReset = "";

// --- Watchdog ---
const int WDT_TIMEOUT = 30;   // secondes

// --- Periode d'acquisition ---
const unsigned long PERIODE_MS = 10000;   // 10 s (mettre 60000 pour 1 min en reel)

/* ============================================================================
 * 2. OBJETS GLOBAUX
 * ============================================================================ */

DHT dht(PIN_DHT, DHT11);
HardwareSerial pzemSerial(2);    // UART2 pour le PZEM
HardwareSerial sim800(1);        // UART1 pour le SIM800L
PZEM004Tv30 pzem(pzemSerial, RX_PZEM, TX_PZEM);

unsigned long dernierEnvoi = 0;

/* ============================================================================
 * 2bis. OUTILS
 * ============================================================================ */

float valeurOuZero(float valeur) {
  if (isnan(valeur) || isinf(valeur)) return 0.0;
  return valeur;
}

String echapperJson(String texte) {
  texte.replace("\\", "\\\\");
  texte.replace("\"", "\\\"");
  texte.replace("\n", " ");
  texte.replace("\r", " ");
  return texte;
}

/* --- AJOUT : etat d'un capteur, en clair --- */
String etatCapteur(bool ok) {
  return ok ? "en ligne" : "defectueux";
}

/* --- AJOUT : cause du dernier demarrage de l'ESP32 --- */
String causeRedemarrage() {
  switch (esp_reset_reason()) {
    case ESP_RST_POWERON:   return "Demarrage normal (mise sous tension)";
    case ESP_RST_EXT:       return "Reinitialisation par le bouton reset";
    case ESP_RST_SW:        return "Reinitialisation logicielle";
    case ESP_RST_PANIC:     return "Redemarrage apres une erreur (panic)";
    case ESP_RST_TASK_WDT:  return "Redemarrage par le watchdog (blocage detecte)";
    case ESP_RST_WDT:       return "Redemarrage par le watchdog materiel";
    case ESP_RST_BROWNOUT:  return "Redemarrage : chute de tension d'alimentation";
    case ESP_RST_DEEPSLEEP: return "Reveil apres veille profonde";
    default:                return "Redemarrage (cause inconnue)";
  }
}

/* ============================================================================
 * 3. INITIALISATION (setup)
 * ============================================================================ */

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("== Demarrage du systeme de supervision solaire== ");

  // --- AJOUT : cause du redemarrage ---
  causeReset = causeRedemarrage();
  Serial.print(">> Cause du demarrage : ");
  Serial.println(causeReset);

  // --- Broches ---
  pinMode(PIN_LED_ALERTE, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_LED_ALERTE, LOW);
  noTone(PIN_BUZZER);
  // La LED verte (allumage) est cablee sur 3,3V via une resistance : aucun code.
  // Le bouton reset est cable sur la broche EN : il agit au niveau materiel.

  // --- Capteurs ---
  analogReadResolution(12);           // ADC 12 bits (0-4095)
  analogSetAttenuation(ADC_11db);
  dht.begin();
  sim800.begin(9600, SERIAL_8N1, RX_SIM800, TX_SIM800);
  // Le PZEM est gere par la bibliotheque (objet "pzem").

  // --- AJOUT : calibration automatique du zero de l'ACS712 ---
  // IMPORTANT : aucun courant ne doit circuler dans le capteur a cet instant.
  Serial.println("Calibration du zero du capteur de courant...");
  float sommeZero = 0;
  for (int i = 0; i < 100; i++) {
    sommeZero += (analogRead(PIN_COURANT) / ADC_MAX) * VREF;
    delay(5);
  }
  zeroCourant = sommeZero / 100.0;
  Serial.print("Zero calibre a : ");
  Serial.print(zeroCourant, 3);
  Serial.println(" V");

  // --- Connexion Wi-Fi ---
  connecterWiFi();

  // --- CORRECTION : le watchdog s'initialise UNE SEULE FOIS, ici ---
  // --- Watchdog : deja initialise par le systeme ESP32.
  //     On ne fait que s'y abonner (pas de re-initialisation).
  esp_task_wdt_add(NULL);

  Serial.println("Initialisation terminee.");
}

/* ============================================================================
 * 4. BOUCLE PRINCIPALE (loop)
 * ============================================================================ */

void loop() {
  yield();
  esp_task_wdt_reset();   // CORRECTION : on "nourrit" le watchdog a chaque tour

  unsigned long maintenant = millis();

  if (maintenant - dernierEnvoi >= PERIODE_MS) {
    dernierEnvoi = maintenant;

    // ---- Etape 1 : acquisition des mesures ----
    float courant          = lireCourant();
    float tensionPanneau   = lireTensionPanneau();    // tension du PANNEAU
    float tensionBatterie  = lireTensionBatterie();   // AJOUT : tension de la BATTERIE
    float temperature      = dht.readTemperature();
    float humidite         = dht.readHumidity();
    int   luminosite       = analogRead(PIN_LUMINOSITE);

    // Lecture du PZEM (cote AC, en sortie d'onduleur)
    float puissanceAC = pzem.power();
    float energieAC   = pzem.energy();

    // ---- AJOUT : etat des capteurs (avant nettoyage des valeurs) ----
    bool dhtOK      = (!isnan(temperature) && !isnan(humidite));
    bool courantOK  = (courant > COURANT_MIN_VALIDE && courant < COURANT_MAX_VALIDE);
    bool batterieOK = (tensionBatterie > BATTERIE_MIN_VALIDE &&
                        tensionBatterie < BATTERIE_MAX_VALIDE);
    bool panneauOK  = (tensionPanneau >= 0 && tensionPanneau < PANNEAU_MAX_VALIDE);
    bool pzemOK     = (!isnan(puissanceAC));
    bool ldrOK      = (luminosite > 0 && luminosite < 4095);

    // Nettoyage des valeurs invalides (nan / inf -> 0)
    if (isnan(puissanceAC)) puissanceAC = 0;
    if (isnan(energieAC))   energieAC   = 0;
    temperature     = valeurOuZero(temperature);
    humidite        = valeurOuZero(humidite);
    courant         = valeurOuZero(courant);
    tensionPanneau  = valeurOuZero(tensionPanneau);
    tensionBatterie = valeurOuZero(tensionBatterie);

    // CORRECTION : la luminosite faible est determinee par un seuil logiciel
    // (la LDR reste branchee sur GPIO35, aucune broche supplementaire requise)
    bool luminositeFaible = (luminosite < SEUIL_LUMINOSITE);

    // ---- Etape 2 : calculs (puissance, energie, rendement) ----
    // La puissance produite se calcule cote PANNEAU (production solaire)
    float puissance   = tensionPanneau * courant;
    float dureeHeures = PERIODE_MS / 1000.0 / 3600.0;
    energieCumulee_Wh += puissance * dureeHeures;
    float rendement   = calculerRendement(puissance, luminosite);

    puissance         = valeurOuZero(puissance);
    energieCumulee_Wh = valeurOuZero(energieCumulee_Wh);
    rendement         = valeurOuZero(rendement);

    // ---- Etape 3 : analyse des seuils ----
    String alerte  = "";
    bool   enAlerte = false;

    if (temperature > SEUIL_TEMPERATURE) {
      alerte += "Surchauffe;";
      enAlerte = true;
    }

    // AJOUT : signaler un capteur defectueux comme une anomalie
    if (!dhtOK)     { alerte += "Capteur DHT11 hors ligne;";  enAlerte = true; }
    if (!courantOK) { alerte += "Capteur de courant defectueux;"; enAlerte = true; }
    if (!pzemOK)    { alerte += "PZEM hors ligne;"; enAlerte = true; }

    // --- CORRECTION : les seuils portent sur la BATTERIE, plus sur le panneau ---
    if (tensionBatterie > 0 && tensionBatterie < SEUIL_BATTERIE_CRITIQUE) {
      alerte += "Coupure systeme solaire imminente - bascule sur secours IoT;";
      enAlerte = true;

      if (!alerteCoupureEnvoyee) {
        String msgCoupure = "ALERTE systeme solaire ENSPD : tension batterie critique ("
                             + String(tensionBatterie, 1)
                             + " V). Bascule sur batterie de secours de l'IoT.";
        envoyerSMS(msgCoupure);
        alerteCoupureEnvoyee = true;
      }
    } else if (tensionBatterie > 0 && tensionBatterie < SEUIL_BATTERIE_FAIBLE) {
      alerte += "Batterie faible;";
      enAlerte = true;
      alerteCoupureEnvoyee = false;
    } else {
      alerteCoupureEnvoyee = false;
    }

    // ---- Etape 4 : signalisation (LED rouge + buzzer) ----
    if (enAlerte) {
      for (int i = 0; i < 3; i++) {
        digitalWrite(PIN_LED_ALERTE, HIGH);
        tone(PIN_BUZZER, 2000);
        delay(150);
        digitalWrite(PIN_LED_ALERTE, LOW);
        noTone(PIN_BUZZER);
        delay(150);
      }
    } else {
      digitalWrite(PIN_LED_ALERTE, LOW);
      noTone(PIN_BUZZER);
    }

    // ---- Affichage de controle (moniteur serie) ----
    Serial.println("---- Mesure ----");
    Serial.print("Tension panneau: ");   Serial.print(tensionPanneau, 2);  Serial.println(" V");
    Serial.print("Tension batterie: ");  Serial.print(tensionBatterie, 2); Serial.println(" V");
    Serial.print("Courant: ");           Serial.print(courant, 2);         Serial.println(" A");
    Serial.print("Puissance: ");         Serial.print(puissance, 2);       Serial.println(" W");
    Serial.print("Energie cumulee: ");   Serial.print(energieCumulee_Wh, 2); Serial.println(" Wh");
    Serial.print("Rendement estime: ");  Serial.print(rendement, 1);       Serial.println(" %");
    Serial.print("Puissance AC (PZEM): "); Serial.print(puissanceAC, 2);   Serial.println(" W");
    Serial.print("Energie consommee (PZEM): "); Serial.print(energieAC, 3); Serial.println(" kWh");
    Serial.print("Temperature: ");       Serial.print(temperature, 1);     Serial.println(" C");
    Serial.print("Humidite: ");          Serial.print(humidite, 1);        Serial.println(" %");
    Serial.print("Luminosite (brut): "); Serial.println(luminosite);
    Serial.print("Luminosite faible: "); Serial.println(luminositeFaible ? "OUI" : "NON");

    // ---- AJOUT : affichage de l'etat des capteurs ----
    Serial.println("---- Etat des capteurs ----");
    Serial.print("DHT11          : "); Serial.println(etatCapteur(dhtOK));
    Serial.print("Capteur courant: "); Serial.println(etatCapteur(courantOK));
    Serial.print("Tension batterie: "); Serial.println(etatCapteur(batterieOK));
    Serial.print("Tension panneau : "); Serial.println(etatCapteur(panneauOK));
    Serial.print("PZEM           : "); Serial.println(etatCapteur(pzemOK));
    Serial.print("LDR            : "); Serial.println(etatCapteur(ldrOK));

    if (enAlerte) { Serial.print("ALERTE: "); Serial.println(alerte); }

    // ---- Etape 5 : mise en forme JSON ----
    String json = construireJSON(tensionPanneau, tensionBatterie, courant, puissance,
                                  energieCumulee_Wh, rendement, puissanceAC, energieAC,
                                  temperature, humidite, luminosite, alerte,
                                  dhtOK, courantOK, batterieOK, panneauOK, pzemOK, ldrOK);

    // ---- Etape 6 : transmission ----
    bool envoiReussi = envoyerDonnees(json);
    if (!envoiReussi) {
      Serial.println("Echec de transmission -> envoi d'une alerte par SMS (secours)");
      envoyerSMS("Alerte : echec de transmission du systeme solaire ENSPD. Veuillez verifier la connexion.");
    }
  }
}

/* ============================================================================
 * 5. FONCTIONS DE LECTURE DES CAPTEURS
 * ============================================================================ */

float lireCourant() {
  // Moyenne de 20 lectures pour stabiliser la mesure
  float somme = 0;
  for (int i = 0; i < 20; i++) {
    somme += analogRead(PIN_COURANT);
    delay(1);
  }
  float vOut = ((somme / 20.0) / ADC_MAX) * VREF;

  // x2 car le signal a traverse un diviseur 10k/10k avant l'ESP32
  float courant = ((vOut - zeroCourant) * 2.0) / SENSIBILITE_ACS;

  // Zone morte : sous 0,1 A, on considere le courant comme nul
  // (evite les petites valeurs negatives parasites au repos)
  if (courant > -0.1 && courant < 0.1) courant = 0.0;

  return courant;
}

float lireTensionPanneau() {
  float somme = 0;
  for (int i = 0; i < 20; i++) {
    somme += analogRead(PIN_TENSION_PANNEAU);
    delay(1);
  }
  float vLue = ((somme / 20.0) / ADC_MAX) * VREF;
  return vLue * RATIO_DIV;
}

/* AJOUT : lecture de la tension de la batterie (second diviseur, GPIO33) */
float lireTensionBatterie() {
  float somme = 0;
  for (int i = 0; i < 20; i++) {
    somme += analogRead(PIN_TENSION_BATTERIE);
    delay(1);
  }
  float vLue = ((somme / 20.0) / ADC_MAX) * VREF;
  return vLue * RATIO_DIV;
}

/* ============================================================================
 * 5bis. CALCUL DU RENDEMENT
 * ----------------------------------------------------------------------------
 * rendement = (puissance / (irradiance x surface)) x 100
 * La LDR ne fournissant pas une irradiance calibree en W/m2, ce calcul donne
 * une ESTIMATION INDICATIVE du rendement, et non une valeur de reference.
 * ============================================================================ */

float calculerRendement(float puissance, int luminositeBrute) {
  float irradianceEstimee = luminositeBrute * COEF_LUX_VERS_WM2;
  if (irradianceEstimee < 10) return 0;   // nuit / obscurite : pas de calcul
  return (puissance / (irradianceEstimee * SURFACE_PANNEAU)) * 100.0;
}

/* ============================================================================
 * 6. CONNEXION WI-FI
 * ============================================================================ */

void connecterWiFi() {
  Serial.print("Connexion au Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  int tentatives = 0;
  while (WiFi.status() != WL_CONNECTED && tentatives < 20) {
    delay(500);
    Serial.print(".");
    tentatives++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println(" connecte.");
    Serial.print("Adresse IP : ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println(" echec de connexion Wi-Fi.");
  }
}

/* ============================================================================
 * 7. CONSTRUCTION DU MESSAGE JSON
 * ============================================================================ */

String construireJSON(float tensionPanneau, float tensionBatterie, float courant,
                       float puissance, float energieWhVal, float rendementVal,
                       float puissanceAC, float energieAC,
                       float temperature, float humidite, int luminosite,
                       String alerte,
                       bool dhtOK, bool courantOK, bool batterieOK,
                       bool panneauOK, bool pzemOK, bool ldrOK) {

  tensionPanneau  = valeurOuZero(tensionPanneau);
  tensionBatterie = valeurOuZero(tensionBatterie);
  courant         = valeurOuZero(courant);
  puissance       = valeurOuZero(puissance);
  energieWhVal    = valeurOuZero(energieWhVal);
  rendementVal    = valeurOuZero(rendementVal);
  puissanceAC     = valeurOuZero(puissanceAC);
  energieAC       = valeurOuZero(energieAC);
  temperature     = valeurOuZero(temperature);
  humidite        = valeurOuZero(humidite);
  alerte          = echapperJson(alerte);

  String json = "{";
  json += "\"api_key\":\"" + String(API_KEY) + "\",";
  json += "\"tension\":" + String(tensionBatterie, 2) + ",";           // compatibilite back-end
  json += "\"tension_batterie\":" + String(tensionBatterie, 2) + ",";
  json += "\"tension_panneau\":" + String(tensionPanneau, 2) + ",";
  json += "\"courant\":" + String(courant, 2) + ",";
  json += "\"puissance\":" + String(puissance, 2) + ",";
  json += "\"energie_wh\":" + String(energieWhVal, 2) + ",";
  json += "\"rendement\":" + String(rendementVal, 1) + ",";
  json += "\"puissance_ac\":" + String(puissanceAC, 2) + ",";
  json += "\"energie_consommee_kwh\":" + String(energieAC, 3) + ",";
  json += "\"temperature\":" + String(temperature, 1) + ",";
  json += "\"humidite\":" + String(humidite, 1) + ",";
  json += "\"ensoleillement\":" + String(luminosite) + ",";

  // AJOUT : etat des capteurs
  json += "\"etat_dht\":\"" + etatCapteur(dhtOK) + "\",";
  json += "\"etat_courant\":\"" + etatCapteur(courantOK) + "\",";
  json += "\"etat_tension_batterie\":\"" + etatCapteur(batterieOK) + "\",";
  json += "\"etat_tension_panneau\":\"" + etatCapteur(panneauOK) + "\",";
  json += "\"etat_pzem\":\"" + etatCapteur(pzemOK) + "\",";
  json += "\"etat_ldr\":\"" + etatCapteur(ldrOK) + "\",";

  // AJOUT : cause du dernier redemarrage
  json += "\"cause_reset\":\"" + echapperJson(causeReset) + "\",";

  json += "\"alerte\":\"" + alerte + "\"";   // dernier champ : pas de virgule
  json += "}";
  return json;
}

/* ============================================================================
 * 8. TRANSMISSION HTTP (Wi-Fi)
 * ============================================================================ */

bool envoyerDonnees(String json) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("Wi-Fi non connecte : tentative de reconnexion...");
    connecterWiFi();
    if (WiFi.status() != WL_CONNECTED) return false;
  }

  HTTPClient http;
  Serial.print("URL cible : ");
  Serial.println(SERVER_URL);
  Serial.println("JSON envoye :");
  Serial.println(json);

  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");

  int codeReponse = http.POST(json);
  String reponseServeur = http.getString();

  Serial.print("Code de reponse HTTP : ");
  Serial.println(codeReponse);
  Serial.print("Reponse serveur : ");
  Serial.println(reponseServeur.length() ? reponseServeur : "(vide)");

  http.end();
  return (codeReponse >= 200 && codeReponse < 300);
}

/* ============================================================================
 * 9. ENVOI SMS (secours GSM via SIM800L)
 * ----------------------------------------------------------------------------
 * Version amelioree : temporisations plus longues (le SIM800L est lent) et
 * affichage des reponses du module pour faciliter le diagnostic.
 * ============================================================================ */
void envoyerSMS(String message) {
  Serial.println(">> Tentative d'envoi d'un SMS...");

  sim800.println("AT");
  delay(1000);
  esp_task_wdt_reset();          // <-- on rassure le watchdog
  afficherReponseSIM();

  sim800.println("AT+CMGF=1");   // mode texte
  delay(1000);
  esp_task_wdt_reset();
  afficherReponseSIM();

  sim800.print("AT+CMGS=\"");
  sim800.print(NUMERO_SMS);
  sim800.println("\"");
  delay(1000);
  esp_task_wdt_reset();
  afficherReponseSIM();

  sim800.print(message);
  delay(500);
  sim800.write(26);              // Ctrl+Z : valide et envoie

  // L'envoi peut prendre plusieurs secondes : on decoupe l'attente
  // en tranches, en rassurant le watchdog entre chaque.
  for (int i = 0; i < 10; i++) {
    delay(500);
    esp_task_wdt_reset();
  }
  afficherReponseSIM();

  Serial.println(">> Fin de la tentative d'envoi SMS.");
}

/* Affiche ce que renvoie le SIM800L (utile pour le diagnostic) */
void afficherReponseSIM() {
  while (sim800.available()) {
    Serial.write(sim800.read());
  }
}
