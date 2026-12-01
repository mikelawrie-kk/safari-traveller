import sqlite3, sys
db = sqlite3.connect('file:M:/WildlifeLibrary/index/library.sqlite?mode=ro', uri=True)
cur = db.cursor()
for (name, sql) in cur.execute("select name, sql from sqlite_master where type='table' and name not like 'sqlite_%'").fetchall():
    try:
        n = cur.execute(f'select count(*) from "{name}"').fetchone()[0]
    except Exception as e:
        n = str(e)
    cols = [r[1] for r in cur.execute(f'pragma table_info("{name}")').fetchall()]
    print(f"{name} [{n}]: {', '.join(cols)[:700]}")
