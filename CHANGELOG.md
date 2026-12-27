# Changelog

All notable changes to PachinkoParlor are documented here.

## [Unreleased]

### Added

- **Playing for money.** You sit down with ¥10,000 and choose what to leave with: ¥10,500, ¥11,000, ¥12,000, or just practice. Beside each goal are the chance of making it and the chance of going broke, for three dial settings.
- **A money bar over the board**: everything you have, how far you are from the goal with a mark at what you brought, whether you're up or down, and **Go home**. At the goal it offers going home first.
- **Going home** shows what you brought and left with, then divides the difference into the exchange's cut, the machine's cut and your luck.
- Practice sessions can add another ¥10,000.
- **A new look, in the manner of nineteenth-century Japanese woodblock prints.** Mount Fuji, a red sun and a curling wave stand behind the machine; the board is an indigo dusk over a patterned sea; the start gate is a red torii; the panels are paper and ink. Fever turns the mountain red. The board, odds and payouts are unchanged.
- **A bottom bar in every view**, as in the slots simulator: Game, History, Stats, Story and Lab (the Analysis page). It replaces the tabs at the top.
- **Stats** puts the session in plain words: spent, worth now, overall. **Story** tells how pachinko got here. Both open over the view you are in, and the game keys wait until you close them.
- **← Start** in the top bar goes back to the start screen. Your session is kept.
- A new og:image in the same style.

### Changed

- The tray hint no longer urges you to buy more or keep firing.
- The long-run return in the README is measured again with more balls: about 0.40 to 0.97 balls back for each one fired, not 0.45 to 0.85.
- Game sounds are a little louder than the casino crowd, as they are when you stand at the table. The quieter ones (chips, clicks, buttons) no longer get lost in it.


## [0.6.0] - 2026-12-23

#### Added
- **Sound, with two switches in the top bar.** *Game sound* is the machine: the launcher, balls ringing off the pins and dropping into pockets, balls paid into the tray, the digits turning and stopping, a reach and a jackpot. *Casino crowd* is a recorded casino floor around you on the setup screen and at the machine. Both start on, work separately and are remembered. Nothing plays before your first click or key press.
- Leaving the Game tab silences the machine and the crowd; the balls in play carry on as before.

#### Fixed
- **The Analysis tab was cut off on narrow phones.** The tabs now get a row of their own under 500px.

## [0.5.0] - 2026-12-17

### The House Wins Again

#### Changed
- **The board no longer pays the player to play.** With jackpots switched off, every ball fired used to return 2 to 3 balls. Pockets, gates and tulips now swallow the ball, so each ball pays at most once; the chakker is 26px wide (was 80), tulips pay 1 ball (was 5), minor pockets sit inside the pin field, and the gutters lead only to dead pockets. Long-run return, jackpots and fever included, is now about 44% to 86% depending on the dial. `tests/board/houseEdge.test.ts` measures this on the real board and fails if the player gets the edge.
- **Queued spins are judged at the odds in force when they start**, as on real machines. The random number is still drawn when the ball enters the chakker.
- **Open tulips catch more balls than closed ones.** The wings used to be decoration.
- Closed, the payout gate lets balls fall past it instead of acting as a shelf.
- Node 24 (Node 20 is end of life), and dev dependencies updated to clear security advisories.

#### Fixed
- **Cash Out credits your balance.** The yen used to disappear, taking net P&L down with it.
- **The launcher stops when the mouse is released outside the canvas.** It used to fire until the tray was empty.
- **Balls drain.** The floor sat above the exit line, so about half of them lay there until a 12-second timeout. Balls also no longer escape through the side walls.
- **Phones and tablets get the stats panel**, below the board. It was hidden under 1000px, leaving no way to buy balls.
- **Space and the arrow keys work on focused controls.** Phaser was blocking them across the whole page.
- The dial no longer jumps to 100% when nudged below 0%.
- Holding fire with an empty tray no longer starts a new flashing timer every frame.
- Jackpot rate is compared with the odds actually played, fever included, instead of a flat 1/319.
- Fever chains end when the fever does; separate runs were merged into one.
- Longest drought counts the drought in progress.
- Payout rounds count 1 to 10 (were 1, 1, 2 … 9), and both koatari rounds open the gate equally briefly.
- The mode panel and border stay on FEVER or TIME during those modes' spins, and the mode chart counts that time.
- History lists real mode changes, not two rows for every spin.
- All physics tuning controls take effect immediately; only Launch Interval did before.
- Damaged saved stats no longer stop the game from starting.
- Red figures and chart captions meet WCAG AA contrast.
- The jackpot flash keeps its speed on high refresh-rate screens, where it went over 3 flashes a second.
- Switching RNG transparency off hides its last message.

