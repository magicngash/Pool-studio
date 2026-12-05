# Product Requirements Document — CueMaster Lite

## 1. Overview
CueMaster Lite is a personal, local-network pool tournament management application designed to run on a Windows laptop while displaying a live, spectator-only scoreboard on a 60-inch Smart TV via either Wi-Fi browser or HDMI cable.

## 2. Target Users & Roles
- **Tournament Operator (Laptop)**: Sets up the 32-player draw, configures scoring format, allocates and tracks matches across Table 1 and Table 2, enters live scores, completes matches, performs score corrections, and manages backups.
- **Spectators & Players (60-inch Smart TV)**: View live match scores on Table 1 and Table 2, current tournament stage, upcoming matches, completed results, and champion banner on a read-only `/tv` display.

## 3. Tournament Structure
- **Format**: 32-player single-elimination knockout across 2 tables (31 total matches).
- **Round Breakdown**:
  - Opening Round: 16 matches (Matches 1–8 on Table 1; Matches 9–16 on Table 2)
  - Round of 16: 8 matches (4 on Table 1, 4 on Table 2)
  - Quarter-finals: 4 matches (2 on Table 1, 2 on Table 2)
  - Semi-finals: 2 matches (1 on Table 1, 1 on Table 2)
  - Final: 1 match (Table 1)
- **Cross-Table Round of 16 Pairing**:
  - R16 Match 1: Winner M1 vs Winner M9
  - R16 Match 2: Winner M2 vs Winner M10
  - R16 Match 3: Winner M3 vs Winner M11
  - R16 Match 4: Winner M4 vs Winner M12
  - R16 Match 5: Winner M5 vs Winner M13
  - R16 Match 6: Winner M6 vs Winner M14
  - R16 Match 7: Winner M7 vs Winner M15
  - R16 Match 8: Winner M8 vs Winner M16

## 4. Scoring Rules
1. **Race to N frames**: Configurable integer target (`1–25`). First player to reach `N` wins.
2. **Single game**: One frame per match (`1–0` or `0–1`).
3. **Best of 3, 5, 7, or 9**: Required winning frames = `ceil(bestOf / 2)` (`2`, `3`, `4`, or `5`).
- Tied scores are rejected on match completion.
- Players cannot advance until both players are known and a valid winner is determined.

## 5. Score Correction & Integrity
- Updating a completed match's winner automatically clears the previous winner from downstream rounds, resets dependent downstream match scores/statuses to `pending`, preserves unaffected matches, and recalculates the bracket safely.

## 6. Operational & Offline Constraints
- Runs locally on Node.js (`0.0.0.0:3000`) with zero cloud dependencies, zero authentication barriers, and zero internet dependency during the tournament after installation.
- Automatically persists state to `data/tournament.json` and streams live updates to `/tv` via Server-Sent Events (`/api/events`).
