# -*- coding: utf-8 -*-
"""
Backend Flask pour la supervision solaire ENSPD.

Fonctions principales:
- ingestion de mesures IoT depuis un ESP32
- simulation realiste de production solaire si aucune donnee n'est disponible
- consultation du dernier etat, de l'historique et des capteurs
- export CSV
- authentification simple utilisateur / administrateur
"""

from datetime import datetime, timedelta
import csv
import io
import math
import random

from flask import Flask, Response, jsonify, request, session
from flask_cors import CORS
import mysql.connector
from mysql.connector import Error
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
app.secret_key = "ENSPD_SECRET_2026"
CORS(
    app,
    supports_credentials=True,
    origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
)

DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "",
    "database": "monitoring_solaire",
}

API_KEY = "ENSPD_SOLAR_2026"
DEFAULT_INSTALLATION_ID = 1


def get_db():
    return mysql.connector.connect(**DB_CONFIG)


def clamp(value, minimum, maximum):
    return max(minimum, min(value, maximum))


def now_utc():
    return datetime.now()


def parse_datetime(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", ""))
    except ValueError:
        return None


def get_payload():
    return request.get_json(silent=True) or request.form.to_dict() or {}


def safe_float(value, default=0.0):
    try:
        if value in (None, ""):
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def safe_int(value, default=0):
    try:
        if value in (None, ""):
            return default
        return int(value)
    except (TypeError, ValueError):
        return default


def json_error(message, status=400):
    return jsonify({"erreur": message}), status


def require_login():
    if not session.get("user_id"):
        return json_error("Authentification requise.", 401)
    return None


def require_admin():
    auth_error = require_login()
    if auth_error:
        return auth_error
    if session.get("user_role") != "admin":
        return json_error("Acces administrateur requis.", 403)
    return None


def journaliser(conn, type_, severite, source, message):
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO journal_activite (type, severite, source, message) "
        "VALUES (%s, %s, %s, %s)",
        (type_, severite, source, message),
    )
    cur.close()


def get_installation_context(conn, installation_id=DEFAULT_INSTALLATION_ID):
    cur = conn.cursor(dictionary=True)
    cur.execute(
        """
        SELECT
            i.id,
            i.nom,
            i.localisation,
            i.puissance_nominale_wc,
            i.nombre_panneaux,
            i.puissance_par_panneau_wc,
            i.surface_totale_m2,
            i.rendement_nominal_pct,
            i.capacite_batterie_wh,
            i.tension_batterie_nominale,
            i.statut,
            cs.mode_source,
            cs.meteo,
            cs.facteur_nuage,
            cs.intervalle_secondes,
            cs.charge_batterie_initiale_pct,
            cs.charge_min_pct,
            cs.charge_max_pct,
            cs.auto_seed,
            cs.derniere_generation
        FROM installations i
        LEFT JOIN configuration_simulation cs
          ON cs.installation_id = i.id AND cs.actif = 1
        WHERE i.id = %s
        LIMIT 1
        """,
        (installation_id,),
    )
    row = cur.fetchone()
    cur.close()
    return row


def get_latest_measure(conn, installation_id=DEFAULT_INSTALLATION_ID):
    cur = conn.cursor(dictionary=True)
    cur.execute(
        "SELECT * FROM mesures WHERE installation_id = %s ORDER BY date_mesure DESC LIMIT 1",
        (installation_id,),
    )
    row = cur.fetchone()
    cur.close()
    return row


def format_alert_row(row):
    return {
        "type": row["type"],
        "message": row["message"],
        "niveau": row["niveau"],
        "date_alerte": str(row["date_alerte"]),
    }


def daylight_factor(moment):
    day_of_year = moment.timetuple().tm_yday
    seasonal_shift = math.sin((2 * math.pi / 365.0) * (day_of_year - 81))
    sunrise = 6.0 - 0.45 * seasonal_shift
    sunset = 18.2 + 0.45 * seasonal_shift
    solar_hour = moment.hour + (moment.minute / 60.0)
    if solar_hour <= sunrise or solar_hour >= sunset:
        return 0.0
    ratio = (solar_hour - sunrise) / max(sunset - sunrise, 0.1)
    return max(0.0, math.sin(math.pi * ratio))


