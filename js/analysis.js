
/* MEGA ANALISADOR — MOTOR ESTATÍSTICO */

const MegaAnalysis = (() => {

  function validateHistory(history) {
    return (history || [])
      .filter(c =>
        Array.isArray(c.dezenas) &&
        c.dezenas.length === 6 &&
        c.dezenas.every(n =>
          Number.isInteger(n) && n >= 1 && n <= 60
        ) &&
        new Set(c.dezenas).size === 6
      )
      .sort((a, b) => a.numero - b.numero);
  }

  function frequency(history) {
    const counts = Array(61).fill(0);

    history.forEach(c => {
      c.dezenas.forEach(n => counts[n]++);
    });

    return counts.slice(1).map((total, i) => ({
      numero: i + 1,
      total,
      percentual: history.length
        ? total / history.length * 100
        : 0
    }));
  }

  function delays(history) {
    const lastSeen = Array(61).fill(-1);
    const latest = history.length - 1;

    history.forEach((c, index) => {
      c.dezenas.forEach(n => {
        lastSeen[n] = index;
      });
    });

    return Array.from({ length: 60 }, (_, i) => ({
      numero: i + 1,
      concursosSemSair: lastSeen[i + 1] === -1
        ? history.length
        : latest - lastSeen[i + 1]
    }));
  }

  function distribution(history) {
    const result = {
      pares: {},
      soma: [],
      consecutivos: {},
      faixas: {
        "01-10": 0,
        "11-20": 0,
        "21-30": 0,
        "31-40": 0,
        "41-50": 0,
        "51-60": 0
      }
    };

    history.forEach(c => {
      const evens = c.dezenas.filter(
        n => n % 2 === 0
      ).length;

      result.pares[evens] =
        (result.pares[evens] || 0) + 1;

      result.soma.push(
        c.dezenas.reduce((a, b) => a + b, 0)
      );

      const sorted = [...c.dezenas].sort(
        (a, b) => a - b
      );

      let consecutive = 0;

      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i] === sorted[i - 1] + 1) {
          consecutive++;
        }
      }

      result.consecutivos[consecutive] =
        (result.consecutivos[consecutive] || 0) + 1;

      c.dezenas.forEach(n => {
        const faixa = Math.ceil(n / 10) * 10;

        const key =
          String(faixa - 9).padStart(2, "0") +
          "-" +
          String(faixa).padStart(2, "0");

        result.faixas[key]++;
      });
    });

    return result;
  }

  function analyze(history) {
    const data = validateHistory(history);

    if (!data.length) {
      throw new Error("Histórico sem concursos válidos.");
    }

    const freq = frequency(data);
    const delay = delays(data);
    const dist = distribution(data);

    const sortedFrequency = [...freq].sort(
      (a, b) => b.total - a.total ||
        a.numero - b.numero
    );

    const sortedDelay = [...delay].sort(
      (a, b) =>
        b.concursosSemSair - a.concursosSemSair ||
        a.numero - b.numero
    );

    const average =
      dist.soma.reduce((a, b) => a + b, 0) /
      dist.soma.length;

    return {
      totalConcursos: data.length,

      primeiroConcurso: data[0].numero,
      ultimoConcurso: data[data.length - 1].numero,

      frequencia: freq,
      atrasos: delay,

      maisSorteadas: sortedFrequency.slice(0, 10),

      menosSorteadas: sortedFrequency
        .slice(-10)
        .reverse(),

      atrasadas: sortedDelay.slice(0, 10),

      distribuicao: dist,

      somaMedia: Number(average.toFixed(2)),

      concursosEspeciais: data.filter(
        c => c.especial
      )
    };
  }

  function compareGame(game, history) {
    const selected = [...new Set(game)];

    if (
      selected.length !== 6 ||
      selected.some(n =>
        !Number.isInteger(n) || n < 1 || n > 60
      )
    ) {
      throw new Error("Jogo inválido.");
    }

    const data = validateHistory(history);

    const freq = frequency(data);
    const delay = delays(data);

    const sum = selected.reduce((a, b) => a + b, 0);

    return {
      dezenas: selected.sort((a, b) => a - b),

      soma: sum,

      pares: selected.filter(n => n % 2 === 0).length,

      impares: selected.filter(n => n % 2 !== 0).length,

      frequenciaHistorica: selected.map(
        n => freq[n - 1]
      ),

      atrasos: selected.map(
        n => delay[n - 1]
      ),

      consecutivos: selected.filter((n, i) =>
        i > 0 && n === selected[i - 1] + 1
      ).length
    };
  }

  return {
    analyze,
    frequency,
    delays,
    distribution,
    compareGame
  };

})();

window.MegaAnalysis = MegaAnalysis;
