
/* MEGA ANALISADOR — BANCO DE DADOS */

const MegaData = (() => {

  const API_URL =
    "https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena";

  const STORAGE_KEY = "mega_analisador_historico_v1";

  let history = [];

  function report(callback, message, progress = 0) {
    if (typeof callback === "function") {
      callback(message, progress);
    }
  }

  // Aceita tanto os dados originais da CAIXA
  // quanto os dados que já foram salvos no navegador.
  function normalizeContest(data) {
    if (!data) return null;

    const lista = data.listaDezenas || data.dezenas;

    if (!Array.isArray(lista)) return null;

    const dezenas = lista.map(Number);

    if (
      dezenas.length !== 6 ||
      dezenas.some(n => !Number.isInteger(n) || n < 1 || n > 60) ||
      new Set(dezenas).size !== 6
    ) {
      return null;
    }

    const numero = Number(data.numero);

    if (!Number.isInteger(numero) || numero < 1) {
      return null;
    }

    return {
      numero,
      data: data.dataApuracao || data.data || "",
      dezenas: dezenas.sort((a, b) => a - b),
      especial:
        Number(data.indicadorConcursoEspecial) === 1 ||
        data.especial === true
    };
  }

  async function fetchContest(id) {

    // Último concurso: /megasena
    // Concurso específico: /megasena/1234
    const url = id === "ultimo"
      ? API_URL
      : API_URL + "/" + id;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json, text/plain, */*"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Erro HTTP " + response.status);
    }

    const data = await response.json();
    const contest = normalizeContest(data);

    if (!contest) {
      throw new Error("Resposta inválida da CAIXA.");
    }

    if (
      id !== "ultimo" &&
      contest.numero !== Number(id)
    ) {
      throw new Error("Número de concurso divergente.");
    }

    return contest;
  }

  function loadLocal() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
      );

      history = Array.isArray(saved)
        ? saved.map(normalizeContest).filter(Boolean)
        : [];

      history.sort((a, b) => a.numero - b.numero);

    } catch (error) {
      history = [];
    }

    return history;
  }

  function saveLocal() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(history)
      );
      return true;

    } catch (error) {
      throw new Error(
        "Não foi possível salvar o histórico no navegador."
      );
    }
  }

  async function loadHistory(callback) {

    loadLocal();

    report(
      callback,
      "Consultando último concurso da CAIXA...",
      0
    );

    // Consulta correta do último concurso.
    const latest = await fetchContest("ultimo");

    const contests = new Map(
      history.map(c => [c.numero, c])
    );

    contests.set(latest.numero, latest);

    const missing = [];

    for (let n = 1; n <= latest.numero; n++) {
      if (!contests.has(n)) {
        missing.push(n);
      }
    }

    const batchSize = 4;

    let completed = 0;
    let errors = 0;

    for (
      let i = 0;
      i < missing.length;
      i += batchSize
    ) {

      const batch = missing.slice(i, i + batchSize);

      const results = await Promise.all(
        batch.map(async n => {
          try {
            return await fetchContest(n);
          } catch (error) {
            errors++;
            return null;
          }
        })
      );

      results.forEach(contest => {
        if (contest) {
          contests.set(contest.numero, contest);
        }
      });

      completed += batch.length;

      history = Array.from(contests.values())
        .sort((a, b) => a.numero - b.numero);

      saveLocal();

      const progress = missing.length
        ? Math.round(
            completed / missing.length * 100
          )
        : 100;

      report(
        callback,
        "Consultando concursos: " +
        completed + "/" + missing.length +
        " | Encontrados: " + history.length +
        " | Falhas: " + errors,
        progress
      );

      if (i + batchSize < missing.length) {
        await new Promise(resolve =>
          setTimeout(resolve, 250)
        );
      }
    }

    history = Array.from(contests.values())
      .sort((a, b) => a.numero - b.numero);

    saveLocal();

    const message = errors > 0
      ? "Histórico parcialmente atualizado: " +
        history.length + " concursos. Falhas: " + errors
      : "Histórico atualizado: " +
        history.length + " concursos.";

    report(callback, message, 100);

    return {
      history: getHistory(),
      latest: latest.numero,
      errors,
      success: errors === 0
    };
  }

  function getHistory() {
    return history.map(c => ({
      ...c,
      dezenas: [...c.dezenas]
    }));
  }

  function getLatest() {
    return history.length
      ? history[history.length - 1]
      : null;
  }

  function getSpecialContests() {
    return history.filter(c => c.especial);
  }

  function clearHistory() {
    history = [];

    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error(error);
    }
  }

  loadLocal();

  return {
    loadHistory,
    getHistory,
    getLatest,
    getSpecialContests,
    clearHistory
  };

})();

window.MegaData = MegaData;
