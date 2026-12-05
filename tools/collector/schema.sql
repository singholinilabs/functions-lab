CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, t TEXT, received TEXT, device TEXT, session TEXT, v TEXT, host TEXT, type TEXT, data TEXT);
CREATE INDEX IF NOT EXISTS events_received ON events (received);
CREATE INDEX IF NOT EXISTS events_type ON events (type, received);
CREATE TABLE IF NOT EXISTS bugs (fp TEXT PRIMARY KEY, what TEXT, place TEXT, detail TEXT, v TEXT, count INTEGER, devices TEXT, first TEXT, last TEXT, issue INTEGER);
CREATE TABLE IF NOT EXISTS asks (device TEXT, day TEXT, n INTEGER, PRIMARY KEY (device, day));
CREATE TABLE IF NOT EXISTS limits (k TEXT, w TEXT, n INTEGER, PRIMARY KEY (k, w));
