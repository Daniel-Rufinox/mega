
/* MEGA ANALISADOR — GERADOR ESTATÍSTICO DE JOGOS */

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

  function normalize(values) {
    const max = Math.max(...values, 1);
    const min = Math.min(...values);

    if (max === min) return values.map(() => 50);

    return values.map(value =>
      ((value - min) / (max - min)) * 100
    );
  }

  function getHistoricalScores(analysis) {
    const frequency = analysis.frequencia || [];
    const delays = analysis.atrasos || analysis.atrasadas || [];
    const recent = analysis.frequenciaRecente || [];

    const freqValues = Array.from({ length: 60 }, (_, i) =>
      Number(frequency[i]?.total || 0)
    );

    const delayValues = Array.from({ length: 60 }, (_, i) =>
      Number(
        delays[i]?.concursosSemSair ??
        delays[i]?.atraso ??
        0
      )
    );

    const recentValues = Array.from({ length: 60 }, (_, i) =>
      Number(
        recent[i]?.total ??
        recent[i]?.frequencia ??
        0
      )
    );

    const freqScore = normalize(freqValues);
    const delayScore = normalize(delayValues);
    const recentScore = normalize(recentValues);

    return Array.from({ length: 60 }, (_, i) => {

      const score =
        freqScore[i] * 0.35 +
        recentScore[i] * 0.30 +
        delayScore[i] * 0.15 +
        50 * 0.20;

      return {
        numero: i + 1,
        frequencia: freqValues[i],
        frequenciaRecente: recentValues[i],
        atraso: delayValues[i],
        pontuacao: Number(score.toFixed(2))
      };
    });
  }

  function buildWeights(scores, strategy) {

    return scores.map(item => {

      const score = item.pontuacao;

      switch (strategy) {

        case "hot":
          return item.frequencia + 1;

        case "cold":
          return item.atraso + 1;

        case "mixed":
          return score + 1;

        case "balanced":
          return 1 + Math.sqrt(score + 1);

        case "random":
          return 1;

        default:
          return score + 1;
      }
    });
  }

  function weightedPick(items, weights) {

    const total = weights.reduce((a, b) => a + b, 0);

    if (total <= 0) {
      return items[Math.floor(random() * items.length)];
    }

    let value = random() * total;

    for (let i = 0; i < items.length; i++) {

      value -= weights[i];

      if (value <= 0) return items[i];
    }

    return items[items.length - 1];
  }

  function calculateGame(game, scores = []) {

    const sorted = [...game].sort((a, b) => a - b);

    let consecutive = 0;

    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === sorted[i - 1] + 1) {
        consecutive++;
      }
    }

    const even = sorted.filter(n => n % 2 === 0).length;
    const odd = GAME_SIZE - even;

    const sum = sorted.reduce((a, b) => a + b, 0);

    const gameScores = sorted.map(number =>
      scores[number - 1]?.pontuacao || 0
    );

    const historicalScore = gameScores.length
      ? gameScores.reduce((a, b) => a + b, 0) / GAME_SIZE
      : 0;

    return {
      numbers: sorted,
      sum,
      even,
      odd,
      consecutive,
      historicalScore: Number(historicalScore.toFixed(2))
    };
  }

  function isBalanced(game, settings) {

    const result = calculateGame(game);

    if (!settings.balance) return true;

    if (result.even < 2 || result.even > 4) return false;

    if (
      result.sum < settings.minSum ||
      result.sum > settings.maxSum
    ) return false;

    if (result.consecutive > settings.maxConsecutive) return false;

    return true;
  }

  function generate(options = {}) {

    const analysis = options.analysis;

    if (
      !analysis ||
      !analysis.frequencia ||
      (!analysis.atrasos && !analysis.atrasadas)
    ) {
      throw new Error("Análise histórica não encontrada.");
    }

    const quantity = Math.max(
      1,
      Math.min(50, Number(options.quantity) || 5)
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

    const scores = getHistoricalScores(analysis);

    const numbers = Array.from(
      { length: TOTAL_NUMBERS },
      (_, i) => i + 1
    );

    const weights = buildWeights(scores, strategy);

    const games = [];
    const used = new Set();

    let attempts = 0;

    const maxAttempts = quantity * 10000;

    while (
      games.length < quantity &&
      attempts < maxAttempts
    ) {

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

      const result = calculateGame(game, scores);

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

    games.sort((a, b) =>
      b.historicalScore - a.historicalScore
    );

    games.forEach((game, index) => {
      game.rank = index + 1;
    });

    return {
      games,
      requested: quantity,
      generated: games.length,
      attempts,
      strategy,
      settings,
      numberScores: scores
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
      b.appearances - a.appearances ||
      a.numero - b.numero
    );
  }

  return {
    generate,
    calculateGame,
    compareGames,
    getHistoricalScores
  };

})();

window.MegaGenerator = MegaGenerator;
