const form = document.getElementById('searchForm');
const input = document.getElementById('referenceInput');
const feedback = document.getElementById('feedback');
const resultSection = document.getElementById('resultSection');
const referenceTitle = document.getElementById('referenceTitle');
const languageChip = document.getElementById('languageChip');
const sourceChip = document.getElementById('sourceChip');
const cacheChip = document.getElementById('cacheChip');
const tabOriginal = document.getElementById('tab-original');
const tabLiteral = document.getElementById('tab-literal');
const tabAnalysis = document.getElementById('tab-analysis');
const historyList = document.getElementById('historyList');
const shareBtn = document.getElementById('shareBtn');
const themeToggle = document.getElementById('themeToggle');

let currentReference = null;

function setFeedback(message, isError = false) {
  feedback.textContent = message;
  feedback.style.color = isError ? '#d94f4f' : '';
}

function renderAnalysisRows(rows) {
  const html = rows
    .map(
      (row) => `
      <tr>
        <td><span class="word" title="${row.semantic}">${row.word}</span></td>
        <td>${row.transliteration}</td>
        <td>${row.pos}</td>
        <td>${row.literal}</td>
        <td>${row.semantic}</td>
      </tr>`
    )
    .join('');

  return `<div style="overflow:auto"><table>
    <thead><tr><th>Palavra</th><th>Transliteração</th><th>Classe gramatical</th><th>Significado literal</th><th>Contexto semântico</th></tr></thead>
    <tbody>${html}</tbody>
  </table></div>`;
}

async function loadHistory() {
  const res = await fetch('/api/history');
  const data = await res.json();

  historyList.innerHTML = data.items.length
    ? data.items
        .map(
          (item) =>
            `<li><button type="button" class="history-ref" data-ref="${item.reference}">${item.reference}</button> <small>(${new Date(item.searchedAt).toLocaleString()})</small></li>`
        )
        .join('')
    : '<li>Nenhuma pesquisa ainda.</li>';

  document.querySelectorAll('.history-ref').forEach((button) => {
    button.addEventListener('click', () => {
      input.value = button.dataset.ref;
      form.requestSubmit();
    });
  });
}

async function searchReference(reference) {
  setFeedback('Consultando base textual...');

  const res = await fetch(`/api/verse?reference=${encodeURIComponent(reference)}`);
  const data = await res.json();

  if (!res.ok) {
    resultSection.classList.add('hidden');
    setFeedback(data.error || 'Erro ao consultar referência.', true);
    return;
  }

  currentReference = data.reference;
  referenceTitle.textContent = data.reference;
  languageChip.textContent = `Idioma: ${data.detectedLanguage}`;
  sourceChip.textContent = data.source;
  cacheChip.textContent = `Cache: ${data.cache}`;

  tabOriginal.innerHTML = `<p style="font-size:1.25rem">${data.originalText
    .split(' ')
    .map((token) => `<span class="word">${token}</span>`)
    .join(' ')}</p>`;

  tabLiteral.innerHTML = `<p>${data.literalTranslation}</p>`;
  tabAnalysis.innerHTML = renderAnalysisRows(data.linguisticAnalysis);

  resultSection.classList.remove('hidden');
  setFeedback('Pesquisa concluída com sucesso.');
  loadHistory();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  searchReference(input.value);
});

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((item) => item.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((panel) => panel.classList.remove('active'));

    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
  });
});

shareBtn.addEventListener('click', async () => {
  if (!currentReference) return;
  const res = await fetch(`/api/share?reference=${encodeURIComponent(currentReference)}`);
  const data = await res.json();
  await navigator.clipboard.writeText(data.shareUrl);
  setFeedback('Link de compartilhamento copiado para a área de transferência.');
});

themeToggle.addEventListener('click', () => {
  const html = document.documentElement;
  const nextTheme = html.dataset.theme === 'dark' ? 'light' : 'dark';
  html.dataset.theme = nextTheme;
  themeToggle.textContent = nextTheme === 'dark' ? '☀️' : '🌙';
});

(function bootstrap() {
  const url = new URL(window.location.href);
  const preloadedReference = url.searchParams.get('ref');
  if (preloadedReference) {
    input.value = preloadedReference;
    searchReference(preloadedReference);
  }
  loadHistory();
})();
