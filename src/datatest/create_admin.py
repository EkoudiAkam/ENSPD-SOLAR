import sqlite3
from werkzeug.security import generate_password_hash
from datetime import datetime
from pathlib import Path

DB_PATH = Path(__file__).with_name("monitoring_solaire.sqlite3")
conn = sqlite3.connect(DB_PATH)

email = "simentifelkeiron@gmail.com"
password_hash = generate_password_hash("simen123")
now = datetime.utcnow().isoformat() + "Z"

try:
    conn.execute(
        """
        INSERT INTO utilisateurs (nom_utilisateur, email, mot_de_passe, role, actif, date_creation)
        VALUES (?, ?, ?, 'admin', 1, ?)
        """,
        ("Simen Tifel", email, password_hash, now)
    )
    conn.commit()
    print("Compte administrateur cree avec succes.")
except sqlite3.IntegrityError:
    print("L'utilisateur existe deja.")
finally:
    conn.close()