#### Added
- Launcher panel with a power slider and a hold-to-fire button, for touch and keyboard.
- `robots.txt` and a favicon.
- Panel animations respect the reduced-motion setting.

#### Hosting
- Hashed files moved to `/static/` with permanent caching. The social card keeps its URL and can now be updated.
- Missing files return 404. They used to return the home page, cached for a year.
- The content security policy no longer allows `unsafe-eval`.

### The Hub Exit

#### Added

- **The hub exit — a way back to the floor.** A gold **METAINCOGNITA** wordmark now sits at the far left of the top status bar on every route, linking to [metaincognita.com](https://metaincognita.com) — the floor where all nine Metaincognita games live. Until now the hub linked out to every game and not one of them linked home; a player deep in a session had no way back but the browser's back button. It is a real `<a href>`, opens in the **same tab** (an exit, not a side trip), is never hidden or gated, and **never confirms** — it destroys nothing, and the point is that you can always leave. Suite chrome, per METAINCOGNITA-GUIDELINES v1.2 §5.

## [0.4.1] - 2026-07-09

### Spin Lifecycle & Stats Wiring Fixes

#### Fixed
- **Queued spins are no longer dropped** — the state machine now transitions to SPINNING when a spin starts animating (new `onSpinStart`), not on chakker entry. Previously, spins that animated from the reserve queue resolved while the machine was in NORMAL/KAKUHEN/JITAN and their jackpots were silently ignored (no payout mode, no kakuhen roll). Spins queued during PAYOUT are now held — authentic hoju behavior — and resolve after the payout completes.
- **Kakuhen/jitan spin counters** consume exactly one spin per started spin, including queued spins (previously queued spins skipped consumption).
- **The stats panel no longer spoils live spins** — the Last Spin card, spin log, and spin/drought counters update when the reels stop, not when the animation starts. Previously a premium reach revealed its outcome in the side panel up to 8 seconds before the third reel landed. RNG transparency mode now listens to the new `spin:started` event and still reveals the predetermined outcome as the reels begin.
- **Burn rate and cost/hour now work** — `ball:lost` is wired to `economy.lose()`. Previously nothing called `lose()`, so `ballsLost` stayed 0 and both stats showed `--` forever.
- **Mouse wheel direction** — the wheel handler read Phaser's 5th event argument (`deltaZ`) as a `WheelEvent`, so both scroll directions increased power. Scrolling down now decreases power.
- **Minor side pockets no longer double-award** — collision sensor labels are unique per pocket. Both minor pockets shared a label (as did all four dead pockets), so one ball entering either minor pocket fired both handlers and paid 6 balls instead of 3.
- **Pool-exhaustion ball leak** — firing while all 30 pooled balls were in flight deducted a ball from the economy without spawning it. The launcher now checks pool capacity first.
- **Phantom purchase history** — history logged "+250 balls" on the purchase *request*, even when the buy failed for insufficient balance. Purchases now log from the new `economy:purchase:result` event on success only.

#### Added
- `SpinCoordinator` — owns the queue → start → resolve spin lifecycle (extracted from BoardScene, fully unit-tested with a display fake mirroring LotteryDisplay's animate/hold contract).
- `GameStateMachine` accepts optional kakuhen/jitan configs for deterministic tests.
- Bridge events: `spin:started`, `economy:purchase:result`.

#### Tests
- 23 new tests (82 total): queued-spin regression suite, SpinCoordinator lifecycle (no-spoiler event ordering, payout hold, koatari rounds, reserve queue cap), kakuhen/jitan consumption, purchase-result events, phantom-purchase regression, wheel direction.

---

## [0.4.0] - 2026-04-05

### Phase 4: Stats, History & Analysis

The educational layer — exposing the mathematics that pachinko's sensory design is built to hide.

#### Added
- **History view** — full event log table with color-coded rows (gold for jackpots, teal for mode changes). Filterable by All / Spins / Jackpots / Modes. CSV export for offline analysis.
- **Analysis view** — SVG chart dashboard with six panels:
  - Probability convergence (actual jackpot rate vs theoretical 1/319 — the law of large numbers in real time)
  - Net position over time (sawtooth pattern of losses punctuated by fever spikes)
  - Mode time distribution (bar chart showing % time in Normal / Spinning / Payout / Fever / Jitan)
  - Reach type breakdown (None / Normal / Super / Premium with counts and percentages)
  - Fever chain length histogram (distribution of consecutive kakuhen jackpots)
  - Key insight card: "Your dial determines where 15-25% of balls land. The RNG determines 100% of jackpot outcomes."
- **History log** — records all session events (spins, jackpots, mode changes, purchases) with timestamps. Supports filtering and CSV export.
- **Session tracker** — collects per-spin data points for chart rendering. Tracks mode time distribution, reach breakdown, and fever chain lengths.
- **Ball path heatmap** — samples ball positions every 5th frame into an 80x100 grid. Renders as semi-transparent color overlay (cold blue → hot red) on the Phaser canvas every 30th frame. Togglable from the stats panel.
- **RNG transparency mode** — toggle in the stats panel reveals the predetermined outcome before the lottery animation plays. Shows "Next: JACKPOT (full)" or "Next: NO JACKPOT (super reach)". The core educational insight: the spinning reels are theater — the RNG already decided.
- **Overlay toggles** — heatmap and RNG transparency checkboxes in the stats column.
- **History and Analysis tabs** enabled in top bar navigation (were previously disabled stubs).

#### Changed
- All chart rendering uses inline SVG (no Chart.js dependency yet — pure DOM per ADR-002).

---

## [0.3.0] - 2026-04-05

### Phase 3: Kakuhen, Jitan & Full State Machine

The complete mode system that gives pachinko its dramatic arc — fever mode, chain jackpots, fast-cycle recovery.

#### Added
- **KakuhenController** — fever mode with 10x odds boost (1/31.9 effective), 100-spin limit, chain depth tracking. 65% probability that any jackpot triggers kakuhen.
- **JitanController** — fast-cycle mode with 2.5x animation speed, 100-spin countdown, normal odds (1/319). Widened chakker acceptance.
- **Full state machine rewrite** — complete state graph: IDLE → NORMAL → SPINNING → PAYOUT → KAKUHEN or JITAN → ... Chain jackpots: KAKUHEN → jackpot → PAYOUT → KAKUHEN (chains). Kakuhen exhaustion → JITAN. Jitan exhaustion → NORMAL.
- **Odds multiplier** — LotteryEngine accepts multiplier during kakuhen spins.
- **Jitan animation speed** — LotteryDisplay accepts speed multiplier (2.5x faster reel resolution during jitan).
- **Koatari brief gate timing** — gate opens for only 800ms per koatari round (vs 8s for full jackpot).
- **Visual mode overlay** — pulsing red/gold border during FEVER, blue border during JITAN, gold border during PAYOUT.
- **Mode detail panels** in stats column: FEVER shows odds/spins remaining/chain depth. TIME shows spins remaining/speed multiplier.
- **Contextual hints** for fever ("FEVER MODE! Odds boosted 10x") and jitan ("TIME mode — fast spins, keep firing!").
- **Linked tulip gates** — entering tulip 0 also toggles tulip 2 (left pair chain), entering tulip 1 toggles tulip 3 (right pair chain).
- **Minor payout side pockets** — 3-ball award at hard-to-reach positions on left/right edges.

### Tests
- KakuhenController: activation, chain depth increment, spin consumption, deactivation, kakuhen rate verification over 100K trials.
- JitanController: activation, spin consumption, deactivation.
- GameStateMachine: full cycle coverage (NORMAL → jackpot → PAYOUT → KAKUHEN/JITAN → back to NORMAL), invalid transition rejection, forceIdle.

---

## [0.2.0] - 2026-04-05

### Phase 2: Gates, Pockets & Digital Lottery

The core game loop — balls trigger lottery spins, jackpots open the payout gate, and the ball economy tracks everything.

#### Added
- **Start chakker gate** — sensor below the LCD triggers lottery spins when balls pass through. Bright cyan flash, expanding ring pulse, and floating "+3 SPIN!" text on entry.
- **Digital lottery engine** — RNG determines outcomes before animation plays (matching real machine behavior). Configurable jackpot odds (1/319 High Spec), koatari rate, reach probabilities.
- **7-segment LED display** — authentic segment-style digit rendering with pointed ends and dim "ghost" segments. Attract sequence on startup (power-on → digit chase → flash → idle cycle). Idle mode shows slowly cycling digits at varying speeds. Reach and jackpot states have distinct color treatments.
- **Reach system** — when 2 of 3 reels match, suspense animation plays before third reel stops. Three tiers: Normal (1s pause), Super (3s, red), Premium (5s, gold). Reach type weighted by outcome — premium reaches are more likely to be jackpots.
- **Payout gate** — opens during jackpot for 10 timed rounds (2 for koatari). Each ball entering awards 15 balls. Visual toggle between open (green glow) and closed (dim bar).
- **Tulip gates** — four mechanical wing gates near the chakker. Toggle open/closed on ball entry. Open tulips show spread golden wings with glow ring; closed show narrow bars. Award 5 balls when opened.
- **Side pockets** — dead pockets on board edges where balls drain without reward.
- **Game state machine** — IDLE → NORMAL → SPINNING → PAYOUT → NORMAL cycle with valid transition enforcement.
- **Ball economy system** — tracks balls owned, in play, launched, lost, won. Starting budget of 250 balls. Purchase system: buy 250 balls for ¥1,000 virtual yen from ¥10,000 starting balance. Cash-out at ¥2.5/ball exchange rate (vs ¥4 purchase — the house edge).
- **Bankroll management UI** — balls remaining with color bar, virtual yen balance, total spent, cash-out value, net P&L, "Buy 250" and "Cash Out" buttons.
- **Statistical analysis panel** — total spins, jackpots, jackpot rate vs expected (1/319), reaches, current and longest drought, burn rate (balls/min rolling average), cost per hour, session time.
- **Lifetime stats** — sessions played, total yen spent, total spins, total jackpots. Persisted in localStorage across sessions.
- **Spin log** — last 5 spins displayed with color coding (gold for jackpot, teal for reach, dim for miss). Reel values shown in styled boxes.
- **Mode indicator** — displays current game state with color coding (teal for SPINNING, gold for PAYOUT).

#### Changed
- **Rendering order** — LCD display now renders behind pins and balls (matching real machines where the screen is behind the glass). Balls render in front of everything.
- **Ball collision mask** — now includes SENSOR and GATE categories so balls interact with chakker, payout gate, tulips, and pockets.

### Tests
- LotteryEngine: spin queue caps at 4, jackpot rate matches 1/odds over 100K spins, reel value correctness (3 matching for jackpot, 2 for reach, 0 for plain).
- GameStateMachine: valid transitions only, full IDLE→NORMAL→SPINNING→PAYOUT→NORMAL cycle, payout round counting.
- BallEconomy: starting balls, launch/lose accounting, chakker payout (+3), payout gate entry (+15), exhaustion detection, exact accounting over many operations.

---

## [0.1.0] - 2026-04-05

### Phase 1: Physics Board & Ball Launcher

The foundational physics simulation — balls launch, cascade through pins, and exit the bottom.

#### Added
- **Phaser 3 + Vite + TypeScript** project scaffold with strict mode, Vitest, ESLint, Prettier.
- **Masamura gauge pin field** — procedurally generated offset grid of ~200+ pins with reserved zones for LCD display and start chakker. Pin radius 2px, ball radius 5px (~2.5:1 ratio approximating real 3.7:1).
- **Ball pool** — object pool of 30 Matter.js bodies. Spawn/despawn lifecycle, stuck ball detection (15s timeout + 2s nudge for stationary balls), boundary escape detection.
- **Rotary launcher dial** — mouse drag, touch drag, arrow keys (throttled), mouse wheel. Separate power adjustment from firing: arrows/wheel set power, hold Space or drag dial to fire.
- **Launch micro-variance** — position jitter (±5px), velocity jitter (±3%), angle spread (±2.3°) per ball. Same power setting produces different paths every time.
- **Ball budget** — 250 starting balls with remaining counter, color-coded progress bar (green→gold→red), "OUT OF BALLS" alert with red flash animation.
- **Speed control** — Slow / Normal / Fast buttons adjusting Matter.js gravity in real-time.
- **Contextual hints** — dynamic guidance in the stats panel based on game state (power level, sweet spot indicator, firing instructions, empty warning).
- **Setup screen** — Metaincognita dark-mode design with title, feature tags, disclaimer, "Start Playing" button.
- **Game screen** — CSS Grid layout with Phaser canvas (4:5 aspect, Scale.FIT) and scrollable stats column.
- **Top bar** — Metaincognita branding with navigation tabs (Game active, History/Analysis disabled stubs).
- **Dev panel** — physics tuning sliders (gravity, restitution, friction, density, launch interval, ball-to-ball toggle). Press D to toggle.
- **Metaincognita design system** — full CSS custom properties (dark mode, gold/teal/red accents, mono fonts, card-based layout).
- **DOM ↔ Phaser bridge** — typed event bus connecting game canvas events to DOM UI updates.
- **.nvmrc** (Node 20), **LICENSE** (MIT), **.gitignore**, **vite.config.ts** (Phaser manual chunk split), **netlify.toml**.

### Tests
- Collision categories: unique powers of 2, correct bitmask relationships.
- Layout: dimensions, walls, reserved zones, boundary validation.
- PhysicsConfig: get/set/reset tuning, reasonable default values.
- LauncherDial: power mapping, dead zone threshold.
