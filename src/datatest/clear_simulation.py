import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("monitoring_solaire.sqlite3")
conn = sqlite3.connect(DB_PATH)

# Clear fake measurements and alerts
conn.execute("DELETE FROM alertes")
conn.execute("DELETE FROM mesures")

# Update simulation config to disable simulation completely and use iot mode
conn.execute("UPDATE configuration_simulation SET mode_source='iot', auto_seed=0")

conn.commit()
conn.close()

print("Fake simulation data cleared, switched to IoT mode.")