def weather_profile(weather_name):
    profiles = {
        "ensoleille": {"irradiance": 1.00, "humidity": 0.75, "temperature": 1.10},
        "partiellement_nuageux": {"irradiance": 0.82, "humidity": 0.95, "temperature": 1.00},
        "nuageux": {"irradiance": 0.55, "humidity": 1.10, "temperature": 0.92},
        "pluvieux": {"irradiance": 0.30, "humidity": 1.25, "temperature": 0.85},
    }
    return profiles.get(weather_name or "partiellement_nuageux", profiles["partiellement_nuageux"])


def derive_status(payload):
    if payload["charge_batterie_pct"] < 25 or payload["temperature_panneau"] > 68:
        return "critique"
    if payload["ensoleillement"] > 150 and payload["rendement"] < 78:
        return "degrade"
    return "normal"


def create_alert_candidates(payload):
    alerts = []

    if payload["charge_batterie_pct"] < 25:
        alerts.append(
            {
                "type": "batterie_basse",
                "message": f"Batterie faible: {payload['charge_batterie_pct']:.1f}%",
                "niveau": "warning" if payload["charge_batterie_pct"] >= 18 else "error",
            }
        )

    if payload["temperature_panneau"] > 68:
        alerts.append(
            {
                "type": "surchauffe",
                "message": f"Surchauffe panneau: {payload['temperature_panneau']:.1f} C",
                "niveau": "error",
            }
        )

    if payload["ensoleillement"] > 600 and payload["puissance"] < 0.22 * payload["puissance_nominale_wc"]:
        alerts.append(
            {
                "type": "rendement_faible",
                "message": "Production anormalement basse au regard de l'ensoleillement.",
                "niveau": "warning",
            }
        )

    return alerts


def recent_alert_exists(conn, installation_id, alert_type, minutes=20):
    cur = conn.cursor(dictionary=True)
    cur.execute(
        """
        SELECT id
        FROM alertes
        WHERE installation_id = %s
          AND type = %s
          AND date_alerte >= NOW() - INTERVAL %s MINUTE
        LIMIT 1
        """,
        (installation_id, alert_type, minutes),
    )
    exists = cur.fetchone() is not None
    cur.close()
    return exists


def update_sensor_timestamps(conn, installation_id, date_mesure):
    cur = conn.cursor()
    cur.execute(
        """
        UPDATE capteurs
        SET derniere_lecture = %s,
            etat = CASE
                WHEN etat = 'defectueux' THEN 'defectueux'
                ELSE 'marche'
            END
        WHERE installation_id = %s
        """,
        (date_mesure, installation_id),
    )
    cur.close()


