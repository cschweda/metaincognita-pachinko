import { bridge } from '../utils/bridge';
import { JACKPOT_ODDS } from '../utils/constants';
import type { SpinResult } from '../lottery/SpinResult';
import type { SessionStats } from '../types/economy';
import { PURCHASE_BATCH_SIZE, PURCHASE_BATCH_COST, STARTING_BALANCE_YEN, BALL_COST_YEN, BALL_EXCHANGE_YEN } from '../types/economy';

/** ¥ amount with its sign in front: −¥53, +¥1,200, ¥0. */
function signedYen(yen: number): string {
  const sign = yen < 0 ? '−' : yen > 0 ? '+' : '';
  return `${sign}¥${Math.abs(yen).toLocaleString()}`;
}

export class StatsColumn {
  private container: HTMLElement;
  private ballsOwned = PURCHASE_BATCH_SIZE;
  private ballsWon = 0;
  private ballsLaunched = 0;
  private ballsLost = 0;
  private ballsInPlay = 0;
  private fps = 0;
  private dialPower = 0;
  private isEmpty = false;
  private currentMode = 'NORMAL';
  private lastSpinResult: SpinResult | null = null;
  private spinLog: SpinResult[] = [];
  private payoutRound = 0;
  private payoutTotal = 0;

  // Economy stats (updated via bridge)
  private stats: Partial<SessionStats> = {};
  private rngTransparency = false;
  private flashInterval: ReturnType<typeof setInterval> | null = null;

  constructor(container: HTMLElement) {
    this.container = container;
    this.render();
    this.subscribe();
    this.bindButtons();
    this.update();
  }

  private subscribe(): void {
    bridge.on('economy:updated', (d) => {
      this.ballsOwned = d.ballsOwned;
      this.ballsWon = d.ballsWon;
      this.ballsInPlay = d.ballsInPlay;
      this.ballsLaunched = d.ballsLaunched;
      this.ballsLost = d.ballsLost;
      this.update();
    });

    bridge.on('economy:ballsRemaining', (d) => {
      this.ballsOwned = d.remaining;
      this.update();
    });

    bridge.on('economy:empty', () => {
      this.isEmpty = true;
      this.update();
      this.flashCard('balls-card');
    });

    bridge.on('fps:updated', (d) => {
      this.fps = d.fps;
      this.update();
    });

    bridge.on('dial:changed', (d) => {
      this.dialPower = d.power;
      this.update();
    });

    // RNG transparency: reveal the predetermined outcome as the reels
    // begin to spin. The result card and spin log update on spin:result
    // (animation completion) so the default UI never spoils a live spin.
    bridge.on('spin:started', (r) => {
      if (!this.rngTransparency) return;
      const rngEl = this.container.querySelector('#rng-preview') as HTMLElement | null;
      if (!rngEl) return;
      rngEl.style.display = 'block';
      if (r.isJackpot) {
        rngEl.innerHTML = `<span class="rng-jackpot">This spin: JACKPOT (${r.jackpotType})</span>`;
      } else if (r.reachType !== 'none') {
        rngEl.innerHTML = `<span class="rng-reach">This spin: NO JACKPOT (${r.reachType} reach)</span>`;
      } else {
        rngEl.innerHTML = `<span class="rng-miss">This spin: NO JACKPOT</span>`;
      }
    });

    bridge.on('spin:result', (result) => {
      this.lastSpinResult = result;
      this.spinLog.unshift(result);
      if (this.spinLog.length > 10) this.spinLog.pop();
      this.update();
    });

    bridge.on('mode:changed', (d) => {
      this.currentMode = d.mode;
      this.update();
    });

    bridge.on('payout:round', (d) => {
      this.payoutRound = d.round;
      this.payoutTotal = d.total;
      this.update();
    });

    bridge.on('economy:cashout:result', (d) => {
      this.showCashoutResult(d.value);
    });

    bridge.on('stats:updated', (stats) => {
      this.stats = stats;
      this.update();
    });
  }

