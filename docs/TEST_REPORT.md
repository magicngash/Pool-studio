# Test Report — CueMaster Lite

## 1. Execution Summary
- **Automated Test Command**: `npm test` (`tsx --test tests/*.test.ts`)
- **Result**: **6 passed, 0 failed** (covering Tests 1–7 from Section 8)
- **Browser Automation Environment**: Headless Chromium/Playwright is not installed in the build container; Test 8 (1920 × 1080 HDMI full-screen & physical Smart TV Wi-Fi rendering) is documented below with reproducible manual verification steps.

## 2. Automated Test Results (Executed)

| Test ID | Scope | Method | Status | Verified Details |
| :--- | :--- | :--- | :--- | :--- |
| Test 1 | Tournament creation | `tests/cuemaster.test.ts` | **PASS** | Verified 32 players generate exactly 31 matches (16 Opening, 8 R16, 4 QF, 2 SF, 1 Final), Opening M1–M8 on Table 1, M9–M16 on Table 2, R16 4+4, QF 2+2, SF 1+1, Final on Table 1. |
| Test 2 | Cross-table progression | `tests/cuemaster.test.ts` | **PASS** | Completed all 16 opening matches and verified Round of 16 pairings strictly match M1 vs M9, M2 vs M10, M3 vs M11, M4 vs M12, M5 vs M13, M6 vs M14, M7 vs M15, M8 vs M16. |
| Test 3 | Full 31-match bracket | `tests/cuemaster.test.ts` | **PASS** | Played all 31 matches through to the Final and verified exactly one tournament champion is crowned. |
| Test 4 | Scoring rules & tie guard | `tests/cuemaster.test.ts` | **PASS** | Verified `race_to`, `single_game`, and `best_of` (3, 5, 7, 9) winning frame targets; confirmed tied scores, incomplete scores, and over-limit scores are rejected and cannot advance players. |
| Test 5 | Score correction & downstream reset | `tests/cuemaster.test.ts` | **PASS** | Verified same-winner score edits preserve downstream rounds, while winner-changing edits on `R1-M1` remove the old winner, reset dependent downstream matches (`R2-M1`, `R3-M1`, `R4-M1`, `R5-M1`) and clear `champion`, preserve unaffected matches (`R1-M9` winner, `R2-M5`, `R3-M3`, `R4-M2`), and allow clean re-completion. |
| Test 6 | Live display (HTTP + SSE) | `tests/cuemaster.test.ts` | **PASS** | Connected a live SSE client to `/api/events`, sent `POST /api/tournament` and `PATCH /api/tournament/matches/R1-M1`, and confirmed live state pushed to the stream immediately. |
| Test 7 | Persistence across restart & backup/reset guards | `tests/cuemaster.test.ts` | **PASS** | Shut down Server 1, started Server 2 against the same JSON data file, and confirmed tournament, players, scores, and statuses restored intact; confirmed unconfirmed reset is rejected (`400`) and `/api/tournament/backup` exports all 31 matches. |

## 3. Manual Verification Procedure (Test 8: HDMI & 60-Inch Smart TV)
1. Launch `START-CUEMASTER.bat` on the Windows laptop.
2. Open `http://localhost:3000` in the laptop browser, fill 32 players (or click **Fill Test Players (01–32)**), and generate the tournament.
3. **Smart TV Wi-Fi Test**: On a Smart TV (or phone/tablet on the same Wi-Fi), open the LAN `/tv` URL shown in the dashboard header (e.g., `http://192.168.1.45:3000/tv`). Confirm the `LIVE` indicator is green and no score-entry buttons exist.
4. **Live Update Test**: On the laptop, update a score on Table 1 (`+1`) and click **Update Live Score**. Confirm the TV screen updates automatically without refreshing.
5. **HDMI 1920 × 1080 Test**: Connect the laptop via HDMI in Extended mode, move a browser window displaying `http://localhost:3000/tv` to the TV, press `F11` (or click **Fullscreen**), and verify Table 1, Table 2, Upcoming Matches, Recent Results, and Knockout Progress fit within 1920 × 1080 with clear, high-contrast legibility and no overlapping text.
