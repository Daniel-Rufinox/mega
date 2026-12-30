
/* MEGA ANALISADOR — GERADOR DE JOGOS */

const MegaGenerator = (() => {

  const TOTAL_NUMBERS = 60;
  const GAME_SIZE = 6;

  function random() {
    return Math.random();
  }

  function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
  }

  function weightedPick(items, weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    let value = random() * total;

    for (let i = 0; i < items.length; i++) {
      value -= weights[i];

      if (value <= 0) return items[i];
    }

    return items[items.length - 1];
  }

  function buildWeights(numbers, frequency, delays, strategy) {
    return numbers.map(n => {
      const freq = frequency[n - 1]?.total || 0;
      const delay = delays[n - 1]?.concursosSemSair || 0;

      switch (strategy) {
        case "hot":
          return freq + 1;

        case "cold":
          return 1 + delay;

        case "mixed":
          return (freq + 1) * (1 + Math.sqrt(delay));

        case "balanced":
          return 1 + Math.sqrt(freq + 1);

        default:
          return 1;
      }
    });
  }

  function calculateGame(game) {
    const sorted = [...game].sort((a, b) => a - b);

    let consecutive = 0;

    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === sorted[i - 1] + 1) {
        consecutive++;
      }
    }

    return {
      numbers: sorted,
      sum: sorted.reduce((a, b) => a + b, 0),
      even: sorted.filter(n => n % 2 === 0).length,
      odd: sorted.filter(n => n % 2 !== 0).length,
      consecutive
    };
  }

  function isBalanced(game, settings) {
    const result = calculateGame(game);

    if (settings.balance) {
      if (result.even < 2 || result.even > 4) return false;
      if (result.sum < settings.minSum ||
          result.sum > settings.maxSum) return false;
      if (result.consecutive > settings.maxConsecutive) return false;
    }

    return true;
  }

  function generate(options = {}) {
    const analysis = options.analysis;

    if (!analysis || !analysis.frequencia ||
        !analysis.atrasadas) {
      throw new Error("Análise histórica não encontrada.");
    }

    const quantity = Math.max(
      1, Math.min(50, Number(options.quantity) || 5)
    );

    const strategy = options.strategy || "balanced";

    const settings = {
      balance: options.balance !== false,
      minSum: Number(options.minSum ?? 100),
      maxSum: Number(options.maxSum ?? 250),
      maxConsecutive: Number(options.maxConsecutive ?? 2)
    };

    if (settings.minSum > settings.maxSum) {
      throw new Error("Soma mínima maior que a máxima.");
    }

    const numbers = Array.from(
      { length: TOTAL_NUMBERS },
      (_, i) => i + 1
    );

    const weights = buildWeights(
      numbers,
      analysis.frequencia,
      analysis.atrasadas,
      strategy
    );

    const games = [];
    const used = new Set();
    let attempts = 0;
    const maxAttempts = quantity * 5000;

    while (games.length < quantity && attempts < maxAttempts) {
      attempts++;

      const pool = [...numbers];
      const poolWeights = [...weights];
      const game = [];

      while (game.length < GAME_SIZE) {
        const selected = weightedPick(pool, poolWeights);
        const index = pool.indexOf(selected);

        game.push(selected);
        pool.splice(index, 1);
        poolWeights.splice(index, 1);
      }

      const result = calculateGame(game);
      const key = result.numbers.join("-");

      if (used.has(key)) continue;
      if (!isBalanced(game, settings)) continue;

      used.add(key);

      games.push({
        id: games.length + 1,
        ...result,
        strategy,
        generatedAt: new Date().toISOString()
      });
    }

    return {
      games,
      requested: quantity,
      generated: games.length,
      attempts,
      strategy,
      settings
    };
  }

  function compareGames(games) {
    const count = Array(61).fill(0);

    games.forEach(game => {
      game.numbers.forEach(n => count[n]++);
    });

    return count.slice(1).map((total, i) => ({
      numero: i + 1,
      appearances: total
    })).sort((a, b) =>
      b.appearances - a.appearances || a.numero - b.numero
    );
  }

  return {
    generate,
    calculateGame,
    compareGames
  };

})();

window.MegaGenerator = MegaGenerator;
