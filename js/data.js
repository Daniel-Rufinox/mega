
/* MEGA ANALISADOR — BANCO DE DADOS
   Fonte de dados: Resultado Mega
   https://resultadomega.com.br/api/
*/

const MegaData = (() => {

  const API_HISTORY =
    "https://resultadomega.com.br/api/concursos.json";

  const API_LATEST =
    "https://resultadomega.com.br/api/ultimo.json";

  const STORAGE_KEY =
    "mega_analisador_historico_v1";

  let history = [];

  function report(callback, message, progress = 0) {
    if (typeof callback === "function") {
      callback(message, progress);
    }
  }

  function normalizeContest(data) {
    if (!data) return null;

    let numero;
    let dataApuracao;
    let listaDezenas;
    let especial = false;

    // Formato compacto do histórico:
    // [concurso, "AAAA-MM-DD", [dezenas]]
    if (Array.isArray(data)) {
      numero = Number(data[0]);
      dataApuracao = data[1] || "";
      listaDezenas = data[2];

    } else {
      numero = Number(data.numero || data.concurso);

      dataApuracao =
        data.dataApuracao ||
        data.data ||
        "";

      listaDezenas =
        data.listaDezenas ||
        data.dezenas;

      especial =
        data.especial === true ||
        Number(data.indicadorConcursoEspecial) === 1;
    }

    if (!Array.isArray(listaDezenas)) {
      return null;
    }

    const dezenas = listaDezenas.map(Number);

    if (
      !Number.isInteger(numero) ||
      numero < 1 ||
      dezenas.length !== 6 ||
      dezenas.some(n =>
        !Number.isInteger(n) || n < 1 || n > 60
      ) ||
      new Set(dezenas).size !== 6
    ) {
      return null;
    }

    // A Mega da Virada é identificada pela data de 31/12.
    if (String(dataApuracao).endsWith("-12-31")) {
      especial = true;
    }

    return {
      numero,
      data: dataApuracao,
      dezenas: dezenas.sort((a, b) => a - b),
      especial
    };
  }

  async function requestJSON(url) {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Erro HTTP " + response.status);
    }

    return await response.json();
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
        "Não foi possível salvar os resultados no navegador."
      );
    }
  }

  async function loadHistory(callback) {

    loadLocal();

    report(
      callback,
      "Baixando histórico completo...",
      5
    );

    try {

      // Busca o histórico inteiro em uma única requisição.
      const rawHistory = await requestJSON(API_HISTORY);

      if (!Array.isArray(rawHistory)) {
        throw new Error("Formato do histórico inválido.");
      }

      report(
        callback,
        "Organizando os resultados...",
        55
      );

      const contests = new Map();

      rawHistory.forEach(item => {
        const contest = normalizeContest(item);

        if (contest) {
          contests.set(contest.numero, contest);
        }
      });

      if (contests.size === 0) {
        throw new Error("Nenhum concurso válido encontrado.");
      }

      // Atualiza o último concurso com os dados completos.
      try {
        const latestData = await requestJSON(API_LATEST);

        const latest = normalizeContest(latestData);

        if (latest) {
          contests.set(latest.numero, latest);
        }

      } catch (error) {
        console.warn(
          "Não foi possível consultar o último concurso:",
          error
        );
      }

      history = Array.from(contests.values())
        .sort((a, b) => a.numero - b.numero);

      saveLocal();

      const latest = getLatest();

      report(
        callback,
        "Histórico atualizado: " +
        history.length +
        " concursos. Último: " +
        latest.numero,
        100
      );

      return {
        history: getHistory(),
        latest: latest.numero,
        errors: 0,
        success: true
      };

    } catch (error) {

      console.error("Erro ao atualizar histórico:", error);

      // Preserva os dados anteriores.
      loadLocal();

      report(
        callback,
        "Falha na atualização: " + error.message,
        0
      );

      return {
        history: getHistory(),
        latest: getLatest()?.numero || 0,
        errors: 1,
        success: false
      };
    }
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