  private render(): void {
    this.container.innerHTML = `
      <!-- Launcher: works by touch, mouse or keyboard without the canvas dial -->
      <div class="stats-card" id="launcher-card">
        <h3 class="stats-card-title">Launcher</h3>
        <div class="stat-row">
          <label class="stat-label" for="launcher-power">Dial power</label>
          <span class="stat-value" id="stat-power">0%</span>
        </div>
        <input type="range" class="launcher-power" id="launcher-power" min="0" max="100" step="1" value="0">
        <button class="btn-small btn-fire" id="btn-fire">Hold to fire</button>
      </div>

      <!-- Bankroll -->
      <div class="stats-card" id="balls-card">
        <h3 class="stats-card-title">Bankroll</h3>
        <div class="stat-row">
          <span class="stat-label">Balls in tray</span>
          <span class="stat-value stat-value-lg" id="stat-remaining">${PURCHASE_BATCH_SIZE}</span>
        </div>
        <div class="balls-bar-track">
          <div class="balls-bar-fill" id="balls-bar"></div>
        </div>
        <div class="stat-row">
          <span class="stat-label">Balance</span>
          <span class="stat-value" id="stat-balance">¥${(STARTING_BALANCE_YEN - PURCHASE_BATCH_COST).toLocaleString()}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Spent</span>
          <span class="stat-value text-dim" id="stat-spent">¥${PURCHASE_BATCH_COST.toLocaleString()}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Cash-out value</span>
          <span class="stat-value" id="stat-cashout-value">¥${Math.floor(PURCHASE_BATCH_SIZE * BALL_EXCHANGE_YEN).toLocaleString()}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Net P&L</span>
          <span class="stat-value" id="stat-net-yen">¥0</span>
        </div>
        <div class="bankroll-buttons">
          <button class="btn-small btn-buy" id="btn-buy">Buy 250 (¥1,000)</button>
          <button class="btn-small btn-cashout" id="btn-cashout">Cash Out</button>
        </div>
        <div id="empty-message" class="empty-message" style="display: none;">
          OUT OF BALLS
        </div>
        <div id="cashout-message" class="cashout-message" style="display: none;"></div>
      </div>

      <!-- Mode -->
      <div class="stats-card" id="mode-card">
        <h3 class="stats-card-title">Mode</h3>
        <div class="mode-indicator" id="mode-indicator">NORMAL</div>
        <div id="payout-info" class="mode-detail" style="display: none;">
          <div class="stat-row">
            <span class="stat-label">Round</span>
            <span class="stat-value" id="stat-payout-round">-</span>
          </div>
        </div>
        <div id="kakuhen-info" class="mode-detail" style="display: none;">
          <div class="stat-row">
            <span class="stat-label">Odds</span>
            <span class="stat-value text-red" id="stat-kakuhen-odds">-</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Spins left</span>
            <span class="stat-value" id="stat-kakuhen-spins">-</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Chain depth</span>
            <span class="stat-value text-gold" id="stat-chain-depth">-</span>
          </div>
        </div>
        <div id="jitan-info" class="mode-detail" style="display: none;">
          <div class="stat-row">
            <span class="stat-label">Spins left</span>
            <span class="stat-value" id="stat-jitan-spins">-</span>
          </div>
          <div class="stat-row">
            <span class="stat-label">Speed</span>
            <span class="stat-value text-blue" id="stat-jitan-speed">-</span>
          </div>
        </div>
      </div>

      <!-- LCD / Last Spin -->
      <div class="stats-card" id="spin-card">
        <h3 class="stats-card-title">Last Spin</h3>
        <div id="spin-display" class="spin-display">
          <span class="reel-value">-</span>
          <span class="reel-value">-</span>
          <span class="reel-value">-</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Result</span>
          <span class="stat-value" id="spin-result-text">--</span>
        </div>
        <div id="spin-log" class="spin-log"></div>
      </div>

      <!-- Statistics -->
      <div class="stats-card">
        <h3 class="stats-card-title">Statistics</h3>
        <div class="stat-row">
          <span class="stat-label">Spins</span>
          <span class="stat-value" id="stat-spins">0</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Jackpots</span>
          <span class="stat-value text-gold" id="stat-jackpots">0</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Jackpot rate</span>
          <span class="stat-value" id="stat-jp-rate">--</span>
        </div>
        <div class="stat-row">
          <span class="stat-label" title="1/319 normally, 1/32 during fever, averaged over the spins you played">Expected rate</span>
          <span class="stat-value text-dim" id="stat-expected-rate">0.31%</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Reaches</span>
          <span class="stat-value text-teal" id="stat-reaches">0</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Drought</span>
          <span class="stat-value" id="stat-drought">0</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Longest drought</span>
          <span class="stat-value" id="stat-longest-drought">0</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Burn rate</span>
          <span class="stat-value" id="stat-burn-rate">-- balls/min</span>
        </div>
        <div class="stat-row">
          <span class="stat-label" title="Balls lost minus balls won, over the last two minutes">Net/hour</span>
          <span class="stat-value" id="stat-cost-hour">--</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Session time</span>
          <span class="stat-value" id="stat-session-time">0:00</span>
        </div>
      </div>

      <!-- Lifetime -->
      <div class="stats-card">
        <h3 class="stats-card-title">Lifetime</h3>
        <div class="stat-row">
          <span class="stat-label">Sessions</span>
          <span class="stat-value" id="stat-lt-sessions">-</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Total spent</span>
          <span class="stat-value" id="stat-lt-spent">-</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Total spins</span>
          <span class="stat-value" id="stat-lt-spins">-</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">Total jackpots</span>
          <span class="stat-value text-gold" id="stat-lt-jackpots">-</span>
        </div>
      </div>

      <!-- Toggles -->
      <div class="stats-card">
        <h3 class="stats-card-title">Overlays</h3>
        <div class="toggle-row">
          <label class="toggle-label">
            <input type="checkbox" id="toggle-heatmap"> Ball path heatmap
          </label>
        </div>
        <div class="toggle-row">
          <label class="toggle-label">
            <input type="checkbox" id="toggle-rng"> RNG transparency
          </label>
        </div>
        <div id="rng-preview" class="rng-preview" style="display: none;"></div>
      </div>

      <!-- Speed -->
      <div class="stats-card">
        <h3 class="stats-card-title">Speed</h3>
        <div class="speed-buttons">
          <button class="speed-btn" data-speed="slow" data-gravity="0.45">Slow</button>
          <button class="speed-btn active" data-speed="normal" data-gravity="0.7">Normal</button>
          <button class="speed-btn" data-speed="fast" data-gravity="1.0">Fast</button>
        </div>
      </div>

      <!-- Controls -->
      <div class="stats-card stats-hint" id="hint-card">
        <div id="hint-contextual"></div>
        <hr class="hint-divider">
        <p><kbd>&larr;</kbd> <kbd>&rarr;</kbd> adjust dial power</p>
        <p>Hold <kbd>Space</kbd> to fire balls</p>
        <p>Mouse wheel for fine adjustment</p>
        <p>Click + drag dial to aim &amp; fire</p>
        <p>Press <kbd>D</kbd> for physics tuning</p>
      </div>

      <!-- FPS -->
      <div class="stats-card">
        <div class="stat-row">
          <span class="stat-label">FPS</span>
          <span class="stat-value" id="stat-fps">--</span>
        </div>
      </div>
    `;
  }

