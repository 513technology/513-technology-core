let latestResult = null;
let historyItems = JSON.parse(localStorage.getItem("captionHistory")) || [];

const imageInput = document.getElementById("image");
const dropZone = document.getElementById("dropZone");
const imagePreview = document.getElementById("imagePreview");
const imagePreviewWrap = document.getElementById("imagePreviewWrap");

setupImageUpload();
renderHistory();

function setupImageUpload() {
  if (!dropZone || !imageInput) return;

  dropZone.addEventListener("click", () => {
    imageInput.click();
  });

  imageInput.addEventListener("change", () => {
    handleSelectedFile(imageInput.files[0]);
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragover");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");

    const file = e.dataTransfer.files[0];
    if (file) {
      const dt = new DataTransfer();
      dt.items.add(file);
      imageInput.files = dt.files;
      handleSelectedFile(file);
    }
  });
}

function handleSelectedFile(file) {
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Please upload an image file.");
    return;
  }

  const reader = new FileReader();
  reader.onload = function (e) {
    imagePreview.src = e.target.result;
    imagePreviewWrap.classList.remove("hidden");
  };
  reader.readAsDataURL(file);
}

function removeImage() {
  imageInput.value = "";
  imagePreview.src = "";
  imagePreviewWrap.classList.add("hidden");
}

async function generateContent(forceImageOnly = false) {
  const prompt = document.getElementById("prompt").value.trim();
  const platform = document.getElementById("platform").value;
  const brand = document.getElementById("brand").value;
  const tone = document.getElementById("tone").value;
  const location = document.getElementById("location").value.trim();
  const shortCaption = document.getElementById("short_caption").checked;
  const imageFile = imageInput.files[0];
  const status = document.getElementById("status");
  const results = document.getElementById("results");

  const finalPrompt = forceImageOnly
    ? "Generate premium travel content using only the uploaded image."
    : prompt;

  if (!finalPrompt && !imageFile) {
    alert("Enter a prompt or upload an image first.");
    return;
  }

  if (forceImageOnly && !imageFile) {
    alert("Please upload an image first.");
    return;
  }

  status.textContent = "Generating...";
  results.innerHTML = `<div class="empty">Generating premium output...</div>`;

  try {
    const formData = new FormData();
    formData.append("prompt", finalPrompt || "");
    formData.append("platform", platform);
    formData.append("brand", brand);
    formData.append("tone", tone);
    formData.append("location", location);
    formData.append("short_caption", shortCaption);

    if (imageFile) {
      formData.append("image", imageFile);
    }

    const response = await fetch("http://127.0.0.1:8000/generate", {
      method: "POST",
      body: formData
    });

    const data = await response.json();
    latestResult = data;

    saveToHistory({
      prompt: finalPrompt || "[Image only]",
      platform,
      brand,
      tone,
      location,
      result: data,
      createdAt: new Date().toLocaleString()
    });

    renderResults(data);
    status.textContent = "Generated";
  } catch (error) {
    console.error(error);
    status.textContent = "Error";
    results.innerHTML = `<div class="empty">Could not connect to backend.</div>`;
  }
}

function generateFromImageOnly() {
  generateContent(true);
}

function renderResults(data) {
  const results = document.getElementById("results");
  const hashtags = Array.isArray(data.hashtags) ? data.hashtags : [];

  results.innerHTML = `
    <div class="card">
      <h4>Hook</h4>
      <div>${escapeHtml(data.hook || "")}</div>
    </div>

    <div class="card">
      <h4>Caption</h4>
      <div>${escapeHtml(data.caption || "")}</div>
    </div>

    <div class="card">
      <h4>Hashtags</h4>
      <div>
        ${
          hashtags.length
            ? hashtags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join("")
            : "No hashtags returned."
        }
      </div>
    </div>

    <div class="card">
      <h4>CTA</h4>
      <div>${escapeHtml(data.cta || "")}</div>
    </div>
  `;
}

function copyAll() {
  if (!latestResult) {
    alert("Nothing to copy yet.");
    return;
  }

  const text = `Hook:
${latestResult.hook || ""}

Caption:
${latestResult.caption || ""}

Hashtags:
${Array.isArray(latestResult.hashtags) ? latestResult.hashtags.join(" ") : ""}

CTA:
${latestResult.cta || ""}`;

  navigator.clipboard.writeText(text);
  alert("Full output copied.");
}

function saveToHistory(item) {
  historyItems.unshift(item);
  historyItems = historyItems.slice(0, 15);
  localStorage.setItem("captionHistory", JSON.stringify(historyItems));
  renderHistory();
}

function renderHistory() {
  const historyList = document.getElementById("historyList");
  if (!historyList) return;

  if (historyItems.length === 0) {
    historyList.innerHTML = `<div class="empty">No history yet.</div>`;
    return;
  }

  historyList.innerHTML = historyItems
    .map((item, index) => {
      return `
        <div class="history-item" onclick="loadHistoryItem(${index})">
          <strong>${escapeHtml(item.brand)}</strong> • ${escapeHtml(item.platform)}<br>
          <small>${escapeHtml(item.prompt.slice(0, 80))}${item.prompt.length > 80 ? "..." : ""}</small><br>
          <small>${escapeHtml(item.createdAt)}</small>
        </div>
      `;
    })
    .join("");
}

function loadHistoryItem(index) {
  const item = historyItems[index];
  if (!item) return;

  document.getElementById("prompt").value = item.prompt === "[Image only]" ? "" : item.prompt;
  document.getElementById("platform").value = item.platform || "Instagram";
  document.getElementById("brand").value = item.brand || "513Travel";
  document.getElementById("tone").value = item.tone || "Luxury";
  document.getElementById("location").value = item.location || "";

  latestResult = item.result;
  renderResults(item.result);
  document.getElementById("status").textContent = "Loaded from History";
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}