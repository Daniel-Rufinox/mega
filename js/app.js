
/* MEGA ANALISADOR — APLICAÇÃO PRINCIPAL */

const MegaApp = (() => {

  const STORAGE_KEY = "mega_analisador_historico_v1";
  const GAMES_KEY = "mega_analisador_jogos_v1";

  let history = [];
  let analysis = null;
  let games = [];
  let selectedNumbers = [];

  const $ = id => document.getElementById(id);

  function setStatus(message) {
    if ($("status")) $("status").textContent = message;
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (error) {
      setStatus("Não foi possível salvar o histórico.");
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

      if (history.length) runAnalysis();

      renderGames();
      renderDatabase();

    } catch (error) {
      history = [];
      games = [];
      setStatus("Erro ao carregar dados locais.");
    }
  }

  function renderDatabase() {
    if ($("database")) {
      $("database").textContent =
        history.length + " concursos armazenados localmente.";
    }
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
      renderDelay();
      renderSpecial();
      renderNumberSelector();
      renderSelection();

      setStatus("Análise concluída com sucesso.");

    } catch (error) {
      setStatus("Erro na análise: " + error.message);
    }
  }

  function renderStatistics() {
    const a = analysis;

    if ($("total")) $("total").textContent = a.totalConcursos;
    if ($("draws")) $("draws").textContent = a.totalConcursos * 6;

    if ($("hot")) {
      $("hot").textContent =
        String(a.maisSorteadas[0].numero).padStart(2, "0");
    }

    if ($("cold")) {
      $("cold").textContent =
        String(a.menosSorteadas[0].numero).padStart(2, "0");
    }

    if ($("even")) {
      const totalPairs = Object.entries(a.distribuicao.pares)
        .reduce((total, [pares, quantidade]) =>
          total + Number(pares) * quantidade, 0);

      $("even").textContent =
        (totalPairs / a.totalConcursos).toFixed(2);
    }

    if ($("last")) {
      $("last").textContent = a.ultimoConcurso;
    }
  }

  function renderFrequency() {
    const element = $("frequency");
    if (!element) return;

    const sorted = [...analysis.frequencia].sort(
      (a, b) => b.total - a.total || a.numero - b.numero
    );

    element.innerHTML =
      "<table><tr><th>Posição</th><th>Dezena</th><th>Aparições</th><th>Frequência</th></tr>" +
      sorted.map((item, index) =>
        "<tr><td>" + (index + 1) + "</td>" +
        "<td><b>" + String(item.numero).padStart(2, "0") + "</b></td>" +
        "<td>" + item.total + "</td>" +
        "<td>" + item.percentual.toFixed(2) + "%</td></tr>"
      ).join("") +
      "</table>";
  }

  function renderDelay() {
    const element = $("delay");
    if (!element) return;

    const sorted = [...analysis.atrasos].sort(
      (a, b) =>
        b.concursosSemSair - a.concursosSemSair ||
        a.numero - b.numero
    );

    element.innerHTML =
      "<table><tr><th>Posição</th><th>Dezena</th><th>Concursos sem sair</th></tr>" +
      sorted.map((item, index) =>
        "<tr><td>" + (index + 1) + "</td>" +
        "<td><b>" + String(item.numero).padStart(2, "0") + "</b></td>" +
        "<td>" + item.concursosSemSair + "</td></tr>"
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

  /* SELEÇÃO MANUAL */

  function renderNumberSelector() {
    const element = $("numberSelector");
    if (!element) return;

    element.innerHTML = Array.from({length: 60}, (_, i) => {
      const number = i + 1;
      const active = selectedNumbers.includes(number);

      return "<button type='button' class='number-option " +
        (active ? "selected" : "") +
        "' data-number='" + number + "'>" +
        String(number).padStart(2, "0") +
        "</button>";
    }).join("");
  }

  function renderSelection() {
    if ($("selectedCount")) {
      $("selectedCount").textContent =
        selectedNumbers.length + "/6";
    }

    if ($("selectedNumbers")) {
      $("selectedNumbers").innerHTML = selectedNumbers
        .slice()
        .sort((a, b) => a - b)
        .map(n =>
          "<div class='ball'>" +
          String(n).padStart(2, "0") +
          "</div>"
        ).join("");
    }

    if ($("selectionResult") && selectedNumbers.length < 6) {
      $("selectionResult").textContent =
        "Selecione mais " + (6 - selectedNumbers.length) +
        " dezena(s) para completar o jogo.";
    }

    const button = $("analyzeSelection");

    if (button) {
      button.disabled = selectedNumbers.length !== 6;
    }

    renderNumberSelector();
  }

  function toggleNumber(number) {
    if (!Number.isInteger(number) || number < 1 || number > 60) {
      return;
    }

    if (selectedNumbers.includes(number)) {
      selectedNumbers = selectedNumbers.filter(n => n !== number);

    } else {
      if (selectedNumbers.length >= 6) {
        setStatus("Você já selecionou seis dezenas.");
        return;
      }

      selectedNumbers.push(number);
    }

    renderSelection();
  }

  function clearSelection() {
    selectedNumbers = [];

    if ($("selectionAnalysis")) {
      $("selectionAnalysis").innerHTML = "";
    }

    renderSelection();
  }

  function analyzeSelection() {
    if (!analysis || !history.length) {
      alert("Primeiro carregue e analise o histórico.");
      return;
    }

    if (selectedNumbers.length !== 6) {
      alert("Selecione exatamente seis dezenas.");
      return;
    }

    try {
      const result = MegaAnalysis.compareGame(
        selectedNumbers,
        history
      );

      const element = $("selectionAnalysis");
      if (!element) return;

      const frequencyRows = result.frequenciaHistorica
        .map((item, i) =>
          "<tr><td>" +
          String(item.numero).padStart(2, "0") +
          "</td><td>" + item.total +
          "</td><td>" + item.percentual.toFixed(2) +
          "%</td><td>" +
          result.atrasos[i].concursosSemSair +
          "</td></tr>"
        ).join("");

      element.innerHTML =
        "<div class='card'>" +
        "<h2>Resultado da seleção</h2>" +
        "<div class='grid'>" +
        "<div class='stat'>Soma<strong>" + result.soma + "</strong></div>" +
        "<div class='stat'>Pares<strong>" + result.pares + "</strong></div>" +
        "<div class='stat'>Ímpares<strong>" + result.impares + "</strong></div>" +
        "<div class='stat'>Consecutivos<strong>" + result.consecutivos + "</strong></div>" +
        "</div>" +
        "<h2>Histórico de cada dezena</h2>" +
        "<div class='table-wrap'><table>" +
        "<tr><th>Dezena</th><th>Aparições</th><th>Frequência</th><th>Atraso</th></tr>" +
        frequencyRows +
        "</table></div>" +
        "<p class='small'>Os indicadores descrevem o histórico. Não representam previsão ou garantia de resultado.</p>" +
        "</div>";

      if ($("selectionResult")) {
        $("selectionResult").textContent =
          "Análise concluída com sucesso.";
      }

    } catch (error) {
      alert("Erro na seleção: " + error.message);
    }
  }

  /* JOGOS */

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

  /* ATUALIZAÇÃO DO HISTÓRICO */

  async function refresh() {
    if (!window.MegaData ||
        typeof MegaData.loadHistory !== "function") {
      setStatus("Módulo de histórico não encontrado.");
      return;
    }

    try {
      const result = await MegaData.loadHistory((message, progress) => {
        setStatus(message);

        if ($("bar")) {
          $("bar").style.width = progress + "%";
        }
      });

      history = result.history || MegaData.getHistory();

      saveHistory();
      renderDatabase();
      runAnalysis();

    } catch (error) {
      setStatus("Falha na atualização: " + error.message);
    }
  }

  function init() {
    loadLocalData();

    $("numberSelector")?.addEventListener("click", event => {
      const button = event.target.closest("[data-number]");
      if (!button) return;

      toggleNumber(Number(button.dataset.number));
    });

    $("analyzeSelection")?.addEventListener(
      "click",
      analyzeSelection
    );

    $("clearSelection")?.addEventListener(
      "click",
      clearSelection
    );

    $("load")?.addEventListener("click", refresh);

    $("quantity")?.addEventListener("change", () => {
      const value = Math.max(
        1,
        Math.min(50, Number($("quantity").value) || 5)
      );

      $("quantity").value = value;
    });
  }

  return {
    init,
    refresh,
    runAnalysis,
    generateGames,
    exportGames,
    clearGames,
    analyzeSelection,
    clearSelection
  };

})();

window.MegaApp = MegaApp;

document.addEventListener("DOMContentLoaded", () => {
  MegaApp.init();
});