  private bindButtons(): void {
    // Buy balls
    this.container.querySelector('#btn-buy')?.addEventListener('click', () => {
      this.isEmpty = false;
      bridge.emit({ type: 'economy:purchase' });
    });

    // Cash out
    this.container.querySelector('#btn-cashout')?.addEventListener('click', () => {
      bridge.emit({ type: 'economy:cashout' });
    });

    // Heatmap toggle
    this.container.querySelector('#toggle-heatmap')?.addEventListener('change', () => {
      bridge.emit({ type: 'toggle:heatmap' });
    });

    // Launcher
    this.container.querySelector('#launcher-power')?.addEventListener('input', (e) => {
      const power = Number((e.target as HTMLInputElement).value) / 100;
      bridge.emit({ type: 'launcher:power', data: { power } });
    });
    this.bindFireButton(this.container.querySelector('#btn-fire') as HTMLButtonElement);

    // RNG transparency toggle
    this.container.querySelector('#toggle-rng')?.addEventListener('change', (e) => {
      this.rngTransparency = (e.target as HTMLInputElement).checked;
      if (!this.rngTransparency) {
        (this.container.querySelector('#rng-preview') as HTMLElement).style.display = 'none';
      }
    });

    // Speed buttons
    this.container.querySelectorAll('.speed-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const gravity = parseFloat((btn as HTMLElement).dataset['gravity'] ?? '0.7');
        bridge.emit({ type: 'settings:speed', data: { gravity } });
        this.container.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
  }

  private bindFireButton(button: HTMLButtonElement): void {
    let held = false;
    const hold = (next: boolean) => {
      if (held === next) return;
      held = next;
      button.classList.toggle('active', held);
      bridge.emit({ type: 'launcher:hold', data: { held } });
    };
    const isPress = (e: KeyboardEvent) => e.code === 'Space' || e.code === 'Enter';

    button.addEventListener('pointerdown', () => hold(true));
    for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
      button.addEventListener(type, () => hold(false));
    }
    button.addEventListener('keydown', (e) => { if (isPress(e)) { e.preventDefault(); hold(true); } });
    button.addEventListener('keyup', (e) => { if (isPress(e)) hold(false); });
    button.addEventListener('contextmenu', (e) => e.preventDefault()); // long-press on touch
  }

