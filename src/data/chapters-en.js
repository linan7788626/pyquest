// ============================================================
// Chapter English Sidecar (Lane B) — 7 Hand-Built Chapters (W1–W11)
// Mirrors src/data/chapters.js 1-to-1 for bilingual ZH/EN switching.
// ============================================================

export const CHAPTERS_EN = {
  1: {
    title: 'Chapter 1 · Basics Village',
    subtitle: 'Week 1 · Python Basics I',
    shardLabel: 'code shards',
    fieldName: 'Nova Village',
    lairName: 'Data Dungeon',
    bossName: 'Royal Data Slime King',
    npcName: 'Elder Sela',
    extraGreets: (G) => {
      if (G.progress[7]?.done) {
        return [
          'From variables to the Eclipse Sanctum… you have finished all seven chapters and eleven weeks!',
          'Every rune stone on this continent remembers your name, hero.',
        ];
      }
      if (G.progress[2]?.done) {
        return [
          'Functions, control flow… even Python the Great Serpent has been sealed by you!',
          'The portal to the east leads to the Scientific Computing Highlands — where everything runs on NumPy.',
        ];
      }
      return null;
    },
    npcLines: {
      new: ({ cp }) => [
        'Last night the first northern star went dark. The bridge fell with it. Wake it with Python and recover my lens from the pond.',
        'Move with [Arrow keys] or [WASD], swing your sword with [J] or [Space], and press [E] near glowing things to interact.',
        'Five rune stones are scattered around the village. Answer their Python questions to earn code shards.',
        `Collect ${cp.shardsNeeded} shards and the stone gate to the north will open. The Royal Data Slime King dwells deep in the dungeon… Go!`,
      ],
      collecting: ({ cp }) => [
        `Well done! You already have ${cp.shards} / ${cp.shardsNeeded} shards.`,
        'There are 5 rune stones in the village — some by the pond and in the northeast corner are still unread.',
      ],
      ready: ({ cp }) => [
        `You have collected ${cp.shards} code shards!`,
        'Go to the stone gate in the north; it will open for you.',
        'The rune stones deep in the dungeon record the spells of lists and tuples — read them before challenging the Slime King!',
      ],
      open: [
        'The dungeon is just north. The rune stones inside teach lists, tuples and sets.',
        'The Royal Data Slime King\'s shield can only be broken by solving "data structure" puzzles.',
        'Remember: when your HP runs low, come back to the village for a breather.',
      ],
      done: [
        'Congratulations on defeating the Royal Data Slime King!',
        'The portal east of the village is open — step through into the Forest of Functions.',
        'The stone tablets there will reveal the secrets of def, parameters and return.',
      ],
    },
    victory: {
      title: '🎉 Chapter 1 Complete!',
      text: 'The Slime King dissolves into starlight and rises into the northern sky.<br />The bells of Nova ring again. Far above the Forest of Functions, another star begins to fade…',
      next: '▶ Enter Chapter 2 · Forest of Functions',
    },
  },

  2: {
    title: 'Chapter 2 · Forest of Functions',
    subtitle: 'Week 2 · Python Basics II',
    shardLabel: 'function shards',
    fieldName: 'Forest of Functions',
    lairName: 'Control Flow Cavern',
    bossName: 'Armored List Serpent',
    npcName: 'Function Tablet',
    extraGreets: (G) => {
      if (G.progress[7]?.done) {
        return ['Every rune on the tablet is lit — you have completed the entire journey.'];
      }
      if (G.progress[3]?.done) {
        return ['The Crimson Syntax Knight has fallen… the portal east leads to the Star-Chart Forge Peaks.'];
      }
      return null;
    },
    npcLines: {
      new: ({ cp }) => [
        'Traveler… I am the guiding tablet of the Forest of Functions.',
        'A "function" is a scroll of spells you can chant again and again: define it with def, pass inputs, and send treasures back with return.',
        'The glowing rune stones in the forest await you. Answer their questions to collect function shards.',
        `Collect ${cp.shardsNeeded} shards to open the northern cavern — the Astral Recurve Bow waits in its west wing!`,
      ],
      collecting: ({ cp }) => [
        `You have ${cp.shards} / ${cp.shardsNeeded} function shards. Keep going.`,
        'Look by the lake, eastern woods and southern grove for remaining rune stones.',
      ],
      ready: ({ cp }) => [
        `You have collected ${cp.shards} function shards!`,
        'The northern seal is loosening — go to the cavern gate.',
        'Find the Astral Bow inside and strike the Armored List Serpent\'s glowing tail core!',
      ],
      done: [
        'The Armored List Serpent is sealed… you mastered functions and control flow.',
        'The portal to the east now leads to the "Scientific Computing Highlands".',
      ],
    },
    victory: {
      title: '👑 Chapter 2 Complete!',
      text: 'You sealed the Armored List Serpent<br />and mastered functions, dictionaries and control flow!',
      next: '▶ Enter Chapter 3 · Scientific Computing Highlands',
    },
  },

  3: {
    title: 'Chapter 3 · Scientific Computing Highlands',
    subtitle: 'Week 3 · NumPy Scientific Computing',
    shardLabel: 'numeric shards',
    fieldName: 'Scientific Computing Highlands',
    lairName: 'Vector Spire',
    bossName: 'Crimson Syntax Knight',
    npcName: 'Science Tablet',
    extraGreets: (G) => {
      if (G.progress[7]?.done) {
        return ['The wind on the highlands still blows — and you have packed the whole course into your bag.'];
      }
      return null;
    },
    npcLines: {
      new: ({ cp }) => [
        'Traveler… welcome to the Scientific Computing Highlands, powered by NumPy.',
        'An "ndarray" transforms whole arrays in one vectorized cast — hundreds of times faster than a Python for loop.',
        'Answer the highland rune stones to collect numeric shards.',
        `Collect ${cp.shardsNeeded} shards to unlock the 6-room Vector Spire, claim the Gale Boomerang, and challenge the Crimson Syntax Knight!`,
      ],
      collecting: ({ cp }) => [
        `Collected ${cp.shards} / ${cp.shardsNeeded} numeric shards.`,
        'Tip: NumPy indexing and slicing follow the same rules as Python lists.',
      ],
      ready: ['Numeric shards collected! The seal on the Vector Spire is crumbling…'],
      done: ['The Crimson Syntax Knight has fallen! The eastern portal leads to the "Star-Chart Forge Peaks".'],
    },
    victory: {
      title: '⚡ Chapter 3 Complete!',
      text: 'You defeated the Crimson Syntax Knight —<br />the gates of NumPy, SciPy and Matplotlib now stand open!',
      next: '▶ Enter Chapter 4 · Star-Chart Forge Peaks',
    },
  },

  4: {
    title: 'Chapter 4 · Star-Chart Forge Peaks',
    subtitle: 'Week 4–5 · Astropy & Speed-Up',
    shardLabel: 'star-chart shards',
    fieldName: 'Tal-Tal Snowpeaks',
    lairName: 'FITS Forge Temple',
    bossName: 'Obsidian Forge Golem',
    npcName: 'Star-Chart Tablet',
    npcLines: {
      new: ({ cp }) => [
        'This is Tal-Tal Snowpeaks — where astronomical FITS data meets high-speed compute.',
        'Astropy governs Quantity units and SkyCoord; vectorization and numba @jit compile slow loops into blazing machine code.',
        'Remember KISS: make it right first, then make it fast.',
        `Collect ${cp.shardsNeeded} star-chart shards, claim Roc's Feather inside the FITS Forge Temple, and vault the Obsidian Forge Golem's shockwaves!`,
      ],
      collecting: ({ cp }) => [`Collected ${cp.shards} / ${cp.shardsNeeded} star-chart shards. FITS headers store coordinates and units; vectorize loops for speed.`],
      ready: ['Star-chart shards collected! The gate of the FITS Forge Temple is opening…'],
      done: ['The Obsidian Forge Golem has been purified! Head east to the "Numerical & Signal Sanctuary".'],
    },
    victory: {
      title: '🔭 Chapter 4 Complete!',
      text: 'You shattered the Obsidian Forge Golem<br />and mastered FITS, Astropy and high-speed vectorization!',
      next: '▶ Enter Chapter 5 · Numerical & Signal Sanctuary',
    },
  },

  5: {
    title: 'Chapter 5 · Numerical & Signal Sanctuary',
    subtitle: 'Week 6–7 · SciPy Numerical Methods & FFT',
    shardLabel: 'spectral shards',
    fieldName: 'Mossfall Outer Court',
    lairName: 'Mossfall Spectral Maze',
    bossName: 'Ancient Moss Guardian',
    npcName: 'Sanctuary Tablet',
    npcLines: {
      new: ({ cp }) => [
        'Welcome to the Numerical & Signal Sanctuary — where equations and frequencies resonate.',
        'scipy.integrate solves integrals and ODEs, curve_fit models starlight, and np.fft decomposes signals into frequencies.',
        'Pegasus Boots lie hidden inside the Mossfall Maze to dash across crumbling floor slabs!',
        `Collect ${cp.shardsNeeded} spectral shards and challenge the Ancient Moss Guardian.`,
      ],
      collecting: ({ cp }) => [`Collected ${cp.shards} / ${cp.shardsNeeded} spectral shards. Any signal is a superposition of sine waves via FFT.`],
      ready: ['Spectral shards collected! The Mossfall Spectral Maze awaits…'],
      done: ['The Ancient Moss Guardian bows to you! Head east to the "Dark-Halo Statistics Rim".'],
    },
    victory: {
      title: '🧮 Chapter 5 Complete!',
      text: 'You vanquished the Ancient Moss Guardian<br />and claimed integrals, ODEs, curve fitting and FFT mastery!',
      next: '▶ Enter Chapter 6 · Dark-Halo Statistics Rim',
    },
  },

  6: {
    title: 'Chapter 6 · Dark-Halo Statistics Rim',
    subtitle: 'Week 8–9 · Dark Matter Halo & Bayesian Stats',
    shardLabel: 'dark matter shards',
    fieldName: 'Deep-Space Halo',
    lairName: 'Dark-Halo Observatory',
    bossName: 'Celestial Astral Dragon',
    npcName: 'Deep-Space Tablet',
    npcLines: {
      new: ({ cp }) => [
        'Welcome to the edge of the cosmos — realm of dark matter halos and Bayesian inference.',
        'Gravity shapes NFW density profiles ρ(r) ∝ 1/[r(1+r/rs)²], while Poisson noise σ=√N, likelihood and MCMC quantify uncertainty.',
        'Interrupt the Celestial Astral Dragon\'s Starfire channel with Astral Arrows!',
        `Collect ${cp.shardsNeeded} dark matter shards and face the Celestial Astral Dragon!`,
      ],
      collecting: ({ cp }) => [`Collected ${cp.shards} / ${cp.shardsNeeded} dark matter shards. Remember: posterior ∝ prior × likelihood.`],
      ready: ['Dark matter shards collected! The Dark-Halo Observatory opens before you…'],
      done: ['The Celestial Astral Dragon is sealed! Proceed east to the Finale: "Royal Capstone Sanctum".'],
    },
    victory: {
      title: '🌌 Chapter 6 Complete!',
      text: 'You subdued the Celestial Astral Dragon and measured dark matter posteriors!<br />The final gate to the Royal Capstone Sanctum now stands open!',
      next: '▶ Enter Finale · Royal Capstone Sanctum',
    },
  },

  7: {
    title: 'Chapter 7 · Royal Capstone Sanctum',
    subtitle: 'Week 10–11 · Vibe Coding & Capstone Finale',
    shardLabel: 'trial shards',
    fieldName: 'Tri-Path Observatory',
    lairName: 'Royal Eclipse Sanctum',
    bossName: 'Eclipse Arch-Mirror Sovereign',
    npcName: 'Capstone Tablet',
    npcLines: {
      new: ({ cp }) => [
        'Welcome to the Tri-Path Observatory — the grand graduation trial of P4A@UCAS.',
        'Vibe Coding relies on small iterations, test-first anchors, and regression verification across the entire scientific workflow.',
        'Inside the Royal Eclipse Sanctum waits the Eclipse Arch-Mirror Sovereign — discern truth from hallucinated decoys!',
        `Collect ${cp.shardsNeeded} trial shards and enter the Royal Eclipse Sanctum for the final battle!`,
      ],
      collecting: ({ cp }) => [`Collected ${cp.shards} / ${cp.shardsNeeded} trial shards. AI proposes code; scientists own verification and uncertainty.`],
      ready: ['Trial shards collected! The Royal Eclipse Sanctum opens — face the Sovereign!'],
      done: ['The Eclipse Arch-Mirror Sovereign crowns you! All seven chapters and eleven course weeks are complete!'],
    },
    victory: {
      title: '🎓 ALL CHAPTERS CLEAR!',
      text: 'You defeated the Eclipse Arch-Mirror Sovereign and completed the Grand Capstone!<br />From Python basics and NumPy to dark matter halos, Bayesian stats and Vibe Coding verification —<br />you are a true Python Astronomy Hero!',
      next: 'Return to Nova Village · Free Exploration',
    },
  },
};
