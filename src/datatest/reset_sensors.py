import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("monitoring_solaire.sqlite3")
conn = sqlite3.connect(DB_PATH)
conn.execute("DELETE FROM capteurs")
conn.commit()
conn.close()

import importlib.util
spec = importlib.util.spec_from_file_location("backend", "Back end web.py")
backend = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backend)

backend.init_db()
print("Sensors reset successfully")