def insert_measure(conn, installation_id, payload, source="simulation", register_alerts=True):
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO mesures (
            installation_id,
            source,
            tension,
            courant,
            puissance,
            energie_wh,
            temperature_ambiante,
            temperature_panneau,
            humidite,
            ensoleillement,
            tension_batterie,
            charge_batterie_pct,
            consommation_estimee_w,
            rendement,
            meteo,
            statut_systeme,
            date_mesure
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            installation_id,
            source,
            payload["tension"],
            payload["courant"],
            payload["puissance"],
            payload["energie_wh"],
            payload["temperature_ambiante"],
            payload["temperature_panneau"],
            payload["humidite"],
            payload["ensoleillement"],
            payload["tension_batterie"],
            payload["charge_batterie_pct"],
            payload["consommation_estimee_w"],
            payload["rendement"],
            payload["meteo"],
            payload["statut_systeme"],
            payload["date_mesure"],
        ),
    )
    mesure_id = cur.lastrowid
    cur.close()

    update_sensor_timestamps(conn, installation_id, payload["date_mesure"])

    if register_alerts:
        for alert in create_alert_candidates(payload):
            if recent_alert_exists(conn, installation_id, alert["type"]):
                continue

            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO alertes (
                    installation_id,
                    mesure_id,
                    type,
                    message,
                    niveau
                )
                VALUES (%s, %s, %s, %s, %s)
                """,
                (installation_id, mesure_id, alert["type"], alert["message"], alert["niveau"]),
            )
            cur.close()
            journaliser(conn, "alerte", alert["niveau"], source, alert["message"])

    return mesure_id


def simulate_measurement(context, moment, previous_measure=None, weather_override=None):
    profile = weather_profile(weather_override or context["meteo"])
    daylight = daylight_factor(moment)
    peak_power = safe_float(context["puissance_nominale_wc"], 2400.0)
    interval_seconds = safe_int(context["intervalle_secondes"], 300)
    battery_capacity_wh = max(safe_float(context["capacite_batterie_wh"], 9600.0), 1.0)
    cloud_factor = clamp(safe_float(context.get("facteur_nuage"), 1.0), 0.2, 1.15)

    day_of_year = moment.timetuple().tm_yday
    seasonal_factor = 0.88 + 0.12 * math.sin((2 * math.pi / 365.0) * (day_of_year - 81))
    irradiance_noise = random.uniform(0.94, 1.06)
    irradiance = 1000.0 * daylight * seasonal_factor * profile["irradiance"] * cloud_factor * irradiance_noise
    irradiance = clamp(irradiance, 0.0, 1100.0)

    base_temp = 24.0 + 4.5 * math.sin((2 * math.pi / 24.0) * (moment.hour - 7))
    temperature_ambiante = base_temp * profile["temperature"] + random.uniform(-1.1, 1.1)
    temperature_ambiante = clamp(temperature_ambiante, 18.0, 39.0)
    temperature_panneau = temperature_ambiante + (irradiance * 0.028) + random.uniform(-1.8, 1.8)
    temperature_panneau = clamp(temperature_panneau, temperature_ambiante, 82.0)

    humidity_base = 68.0 - (daylight * 18.0)
    humidite = clamp(humidity_base * profile["humidity"] + random.uniform(-4.0, 4.0), 38.0, 98.0)

    temp_loss = max(0.72, 1.0 - max(temperature_panneau - 25.0, 0.0) * 0.0043)
    balance_of_system = 0.94
    power = peak_power * (irradiance / 1000.0) * temp_loss * balance_of_system
    power = clamp(power + random.uniform(-18.0, 18.0), 0.0, peak_power * 0.96)

    tension = 18.0 + daylight * 19.0 + random.uniform(-0.7, 0.7)
    tension = clamp(tension, 0.0, 42.0)
    courant = power / tension if tension > 0.5 and power > 1 else 0.0
    courant = clamp(courant, 0.0, 80.0)

    if daylight < 0.05:
        power = 0.0
        courant = 0.0
        tension = clamp(8.0 + random.uniform(-1.0, 1.0), 0.0, 14.0)

    consumption_base = 240.0 + 90.0 * daylight + 35.0 * math.sin((2 * math.pi / 24.0) * (moment.hour - 11))
    consommation_estimee = clamp(consumption_base + random.uniform(-20.0, 20.0), 120.0, 520.0)

    previous_charge = safe_float(
        previous_measure["charge_batterie_pct"] if previous_measure else context["charge_batterie_initiale_pct"],
        68.0,
    )
    battery_delta = ((power - consommation_estimee) * (interval_seconds / 3600.0) / battery_capacity_wh) * 100.0
    charge_batterie_pct = clamp(
        previous_charge + battery_delta,
        safe_float(context["charge_min_pct"], 20.0),
        safe_float(context["charge_max_pct"], 98.0),
    )
    tension_batterie = safe_float(context["tension_batterie_nominale"], 48.0) * (0.88 + 0.14 * (charge_batterie_pct / 100.0))
    tension_batterie = clamp(tension_batterie, 40.0, 57.6)

    performance_ratio = (0.80 + 0.16 * profile["irradiance"]) * temp_loss
    rendement = clamp(performance_ratio * 100.0, 72.0, 98.0)
    energie_wh = power * (interval_seconds / 3600.0)

    payload = {
        "tension": round(tension, 2),
        "courant": round(courant, 2),
        "puissance": round(power, 2),
        "energie_wh": round(energie_wh, 2),
        "temperature_ambiante": round(temperature_ambiante, 2),
        "temperature_panneau": round(temperature_panneau, 2),
        "humidite": round(humidite, 2),
        "ensoleillement": round(irradiance, 2),
        "tension_batterie": round(tension_batterie, 2),
        "charge_batterie_pct": round(charge_batterie_pct, 2),
        "consommation_estimee_w": round(consommation_estimee, 2),
        "rendement": round(rendement, 2),
        "meteo": weather_override or context["meteo"],
        "date_mesure": moment,
        "puissance_nominale_wc": peak_power,
    }
    payload["statut_systeme"] = derive_status(payload)
    return payload


def ensure_seed_data(conn, installation_id=DEFAULT_INSTALLATION_ID):
    cur = conn.cursor(dictionary=True)
    cur.execute(
        "SELECT COUNT(*) AS total FROM mesures WHERE installation_id = %s",
        (installation_id,),
    )
    total = cur.fetchone()["total"]
    cur.close()
    if total > 0:
        return

    context = get_installation_context(conn, installation_id)
    if not context or not context.get("auto_seed"):
        return

    generate_simulation_rows(
        conn=conn,
        installation_id=installation_id,
        count=96,
        interval_minutes=15,
        end_time=now_utc(),
        weather_override=context["meteo"],
        overwrite=False,
        register_log=False,
    )


def generate_simulation_rows(
    conn,
    installation_id=DEFAULT_INSTALLATION_ID,
    count=96,
    interval_minutes=15,
    end_time=None,
    weather_override=None,
    overwrite=False,
    register_log=True,
):
    context = get_installation_context(conn, installation_id)
    if not context:
        raise ValueError("Installation introuvable. Importez d'abord database.sql.")

    count = clamp(safe_int(count, 96), 1, 1440)
    interval_minutes = clamp(safe_int(interval_minutes, 15), 1, 180)
    end_time = end_time or now_utc()
    start_time = end_time - timedelta(minutes=(count - 1) * interval_minutes)

    if overwrite:
        cur = conn.cursor()
        cur.execute(
            """
            DELETE a
            FROM alertes a
            INNER JOIN mesures m ON m.id = a.mesure_id
            WHERE m.installation_id = %s AND m.source = 'simulation'
            """,
            (installation_id,),
        )
        cur.execute(
            "DELETE FROM mesures WHERE installation_id = %s AND source = 'simulation'",
            (installation_id,),
        )
        cur.close()

    previous_measure = None if overwrite else get_latest_measure(conn, installation_id)
    generated = []

    for index in range(count):
        moment = start_time + timedelta(minutes=index * interval_minutes)
        context["intervalle_secondes"] = interval_minutes * 60
        payload = simulate_measurement(
            context=context,
            moment=moment,
            previous_measure=previous_measure,
            weather_override=weather_override,
        )
        insert_measure(conn, installation_id, payload, source="simulation", register_alerts=True)
        previous_measure = payload
        generated.append(payload)

    cur = conn.cursor()
    cur.execute(
        """
        UPDATE configuration_simulation
        SET derniere_generation = %s
        WHERE installation_id = %s
        """,
        (end_time, installation_id),
    )
    cur.close()

    if register_log:
        journaliser(
            conn,
            "simulation",
            "info",
            "backend",
            f"{len(generated)} points simules generes ({interval_minutes} min).",
        )

    return generated


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"statut": "ok", "service": "monitoring-solaire-backend"})


@app.route("/api/inserer_mesure", methods=["POST"])
def inserer_mesure():
    data = get_payload()
    if not data:
        return json_error("JSON ou formulaire invalide.")
    if data.get("api_key") != API_KEY:
        return json_error("Cle API invalide.", 401)

    conn = None
    try:
        conn = get_db()
        context = get_installation_context(conn, DEFAULT_INSTALLATION_ID)
        if not context:
            return json_error("Installation introuvable. Importez database.sql.", 500)

        previous_measure = get_latest_measure(conn, DEFAULT_INSTALLATION_ID)
        date_mesure = parse_datetime(data.get("date_mesure")) or now_utc()
        temperature_ambiante = safe_float(data.get("temperature_ambiante", data.get("temperature", 0.0)))
        temperature_panneau = safe_float(data.get("temperature_panneau", temperature_ambiante + 5.0))
        charge_batterie_pct = safe_float(
            data.get(
                "charge_batterie_pct",
                previous_measure["charge_batterie_pct"] if previous_measure else context["charge_batterie_initiale_pct"],
            ),
            68.0,
        )
        tension_batterie = safe_float(
            data.get(
                "tension_batterie",
                data.get(
                    "tension_batt",
                    previous_measure["tension_batterie"] if previous_measure else context["tension_batterie_nominale"],
                ),
            ),
            safe_float(context["tension_batterie_nominale"], 48.0),
        )
        consommation_estimee_w = safe_float(
            data.get(
                "consommation_estimee_w",
                previous_measure["consommation_estimee_w"] if previous_measure else 250.0,
            ),
            250.0,
        )
        rendement = safe_float(data.get("rendement"), 0.0)
        if rendement <= 0:
            peak_power = max(safe_float(context["puissance_nominale_wc"], 2400.0), 1.0)
            rendement = clamp((safe_float(data.get("puissance"), 0.0) / peak_power) * 100.0 * 1.18, 0.0, 98.0)

        payload = {
            "tension": safe_float(data.get("tension"), 0.0),
            "courant": safe_float(data.get("courant"), 0.0),
            "puissance": safe_float(data.get("puissance"), 0.0),
            "energie_wh": safe_float(data.get("energie_wh"), 0.0),
            "temperature_ambiante": temperature_ambiante,
            "temperature_panneau": temperature_panneau,
            "humidite": safe_float(data.get("humidite"), 0.0),
            "ensoleillement": safe_float(data.get("ensoleillement"), 0.0),
            "tension_batterie": tension_batterie,
            "charge_batterie_pct": charge_batterie_pct,
            "consommation_estimee_w": consommation_estimee_w,
            "rendement": rendement,
            "meteo": str(data.get("meteo", "iot")).strip() or "iot",
            "date_mesure": date_mesure,
            "puissance_nominale_wc": safe_float(context["puissance_nominale_wc"], 2400.0),
        }
        payload["statut_systeme"] = derive_status(payload)

        insert_measure(conn, DEFAULT_INSTALLATION_ID, payload, source="iot", register_alerts=True)

        custom_alert = str(data.get("alerte", "")).strip()
        if custom_alert:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO alertes (installation_id, type, message, niveau)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    DEFAULT_INSTALLATION_ID,
                    "alerte_esp32",
                    custom_alert,
                    "error" if "surchauffe" in custom_alert.lower() else "warning",
                ),
            )
            cur.close()
            journaliser(conn, "alerte", "warning", "ESP32", custom_alert)

        conn.commit()
        return jsonify({"statut": "ok", "message": "Mesure IoT enregistree."})
    except Error as exc:
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        try:
            conn.close()
        except Exception:
            pass


@app.route("/api/simulation/apercu", methods=["GET"])
def simulation_apercu():
    auth_error = require_login()
    if auth_error:
        return auth_error

    conn = None
    try:
        conn = get_db()
        context = get_installation_context(conn, DEFAULT_INSTALLATION_ID)
        if not context:
            return json_error("Configuration de simulation introuvable.", 500)

        previous = get_latest_measure(conn, DEFAULT_INSTALLATION_ID)
        payload = simulate_measurement(
            context=context,
            moment=now_utc(),
            previous_measure=previous,
            weather_override=request.args.get("meteo"),
        )
        payload["date_mesure"] = payload["date_mesure"].isoformat()
        return jsonify(payload)
    except Error as exc:
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/simulation/generer", methods=["POST"])
def simulation_generer():
    auth_error = require_admin()
    if auth_error:
        return auth_error

    data = get_payload()
    conn = None
    try:
        conn = get_db()
        generated = generate_simulation_rows(
            conn=conn,
            installation_id=DEFAULT_INSTALLATION_ID,
            count=data.get("count", 96),
            interval_minutes=data.get("interval_minutes", 15),
            end_time=parse_datetime(data.get("end_time")) or now_utc(),
            weather_override=data.get("meteo"),
            overwrite=str(data.get("overwrite", "false")).lower() == "true",
            register_log=True,
        )
        conn.commit()
        return jsonify(
            {
                "statut": "ok",
                "points_generes": len(generated),
                "debut": generated[0]["date_mesure"].isoformat(),
                "fin": generated[-1]["date_mesure"].isoformat(),
                "meteo": generated[-1]["meteo"],
            }
        )
    except (Error, ValueError) as exc:
        if conn:
            conn.rollback()
        return json_error(f"Echec de la simulation: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/simulation/config", methods=["GET", "POST"])
def simulation_config():
    auth_error = require_admin() if request.method == "POST" else require_login()
    if auth_error:
        return auth_error

    conn = None
    try:
        conn = get_db()
        if request.method == "POST":
            data = get_payload()
            cur = conn.cursor()
            cur.execute(
                """
                UPDATE configuration_simulation
                SET mode_source = %s,
                    meteo = %s,
                    facteur_nuage = %s,
                    intervalle_secondes = %s,
                    charge_batterie_initiale_pct = %s,
                    auto_seed = %s
                WHERE installation_id = %s
                """,
                (
                    str(data.get("mode_source", "simulation")),
                    str(data.get("meteo", "partiellement_nuageux")),
                    safe_float(data.get("facteur_nuage"), 0.82),
                    clamp(safe_int(data.get("intervalle_secondes"), 300), 60, 3600),
                    clamp(safe_float(data.get("charge_batterie_initiale_pct"), 68.0), 10.0, 98.0),
                    1 if str(data.get("auto_seed", "true")).lower() == "true" else 0,
                    DEFAULT_INSTALLATION_ID,
                ),
            )
            cur.close()
            journaliser(conn, "simulation", "info", "backend", "Configuration de simulation mise a jour.")
            conn.commit()

        context = get_installation_context(conn, DEFAULT_INSTALLATION_ID)
        return jsonify(context or {})
    except Error as exc:
        if conn:
            conn.rollback()
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/get_latest", methods=["GET"])
def get_latest():
    auth_error = require_login()
    if auth_error:
        return auth_error

    conn = None
    try:
        conn = get_db()
        ensure_seed_data(conn)

        cur = conn.cursor(dictionary=True)
        cur.execute(
            "SELECT * FROM mesures WHERE installation_id = %s ORDER BY date_mesure DESC LIMIT 1",
            (DEFAULT_INSTALLATION_ID,),
        )
        mesure = cur.fetchone()

        cur.execute(
            """
            SELECT type, message, niveau, date_alerte
            FROM alertes
            WHERE installation_id = %s
              AND date_alerte >= NOW() - INTERVAL 24 HOUR
            ORDER BY date_alerte DESC
            LIMIT 10
            """,
            (DEFAULT_INSTALLATION_ID,),
        )
        alertes = [format_alert_row(row) for row in cur.fetchall()]

        cur.execute(
            "SELECT COUNT(*) AS n FROM capteurs WHERE installation_id = %s AND etat = 'marche'",
            (DEFAULT_INSTALLATION_ID,),
        )
        ok = cur.fetchone()["n"]
        cur.execute(
            "SELECT COUNT(*) AS n FROM capteurs WHERE installation_id = %s AND etat != 'marche'",
            (DEFAULT_INSTALLATION_ID,),
        )
        ko = cur.fetchone()["n"]
        cur.close()

        if not mesure:
            return jsonify(
                {
                    "tension": 0,
                    "courant": 0,
                    "puissance": 0,
                    "temperature": 0,
                    "humidite": 0,
                    "ensoleillement": 0,
                    "tension_batt": 0,
                    "rendement": 0,
                    "charge_batterie_pct": 0,
                    "consommation_estimee_w": 0,
                    "alertes": [],
                    "capteurs_ok": ok,
                    "capteurs_ko": ko,
                    "date_mesure": now_utc().isoformat(),
                }
            )

        return jsonify(
            {
                "tension": mesure["tension"],
                "courant": mesure["courant"],
                "puissance": mesure["puissance"],
                "temperature": mesure["temperature_panneau"],
                "temperature_ambiante": mesure["temperature_ambiante"],
                "humidite": mesure["humidite"],
                "ensoleillement": mesure["ensoleillement"],
                "tension_batt": mesure["tension_batterie"],
                "charge_batterie_pct": mesure["charge_batterie_pct"],
                "consommation_estimee_w": mesure["consommation_estimee_w"],
                "rendement": mesure["rendement"],
                "meteo": mesure["meteo"],
                "source": mesure["source"],
                "statut_systeme": mesure["statut_systeme"],
                "alertes": alertes,
                "capteurs_ok": ok,
                "capteurs_ko": ko,
                "date_mesure": str(mesure["date_mesure"]),
            }
        )
    except Error as exc:
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/get_historique", methods=["GET"])
def get_historique():
    auth_error = require_login()
    if auth_error:
        return auth_error

    jours = clamp(safe_int(request.args.get("jours"), 7), 1, 365)
    output_format = request.args.get("format", "json")
    conn = None

    try:
        conn = get_db()
        ensure_seed_data(conn)
        context = get_installation_context(conn, DEFAULT_INSTALLATION_ID) or {}
        interval_hours = safe_float(context.get("intervalle_secondes"), 300) / 3600.0

        cur = conn.cursor(dictionary=True)
        cur.execute(
            """
            SELECT *
            FROM mesures
            WHERE installation_id = %s
              AND date_mesure >= NOW() - INTERVAL %s DAY
            ORDER BY date_mesure ASC
            """,
            (DEFAULT_INSTALLATION_ID, jours),
        )
        mesures = cur.fetchall()
        cur.close()

        if output_format == "csv":
            output = io.StringIO()
            writer = csv.writer(output)
            writer.writerow(
                [
                    "Date",
                    "Source",
                    "Tension (V)",
                    "Courant (A)",
                    "Puissance (W)",
                    "Energie (Wh)",
                    "Temperature panneau (C)",
                    "Temperature ambiante (C)",
                    "Humidite (%)",
                    "Ensoleillement (W/m2)",
                    "Tension batterie (V)",
                    "Charge batterie (%)",
                    "Consommation estimee (W)",
                    "Rendement (%)",
                    "Meteo",
                    "Statut",
                ]
            )
            for row in mesures:
                writer.writerow(
                    [
                        row["date_mesure"],
                        row["source"],
                        row["tension"],
                        row["courant"],
                        row["puissance"],
                        row["energie_wh"],
                        row["temperature_panneau"],
                        row["temperature_ambiante"],
                        row["humidite"],
                        row["ensoleillement"],
                        row["tension_batterie"],
                        row["charge_batterie_pct"],
                        row["consommation_estimee_w"],
                        row["rendement"],
                        row["meteo"],
                        row["statut_systeme"],
                    ]
                )
            return Response(
                output.getvalue(),
                mimetype="text/csv",
                headers={"Content-Disposition": f"attachment; filename=historique_{jours}j.csv"},
            )

        labels = []
        puissance = []
        tension = []
        consommation = []
        rows = []
        energie_produite = 0.0
        energie_consommee = 0.0
        rendements = []

        for row in mesures:
            labels.append(row["date_mesure"].strftime("%d/%m %H:%M"))
            puissance.append(round(row["puissance"], 1))
            tension.append(round(row["tension"], 1))
            consommation.append(round(row["consommation_estimee_w"], 1))
            energie_produite += row["energie_wh"]
            energie_consommee += row["consommation_estimee_w"] * interval_hours
            rendements.append(row["rendement"])
            rows.append(
                {
                    "date_mesure": str(row["date_mesure"]),
                    "tension": row["tension"],
                    "courant": row["courant"],
                    "puissance": row["puissance"],
                    "energie_wh": row["energie_wh"],
                    "temperature_panneau": row["temperature_panneau"],
                    "humidite": row["humidite"],
                    "ensoleillement": row["ensoleillement"],
                    "tension_batterie": row["tension_batterie"],
                    "charge_batterie_pct": row["charge_batterie_pct"],
                    "consommation_estimee_w": row["consommation_estimee_w"],
                    "rendement": row["rendement"],
                    "meteo": row["meteo"],
                    "statut_systeme": row["statut_systeme"],
                    "source": row["source"],
                }
            )

        rendement_moyen = sum(rendements) / len(rendements) if rendements else 0.0

        return jsonify(
            {
                "labels": labels,
                "puissance": puissance,
                "tension": tension,
                "consommation": consommation,
                "energie_produite": round(energie_produite / 1000.0, 2),
                "energie_consommee": round(energie_consommee / 1000.0, 2),
                "rendement_moyen": round(rendement_moyen, 1),
                "date_debut": (now_utc() - timedelta(days=jours)).strftime("%d/%m/%y"),
                "date_fin": now_utc().strftime("%d/%m/%y"),
                "rows": rows,
            }
        )
    except Error as exc:
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/get_capteurs", methods=["GET"])
def get_capteurs():
    auth_error = require_login()
    if auth_error:
        return auth_error

    conn = None
    try:
        conn = get_db()
        cur = conn.cursor(dictionary=True)
        cur.execute(
            """
            SELECT id, nom, type, unite, etat, derniere_lecture
            FROM capteurs
            WHERE installation_id = %s
            ORDER BY id
            """,
            (DEFAULT_INSTALLATION_ID,),
        )
        capteurs = cur.fetchall()
        cur.close()

        total = len(capteurs)
        en_marche = sum(1 for row in capteurs if row["etat"] == "marche")
        defectueux = total - en_marche

        return jsonify(
            {
                "total": total,
                "en_marche": en_marche,
                "defectueux": defectueux,
                "capteurs": [
                    {
                        "id": row["id"],
                        "nom": row["nom"],
                        "type": row["type"],
                        "unite": row["unite"],
                        "etat": row["etat"],
                        "derniere_lecture": str(row["derniere_lecture"]) if row["derniere_lecture"] else None,
                    }
                    for row in capteurs
                ],
                "a_controler": [
                    {"nom": row["nom"], "etat": row["etat"]}
                    for row in capteurs
                    if row["etat"] != "marche"
                ],
            }
        )
    except Error as exc:
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/signup", methods=["POST"])
def signup():
    data = get_payload()
    nom = str(data.get("nom_utilisateur", "")).strip()
    email = str(data.get("email_ou_numero", data.get("email", ""))).strip()
    mot_de_passe = str(data.get("mot_de_passe", ""))
    confirmation = str(data.get("confirmation", ""))

    if not nom or not email or not mot_de_passe:
        return json_error("Tous les champs sont obligatoires.")
    if mot_de_passe != confirmation:
        return json_error("Les mots de passe ne correspondent pas.")
    if len(mot_de_passe) < 6:
        return json_error("Mot de passe trop court (6 caracteres minimum).")

    conn = None
    try:
        conn = get_db()
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT id FROM utilisateurs WHERE email = %s", (email,))
        if cur.fetchone():
            cur.close()
            return json_error("Cet email est deja utilise.", 409)

        hash_mdp = generate_password_hash(mot_de_passe)
        cur.execute(
            """
            INSERT INTO utilisateurs (nom_utilisateur, email, mot_de_passe, role)
            VALUES (%s, %s, %s, 'user')
            """,
            (nom, email, hash_mdp),
        )
        cur.close()
        journaliser(conn, "utilisateur", "info", "signup", f"Nouvel utilisateur: {nom}")
        conn.commit()
        return jsonify({"statut": "ok", "message": "Inscription reussie."})
    except Error as exc:
        if conn:
            conn.rollback()
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/login", methods=["POST"])
def login():
    data = get_payload()
    email = str(data.get("email_ou_numero", data.get("email", ""))).strip()
    mot_de_passe = str(data.get("mot_de_passe", ""))

    if not email or not mot_de_passe:
        return json_error("Identifiants manquants.")

    conn = None
    try:
        conn = get_db()
        cur = conn.cursor(dictionary=True)
        cur.execute("SELECT * FROM utilisateurs WHERE email = %s AND actif = 1", (email,))
        user = cur.fetchone()

        if not user or not check_password_hash(user["mot_de_passe"], mot_de_passe):
            journaliser(conn, "securite", "warning", "login", f"Echec connexion: {email}")
            conn.commit()
            cur.close()
            return json_error("Email ou mot de passe incorrect.", 401)

        session["user_id"] = user["id"]
        session["user_nom"] = user["nom_utilisateur"]
        session["user_email"] = user["email"]
        session["user_role"] = user["role"]
        journaliser(conn, "utilisateur", "info", "login", f"Connexion: {user['nom_utilisateur']}")
        conn.commit()
        cur.close()
        return jsonify(
            {
                "statut": "ok",
                "nom": user["nom_utilisateur"],
                "email": user["email"],
                "role": user["role"],
            }
        )
    except Error as exc:
        if conn:
            conn.rollback()
        return json_error(f"Erreur base de donnees: {exc}", 500)
    finally:
        if conn:
            conn.close()


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"statut": "ok", "message": "Deconnexion reussie."})


@app.route("/api/me", methods=["GET"])
def me():
    auth_error = require_login()
    if auth_error:
        return auth_error

    return jsonify(
        {
            "statut": "ok",
            "id": session["user_id"],
            "nom": session["user_nom"],
            "email": session["user_email"],
            "role": session["user_role"],
        }
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