  private update(): void {
    const set = (id: string, text: string) => {
      const el = this.container.querySelector(`#${id}`);
      if (el) el.textContent = text;
    };

    // Bankroll
    set('stat-remaining', String(this.ballsOwned));
    set('stat-cashout-value', `¥${Math.floor(this.ballsOwned * BALL_EXCHANGE_YEN).toLocaleString()}`);

    // Balls bar
    const ballsBar = this.container.querySelector('#balls-bar') as HTMLElement | null;
    if (ballsBar) {
      const maxBalls = 500; // scale bar relative to a reasonable max
      const pct = Math.min(100, (this.ballsOwned / maxBalls) * 100);
      ballsBar.style.width = `${pct}%`;
      ballsBar.style.backgroundColor = this.ballsOwned <= 25 ? 'var(--red)'
        : this.ballsOwned <= 75 ? 'var(--gold)' : 'var(--green)';
    }

    const remainEl = this.container.querySelector('#stat-remaining');
    if (remainEl) {
      remainEl.className = `stat-value stat-value-lg ${
        this.ballsOwned <= 25 ? 'text-red' : this.ballsOwned <= 75 ? 'text-gold' : ''
      }`;
    }

    // Economy stats — pull from stats object when available
    const yenSpent = this.stats.yenSpent ?? PURCHASE_BATCH_COST;
    const yenCashedOut = this.stats.yenCashedOut ?? 0;
    const balance = (this.stats.yenBrought ?? STARTING_BALANCE_YEN) - yenSpent + yenCashedOut;
    const cashoutValue = Math.floor(this.ballsOwned * BALL_EXCHANGE_YEN);
    const netYen = cashoutValue + yenCashedOut - yenSpent;

    set('stat-balance', `¥${balance.toLocaleString()}`);
    set('stat-spent', `¥${yenSpent.toLocaleString()}`);

    const netEl = this.container.querySelector('#stat-net-yen');
    if (netEl) {
      netEl.textContent = signedYen(netYen);
      netEl.className = `stat-value ${netYen >= 0 ? 'text-green' : 'text-red'}`;
    }

    // Buy button state
    const buyBtn = this.container.querySelector('#btn-buy') as HTMLButtonElement | null;
    if (buyBtn) {
      buyBtn.disabled = balance < PURCHASE_BATCH_COST;
    }

    // Mode
    const modeEl = this.container.querySelector('#mode-indicator') as HTMLElement | null;
    if (modeEl) {
      let modeLabel = this.currentMode;
      if (this.currentMode === 'KAKUHEN') modeLabel = 'FEVER';
      if (this.currentMode === 'JITAN') modeLabel = 'TIME';
      modeEl.textContent = modeLabel;
      modeEl.className = `mode-indicator mode-${this.currentMode.toLowerCase()}`;
    }

    // Mode detail panels — show/hide based on current mode
    const payoutInfo = this.container.querySelector('#payout-info') as HTMLElement | null;
    const kakuhenInfo = this.container.querySelector('#kakuhen-info') as HTMLElement | null;
    const jitanInfo = this.container.querySelector('#jitan-info') as HTMLElement | null;

    if (payoutInfo) payoutInfo.style.display = this.currentMode === 'PAYOUT' ? 'block' : 'none';
    if (kakuhenInfo) kakuhenInfo.style.display = this.currentMode === 'KAKUHEN' ? 'block' : 'none';
    if (jitanInfo) jitanInfo.style.display = this.currentMode === 'JITAN' ? 'block' : 'none';

    if (this.currentMode === 'PAYOUT') {
      set('stat-payout-round', `${this.payoutRound} / ${this.payoutTotal}`);
    }
    if (this.currentMode === 'KAKUHEN' && this.stats.kakuhenOddsMultiplier) {
      set('stat-kakuhen-odds', `1/${Math.round(JACKPOT_ODDS / (this.stats.kakuhenOddsMultiplier ?? 10))}`);
      set('stat-kakuhen-spins', String(this.stats.kakuhenSpinsRemaining ?? '-'));
      set('stat-chain-depth', `×${this.stats.kakuhenChainDepth ?? 1}`);
    }
    if (this.currentMode === 'JITAN') {
      set('stat-jitan-spins', String(this.stats.jitanSpinsRemaining ?? '-'));
      set('stat-jitan-speed', `${this.stats.jitanSpeedMultiplier ?? 2.5}×`);
    }

    // Spin display
    if (this.lastSpinResult) {
      const reels = this.container.querySelectorAll('.reel-value');
      reels.forEach((el, i) => {
        el.textContent = String(this.lastSpinResult!.reelValues[i]);
        el.className = this.lastSpinResult!.isJackpot ? 'reel-value reel-jackpot'
          : (this.lastSpinResult!.reachType !== 'none' && i < 2) ? 'reel-value reel-reach'
          : 'reel-value';
      });

      const resultText = this.lastSpinResult.isJackpot
        ? (this.lastSpinResult.jackpotType === 'koatari' ? 'KOATARI!' : 'JACKPOT!')
        : this.lastSpinResult.reachType !== 'none'
          ? `${this.lastSpinResult.reachType.toUpperCase()} REACH`
          : 'No match';
      set('spin-result-text', resultText);

      const resultEl = this.container.querySelector('#spin-result-text');
      if (resultEl) {
        resultEl.className = `stat-value ${
          this.lastSpinResult.isJackpot ? 'text-gold' :
          this.lastSpinResult.reachType !== 'none' ? 'text-teal' : 'text-dim'
        }`;
      }
    }

    // Spin log
    const logEl = this.container.querySelector('#spin-log');
    if (logEl) {
      logEl.innerHTML = this.spinLog.slice(0, 5).map(s => {
        const vals = s.reelValues.join(' ');
        const cls = s.isJackpot ? 'log-jackpot' : s.reachType !== 'none' ? 'log-reach' : 'log-miss';
        return `<div class="spin-log-entry ${cls}">${vals}</div>`;
      }).join('');
    }

    // Statistics
    const totalSpins = this.stats.totalSpins ?? 0;
    const totalJackpots = this.stats.totalJackpots ?? 0;
    const totalReaches = this.stats.totalReaches ?? 0;
    const jpRate = totalSpins > 0 ? (totalJackpots / totalSpins * 100).toFixed(2) + '%' : '--';
    const drought = this.stats.currentDrought ?? 0;
    const longestDrought = this.stats.longestDrought ?? 0;
    const burnRate = this.stats.burnRate ?? 0;
    // Lost balls cost what they were bought for; gained ones are worth the exchange rate
    const netBalls = -(this.stats.netBurnRate ?? 0);
    const netHour = Math.round(netBalls * 60 * (netBalls < 0 ? BALL_COST_YEN : BALL_EXCHANGE_YEN));
    const costHour = burnRate > 0 ? `${signedYen(netHour)}/hr` : '--';

    set('stat-spins', String(totalSpins));
    set('stat-jackpots', String(totalJackpots));
    set('stat-jp-rate', jpRate);
    set('stat-expected-rate', `${((this.stats.expectedJackpotRate ?? 1 / JACKPOT_ODDS) * 100).toFixed(2)}%`);
    set('stat-reaches', String(totalReaches));
    set('stat-drought', String(drought));
    set('stat-longest-drought', String(longestDrought));
    set('stat-burn-rate', burnRate > 0 ? `${burnRate} balls/min` : '-- balls/min');
    set('stat-cost-hour', costHour);

    // Session time
    const elapsed = this.stats.sessionDuration ?? 0;
    const mins = Math.floor(elapsed / 60000);
    const secs = Math.floor((elapsed % 60000) / 1000);
    set('stat-session-time', `${mins}:${secs.toString().padStart(2, '0')}`);

    // Lifetime
    set('stat-lt-sessions', String(this.stats.lifetimeSessions ?? '-'));
    set('stat-lt-spent', `¥${(this.stats.lifetimeYenSpent ?? 0).toLocaleString()}`);
    set('stat-lt-spins', String(this.stats.lifetimeSpins ?? 0));
    set('stat-lt-jackpots', String(this.stats.lifetimeJackpots ?? 0));

    // Launcher
    const slider = this.container.querySelector('#launcher-power') as HTMLInputElement | null;
    if (slider) slider.value = String(Math.round(this.dialPower * 100));
    set('stat-power', `${Math.round(this.dialPower * 100)}%`);

    // FPS
    set('stat-fps', String(this.fps));
    const fpsEl = this.container.querySelector('#stat-fps');
    if (fpsEl) {
      fpsEl.className = `stat-value ${this.fps >= 55 ? 'text-green' : this.fps >= 45 ? 'text-gold' : 'text-red'}`;
    }

    // Empty message
    const emptyMsg = this.container.querySelector('#empty-message') as HTMLElement | null;
    if (emptyMsg) {
      emptyMsg.style.display = (this.isEmpty && this.ballsOwned <= 0) ? 'block' : 'none';
    }

    // Contextual hint
    const hintEl = this.container.querySelector('#hint-contextual') as HTMLElement | null;
    if (hintEl) {
      if (this.isEmpty && this.ballsOwned <= 0) {
        hintEl.innerHTML = balance >= PURCHASE_BATCH_COST
          ? '<span class="hint-neutral">Your tray is empty. Buy more, or go home with what you have.</span>'
          : '<span class="hint-alert">No balls or balance remaining</span>';
      } else if (this.currentMode === 'PAYOUT') {
        hintEl.innerHTML = '<span class="hint-action">Aim balls at the payout gate!</span>';
      } else if (this.currentMode === 'KAKUHEN') {
        const chain = this.stats.kakuhenChainDepth ?? 1;
        hintEl.innerHTML = `<span class="hint-fever">FEVER MODE! Odds boosted 10x ${chain > 1 ? `(chain x${chain})` : ''}</span>`;
      } else if (this.currentMode === 'JITAN') {
        hintEl.innerHTML = '<span class="hint-action">TIME mode: the digits turn faster. The odds are the ordinary ones.</span>';
      } else if (this.dialPower <= 0) {
        hintEl.innerHTML = '<span class="hint-action">Press <kbd>&rarr;</kbd> or use the slider to set dial power</span>';
      } else if (this.dialPower <= 0.2) {
        hintEl.innerHTML = '<span class="hint-warn">Power too low — increase past 20%</span>';
      } else if (this.ballsLaunched === 0) {
        hintEl.innerHTML = '<span class="hint-action">Hold <kbd>Space</kbd> to launch!</span>';
      } else if (this.dialPower >= 0.4 && this.dialPower <= 0.7) {
        hintEl.innerHTML = '<span class="hint-good">Sweet spot! Best chance at center gate</span>';
      } else if (this.dialPower > 0.9) {
        hintEl.innerHTML = '<span class="hint-warn">Too much power — balls may overshoot</span>';
      } else {
        hintEl.innerHTML = '<span class="hint-neutral">Hold <kbd>Space</kbd> to fire</span>';
      }
    }
  }

  private showCashoutResult(value: number): void {
    const msg = this.container.querySelector('#cashout-message') as HTMLElement | null;
    if (msg) {
      msg.style.display = 'block';
      msg.innerHTML = `Cashed out <strong>¥${value.toLocaleString()}</strong>, added to your balance`;
      msg.className = 'cashout-message ' + (value > 0 ? 'cashout-positive' : '');
    }
  }

  private flashCard(id: string): void {
    const card = this.container.querySelector(`#${id}`) as HTMLElement | null;
    if (!card || this.flashInterval !== null) return; // already flashing
    card.classList.add('flash-red');
    let flashes = 0;
    this.flashInterval = setInterval(() => {
      flashes++;
      card.classList.toggle('flash-red');
      if (flashes >= 5) { // an odd number of toggles ends with the flash off
        clearInterval(this.flashInterval!);
        this.flashInterval = null;
      }
    }, 300);
  }
}
