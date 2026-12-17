# Smart Water Monitoring System

Smart water leakage detection and water distribution monitoring for tanks and pipelines.

The system monitors 4 water tanks and 5 pipelines, detects and simulates leaks in both, calculates water loss, raises alerts, and keeps daily and weekly water usage reports.

> **Status:** working prototype. All readings are simulated dummy data (no physical sensors connected). The Android app is not built, and the C++ backend has not been compiled or tested.

## Live demo
Hosted with GitHub Pages from the `docs/` folder (offline demo mode, simulated data): https://rickyphyllei-pixel.github.io/Smart-Water-Monitoring-System/

## Features
- Accounts: register and log in with your own email and password. Passwords are stored only as salted PBKDF2 hashes, and emails only as keyed hashes (the key is in `secret.key`), in the private SQLite database, sessions use an HttpOnly cookie, and repeated wrong logins are rate-limited. Demo account: `demo@smartwater.com` / `demo123`
- Dashboard: assets, active leaks, alerts, water loss (L/min), tank levels, pipeline pressure and flow, daily and weekly loss charts
- Tank monitoring: Main, North, South and Surge tanks with level, volume, pressure and leak status
- Pipeline monitoring: North Supply, South Supply, Crossover, Main Outlet and Surge Outlet pipes with pressure (PSI), flow and loss rate
- Network diagram: animated water flow, green / amber / red pipe status, leak markers, Consumers node showing % of demand met
- Leak simulator: tank or pipeline leaks, Minor (3.5), Moderate (9.5) and Major (20) L/min presets, slider, Start / Stop / Reset, Demo Mode
- Alerts: filters, acknowledge, auto-resolve with times
- Reports: water in vs water used for Monday to Sunday and by hour, with CSV download

## Tech stack
HTML, CSS, JavaScript (frontend) · Python (localhost server) · C++17 (alternative backend) · SQLite (database)

## Run it
Needs Python 3. In a terminal opened in this folder, run one of:

```
python .
python serve.py
.\run.bat        (Windows PowerShell)
./run.sh         (Mac / Linux)
```

Then open http://localhost:8080 and log in with `demo@smartwater.com` / `demo123`, or click Register to create your own account.

User accounts live in `smart_water_monitoring.db` on the machine running the server. That file is in `.gitignore`: never upload it to GitHub.

No Python? Open `frontend/index.html` in a browser (offline demo mode, nothing is saved to the database).

## C++ backend (optional)
`backend/server.cpp` implements the same API in C++17 with SQLite. Needs CMake and a C++17 compiler:

```
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
./bin/smart_water_server
```

## Folder structure
```
docs/        copy of frontend/ used by GitHub Pages
frontend/    index.html, css/style.css, js/app.js, js/api.js
backend/     server.cpp (C++17 server)
database/    schema.sql (users, assets, alerts)
serve.py     Python localhost server (API + SQLite)
CMakeLists.txt, run.bat, run.sh, __main__.py
```

## Email verification codes and login messages (Gmail)
Registering needs a 6-digit code that the server emails to the address being registered, and every login sends a short "new login" message to that address.
1. In your Google account turn on **2-Step Verification**, then create an **App password** (Google Account > Security > App passwords).
2. Copy `mail.example.json` to `mail.json` and fill in your Gmail address and the app password. `mail.json` is in `.gitignore`: never upload it.
3. Start the server (`python .`). The window says whether email sending is on.

Without `mail.json` the server still works in test mode: the code and the messages are printed in the server window instead of being emailed.

Privacy: passwords are stored only as salted PBKDF2 hashes, emails only as keyed hashes (key in `secret.key`), in the local `smart_water_monitoring.db`. Neither file is ever sent to the browser or uploaded (both are in `.gitignore`).
