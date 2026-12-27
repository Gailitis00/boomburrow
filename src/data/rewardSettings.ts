/**
 * Every number that decides what a match pays. Change them here and nowhere else: the payout, the Arena's
 * signs and posters, the breakdown on the victory and defeat screens and the stats logger all read this object.
 * Shares are fractions: 0.2 = 20%.
 */
export const REWARDS = {
  /** Bot matches, whatever the number of bots. */
  bots: {
    easy: { win: { coins: 35, xp: 30 }, loss: { coins: 14, xp: 12 } },
    medium: { win: { coins: 90, xp: 75 }, loss: { coins: 36, xp: 30 } },
    hard: { win: { coins: 190, xp: 150 }, loss: { coins: 76, xp: 60 } },
  },

  /**
   * Performance bonus on the win coins of a bot match. Every win knocks out every bot, so what counts is how fast:
   * knockouts per turn of your own, and damage per turn of your own (counted in bots' worth of health).
   */
  performance: {
    /** the most it adds. With the paces below, 86 simulated wins (hero and bots at all three skills) averaged +9.7% */
    max: 0.2,
    /** how much of it comes from damage; the rest comes from knockouts */
    damageWeight: 0.5,
    /** this many bots' worth of health a turn earns the whole damage part */
    fullDamagePace: 0.3,
    /** this many knockouts a turn earn the whole knockout part */
    fullKnockoutPace: 0.3,
  },

  /** Win streak bonus on the win coins of a bot match: `step` for each win in a row before this one. */
  streak: { step: 0.05, max: 0.25 },

  bosses: {
    /** The first win of the day against each boss. */
    firstWin: {
      scientist: { coins: 290, xp: 190, rubies: 1 }, // 1 Dr. Fizzwick
      shaman: { coins: 320, xp: 210, rubies: 1 }, // 2 Old Moss
      mech: { coins: 350, xp: 230, rubies: 2 }, // 3 GR-1ND
      shadow: { coins: 380, xp: 250, rubies: 2 }, // 4 Nyx
      frost: { coins: 410, xp: 280, rubies: 2 }, // 5 Skarn
      golem: { coins: 440, xp: 300, rubies: 3 }, // 6
      raven: { coins: 480, xp: 320, rubies: 3 }, // 7
      bogking: { coins: 510, xp: 340, rubies: 3 }, // 8
      reaper: { coins: 540, xp: 360, rubies: 4 }, // 9
      driller: { coins: 570, xp: 380, rubies: 4 }, // 10
      inferno: { coins: 600, xp: 400, rubies: 4 }, // 11
      warlock: { coins: 630, xp: 420, rubies: 5 }, // 12
      titan: { coins: 660, xp: 440, rubies: 5 }, // 13
      plague: { coins: 690, xp: 460, rubies: 5 }, // 14
      abyss: { coins: 730, xp: 480, rubies: 6 }, // 15
    } as Record<string, { coins: number; xp: number; rubies: number }>,
    /** beating the same boss again that day pays this share (rubies and materials rounded down) */
    repeatShare: 0.25,
    /** a loss pays this share of the coins and XP, and no rubies */
    lossShare: 0.3,
  },

  /** Co-op bosses pay the solo boss's reward times this. */
  coop: { coins: 2.5, xp: 2.5, rubies: 2 },

  /** What a loss or a forfeit has to do to be paid, so giving up fast never beats playing. */
  losses: {
    /** nothing before this many turns in the match (everyone's turns)... */
    minMatchTurns: 3,
    /** ...or before this many seconds of match time */
    minSeconds: 60,
    /** the full loss reward needs this many of the player's own turns; fewer pay turns / fullTurns of it... */
    fullTurns: 3,
    /** ...and at least this much damage dealt */
    fullDamage: 1,
    /** without that damage a loss pays at most this share */
    noDamageShare: 0.5,
    /** a forfeit pays at most this share of the loss reward */
    forfeitShare: 0.5,
    /** after this many short losses in a row, losses pay nothing until a win or a full match... */
    safetyLosses: 5,
    /** ...where short means under this many seconds, and a full match is one played to its end for at least as long */
    safetySeconds: 120,
    /** this many losses a day pay coins; after that a loss gives XP only */
    dailyPaidLosses: 20,
  },
};
