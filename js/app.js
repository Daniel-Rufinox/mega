
/* MEGA ANALISADOR — APLICAÇÃO PRINCIPAL */

const MegaApp = (() => {

  const STORAGE_KEY = "mega_analisador_historico_v1";
  const GAMES_KEY = "mega_analisador_jogos_v1";

  let history = [];
  let analysis = null;
  let games = [];

  const $ = id => document.getElementById(id);

  function setStatus(message) {
    const element = $("status");
    if (element) element.textContent = message;
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (error) {
      setStatus("Não foi possível salvar o histórico local.");
    }
  }

  function saveGames() {
    localStorage.setItem(GAMES_KEY, JSON.stringify(games));
  }

  function loadLocalData() {
    try {
      history = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      games = JSON.parse(localStorage.getItem(GAMES_KEY) || "[]");

      history.sort((a, b) => a.numero - b.numero);

      if (history.length) {
        runAnalysis();
      }

      renderGames();
      renderDatabase();
    } catch (error) {
      history = [];
      games = [];
      setStatus("Erro ao carregar dados locais.");
    }
  }

  function renderDatabase() {
    const element = $("database");
    if (!element) return;

    element.textContent =
      history.length + " concursos armazenados localmente.";
  }

  function runAnalysis() {
    if (!history.length) {
      setStatus("Nenhum resultado disponível.");
      return;
    }

    try {
      analysis = MegaAnalysis.analyze(history);

      renderStatistics();
      renderFrequency();
      renderSpecial();

      setStatus("Análise concluída com sucesso.");
    } catch (error) {
      setStatus("Erro na análise: " + error.message);
    }
  }

  function renderStatistics() {
    const a = analysis;

    if ($("total")) $("total").textContent = a.totalConcursos;
    if ($("draws")) $("draws").textContent = a.totalConcursos * 6;
    if ($("hot")) $("hot").textContent =
      String(a.maisSorteadas[0].numero).padStart(2, "0");

    if ($("cold")) $("cold").textContent =
      String(a.menosSorteadas[0].numero).padStart(2, "0");

    if ($("even")) $("even").textContent =
      a.distribuicao.soma.length
        ? (Object.entries(a.distribuicao.pares).reduce(
            (total, [pares, quantidade]) =>
              total + Number(pares) * quantidade, 0
          ) / a.totalConcursos).toFixed(2)
        : "--";

    if ($("last")) $("last").textContent = a.ultimoConcurso;
  }

  function renderFrequency() {
    const element = $("frequency");
    if (!element) return;

    const sorted = [...analysis.frequencia].sort(
      (a, b) => b.total - a.total || a.numero - b.numero
    );

    element.innerHTML =
      "<table><tr><th>Dezena</th><th>Aparições</th><th>Frequência</th></tr>" +
      sorted.map(item =>
        "<tr><td>" +
        String(item.numero).padStart(2, "0") +
        "</td><td>" + item.total +
        "</td><td>" + item.percentual.toFixed(2) +
        "%</td></tr>"
      ).join("") +
      "</table>";
  }

  function renderSpecial() {
    const element = $("special");
    if (!element) return;

    const special = analysis.concursosEspeciais;

    element.innerHTML = special.length
      ? special.map(c =>
          "<div class='game'><b>Concurso " + c.numero +
          "</b> | " + (c.data || "") +
          "<div class='numbers'>" +
          c.dezenas.map(n =>
            "<div class='ball'>" +
            String(n).padStart(2, "0") +
            "</div>"
          ).join("") +
          "</div></div>"
        ).join("")
      : "Nenhum concurso especial identificado.";
  }

  function renderGames() {
    const element = $("games");
    if (!element) return;

    element.innerHTML = games.map((game, index) =>
      "<div class='game'>" +
      "<b>Jogo " + (index + 1) + "</b>" +
      "<div class='numbers'>" +
      game.numbers.map(n =>
        "<div class='ball'>" +
        String(n).padStart(2, "0") +
        "</div>"
      ).join("") +
      "</div>" +
      "<span class='small'>Soma: " + game.sum +
      " | Pares: " + game.even +
      " | Ímpares: " + game.odd +
      "</span></div>"
    ).join("");
  }

  function generateGames() {
    if (!analysis) {
      alert("Primeiro carregue e analise o histórico.");
      return;
    }

    try {
      const result = MegaGenerator.generate({
        analysis,
        quantity: Number($("quantity")?.value || 5),
        strategy: $("profile")?.value || "balanced",
        balance: true
      });

      games = result.games;
      saveGames();
      renderGames();

      setStatus(
        result.generated + " jogos gerados em " +
        result.attempts + " tentativas."
      );
    } catch (error) {
      alert("Erro ao gerar jogos: " + error.message);
    }
  }

  function exportGames() {
    if (!games.length) {
      alert("Não existem jogos para exportar.");
      return;
    }

    const content = games.map((g, i) =>
      "Jogo " + (i + 1) + ": " +
      g.numbers.map(n => String(n).padStart(2, "0")).join(" - ")
    ).join("\n");

    const blob = new Blob([content], {type: "text/plain"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "meus-jogos-mega.txt";
    link.click();

    URL.revokeObjectURL(url);
  }

  function clearGames() {
    games = [];
    saveGames();
    renderGames();
    setStatus("Jogos salvos removidos.");
  }

  async function refresh() {
    if (!window.MegaData || typeof MegaData.loadHistory !== "function") {
      setStatus("Módulo de histórico ainda não instalado.");
      return;
    }

    try {
      await MegaData.loadHistory((message, progress) => {
        setStatus(message);

        if ($("bar")) {
          $("bar").style.width = progress + "%";
        }
      });

      history = MegaData.getHistory();
      saveHistory();
      renderDatabase();
      runAnalysis();
    } catch (error) {
      setStatus("Falha na atualização: " + error.message);
    }
  }

  function init() {
    loadLocalData();

    $("load")?.addEventListener("click", refresh);
    $("quantity")?.addEventListener("change", () => {
      const value = Math.max(1, Math.min(50,
        Number($("quantity").value) || 5));
      $("quantity").value = value;
    });

    document.querySelectorAll("[data-action='analyze']")
      .forEach(el => el.addEventListener("click", runAnalysis));

    document.querySelectorAll("[data-action='generate']")
      .forEach(el => el.addEventListener("click", generateGames));

    document.querySelectorAll("[data-action='export']")
      .forEach(el => el.addEventListener("click", exportGames));

    document.querySelectorAll("[data-action='clear-games']")
      .forEach(el => el.addEventListener("click", clearGames));
  }

  return {
    init,
    refresh,
    runAnalysis,
    generateGames,
    exportGames,
    clearGames
  };

})();

window.MegaApp = MegaApp;

document.addEventListener("DOMContentLoaded", () => {
  MegaApp.init();
});
