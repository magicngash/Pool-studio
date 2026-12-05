# CueMaster Lite — Installation & Operating Guide

## 1. Prerequisites (One-Time Setup)
1. Install **Node.js 20 LTS or newer** on the Windows laptop from [https://nodejs.org/](https://nodejs.org/).
2. Connect the Windows laptop to the venue Wi-Fi network (set the Wi-Fi profile in Windows to **Private**).

## 2. Launching CueMaster Lite
1. Open the CueMaster Lite folder.
2. Double-click **`START-CUEMASTER.bat`**.
3. On the first launch, the script automatically installs dependencies (`npm install`) and builds the app (`npm run build`).
4. Keep the black command window open for the entire tournament. Closing it stops the server.
5. Your default browser opens automatically to **`http://localhost:3000`** (Operator Dashboard).

## 3. Connecting the 60-Inch Smart TV

### Option A: Smart TV Browser (Wi-Fi)
1. Ensure the Smart TV is connected to the **exact same Wi-Fi network** as the laptop.
2. Check the **Smart TV URL** displayed in the top summary bar of the Operator Dashboard (or in the `START-CUEMASTER.bat` window), for example:
   `http://192.168.1.45:3000/tv`
3. Open the Smart TV's built-in web browser and enter that exact address.
4. Put the TV browser into full-screen mode if available. Scores will update automatically in real time with no manual refresh needed.

### Option B: HDMI Cable (Laptop to TV)
1. Connect the laptop to the Smart TV using an HDMI cable and set Windows Display Settings (`Win + P`) to **Extend**.
2. Open a new browser window, drag it onto the TV screen, and open:
   `http://localhost:3000/tv`
3. Press **`F11`** (or click the **Fullscreen** button in the top-right corner of the TV page) to fill the 1920 × 1080 screen.

## 4. Windows Firewall Guidance
If the Smart TV browser cannot connect to `http://<LAN-IP>:3000/tv`:
1. On the first run, Windows Defender Firewall usually asks whether to allow `Node.js JavaScript Runtime`. Check **Private networks** and click **Allow access**.
2. If you dismissed the prompt earlier:
   - Open **Windows Security → Firewall & network protection → Allow an app through firewall**.
   - Click **Change settings**, locate **Node.js JavaScript Runtime**, and enable **Private**.
   - Alternatively, open PowerShell as Administrator and run:
     `New-NetFirewallRule -DisplayName "CueMaster Lite Port 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private`

## 5. Operating the Tournament
1. **Setup**: Enter the Tournament Name, select Scoring Mode (`Race to`, `Single Game`, or `Best of 3/5/7/9`), enter all 32 unique player names (or use **Paste 32 Names**), and click **Generate 32-Player Tournament**.
2. **Scoring Matches**:
   - Use **Table 1 Control** and **Table 2 Control** on the **Tables** tab.
   - Click **Put Live on TV** to spotlight a match on the TV scoreboard.
   - Adjust frame scores with `+` / `−` and click **Update Live Score** to push live frame changes to the TV, or click **Complete & Advance Winner** when a player reaches the winning frame count.
3. **Score Correction**:
   - Open the **Bracket** or **Matches** tab, click any completed match, adjust the score, and click **Save Corrected Result** (or **Reopen Match**).
   - If the winner changes, CueMaster Lite automatically clears the old winner from later rounds and resets dependent downstream matches while keeping unaffected matches intact.
4. **Resetting**: Click **Reset** and confirm in the dialog to start a brand-new tournament.

## 6. Troubleshooting
- **TV says "Reconnecting" or doesn't update**: Verify the laptop has not gone to sleep (set Windows power settings to Never Sleep while plugged in) and that the `START-CUEMASTER.bat` window is still open.
- **TV cannot open LAN URL**: Confirm both laptop and TV are on the same Wi-Fi (not a guest network with client isolation enabled), and check Windows Firewall Private network access for port 3000.
- **Port 3000 already in use**: Close any previous CueMaster window before launching `START-CUEMASTER.bat`.
