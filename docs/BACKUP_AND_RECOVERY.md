# Backup & Recovery Instructions — CueMaster Lite

## 1. Automatic Persistence
Every tournament creation, live score update, match completion, and score correction is automatically saved to:

`data/tournament.json`

inside your CueMaster Lite installation folder. If the laptop restarts or `START-CUEMASTER.bat` is reopened, CueMaster Lite automatically restores the exact tournament state, bracket, and scores from this file.

## 2. Creating a Manual Backup
You can back up the tournament at any time using either method:

1. **From the Operator Dashboard**:
   - Open the **TV & Backup** tab.
   - Click **Download Backup JSON** to save a dated copy (for example, `cuemaster-club-open-2026-12-04.json`) to your Downloads folder or USB drive.
2. **Direct File Copy**:
   - Open the CueMaster Lite folder, navigate into `data/`, and copy `tournament.json` to a safe location (Desktop, USB stick, etc.).

## 3. Restoring from a Backup
1. **From the Setup Screen or TV & Backup Tab**:
   - Click **Restore Backup JSON** (on Setup) or **Restore Backup File** (on **TV & Backup**).
   - Select your `.json` backup file. CueMaster Lite validates all 32 players, 31 matches, and bracket integrity before applying the restore and updating all connected TV displays.
2. **Direct File Restore (while server is stopped)**:
   - Close the `START-CUEMASTER.bat` server window.
   - Copy your saved backup file to `data/tournament.json` (overwriting the file).
   - Double-click `START-CUEMASTER.bat` to start the server with the restored tournament.
