(function () {
  "use strict";

  const defaultData = window.SQL_NOTEBOOK_DATA;
  const STORAGE_KEY = "sql-notebook-data-v1";

  function cloneData(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function loadData() {
    try {
      const savedData = window.localStorage.getItem(STORAGE_KEY);
      if (savedData) {
        const parsedData = JSON.parse(savedData);
        if (parsedData && Array.isArray(parsedData.categories)) {
          return parsedData;
        }
      }
    } catch (error) {
      // Fall back to the bundled data when local storage is unavailable.
    }

    return cloneData(defaultData);
  }

  let data = loadData();

  if (!data || !Array.isArray(data.categories)) {
    document.getElementById("question-list-inner").innerHTML =
      '<p class="empty-state">题库数据加载失败，请检查 questions.js。</p>';
    return;
  }

  const state = {
    categoryId: "retention",
    activeLevel: "all",
    searchQuery: "",
    editingQuestionId: null,
    editingCategoryId: null,
    editingQuestionImage: "",
  };

  const levelOrder = ["基础", "进阶", "挑战"];

  const elements = {
    typeNav: document.getElementById("type-nav"),
    currentCrumb: document.getElementById("current-crumb"),
    categoryLabel: document.getElementById("category-label"),
    categoryTitle: document.getElementById("category-title"),
    categoryDescription: document.getElementById("category-description"),
    filterGroup: document.querySelector(".filter-group"),
    searchInput: document.getElementById("question-search"),
    clearSearch: document.getElementById("clear-search"),
    resultSummary: document.getElementById("result-summary"),
    questionList: document.getElementById("question-list-inner"),
    lastUpdated: document.getElementById("last-updated"),
    toast: document.getElementById("toast"),
    addQuestionButton: document.getElementById("add-question-button"),
    addCategoryButton: document.getElementById("add-category-button"),
    editCategoryButton: document.getElementById("edit-category-button"),
    exportDataButton: document.getElementById("export-data-button"),
    questionDialog: document.getElementById("question-dialog"),
    questionForm: document.getElementById("question-form"),
    questionDialogTitle: document.getElementById("question-dialog-title"),
    questionCategoryField: document.getElementById("question-category-field"),
    questionDifficultyField: document.getElementById("question-difficulty-field"),
    questionTitleField: document.getElementById("question-title-field"),
    questionPromptField: document.getElementById("question-prompt-field"),
    questionThinkingField: document.getElementById("question-thinking-field"),
    questionAnswerField: document.getElementById("question-answer-field"),
    questionTagsField: document.getElementById("question-tags-field"),
    questionImageField: document.getElementById("question-image-field"),
    imagePasteZone: document.getElementById("image-paste-zone"),
    chooseImageButton: document.getElementById("choose-image-button"),
    questionImagePreview: document.getElementById(
      "question-image-preview",
    ),
    questionImagePreviewImg: document.getElementById(
      "question-image-preview-img",
    ),
    removeImageButton: document.getElementById("remove-image-button"),
    categoryDialog: document.getElementById("category-dialog"),
    categoryForm: document.getElementById("category-form"),
    categoryDialogTitle: document.getElementById("category-dialog-title"),
    categoryNameField: document.getElementById("category-name-field"),
    categoryDescriptionField: document.getElementById(
      "category-description-field",
    ),
  };

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function getCategory(categoryId) {
    return data.categories.find((category) => category.id === categoryId);
  }

  function getQuestionCount(category) {
    return Array.isArray(category.questions) ? category.questions.length : 0;
  }

  function getQuestions(category) {
    return Array.isArray(category.questions) ? category.questions : [];
  }

  function findQuestionRecord(questionId) {
    for (const category of data.categories) {
      const questions = getQuestions(category);
      const index = questions.findIndex((question) => question.id === questionId);
      if (index !== -1) {
        return {
          category,
          question: questions[index],
          index,
        };
      }
    }

    return null;
  }

  function formatUpdatedAt() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}.${month}.${day}`;
  }

  function persistData() {
    try {
      data.site = data.site || {};
      data.site.updatedAt = formatUpdatedAt();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      showToast("保存失败，请检查浏览器存储设置");
      return false;
    }
  }

  function createCategoryId() {
    return `category-${Date.now().toString(36)}`;
  }

  function createQuestionId(category) {
    const rawPrefix = category.englishLabel || category.id || "Q";
    const prefix =
      rawPrefix.replace(/[^a-z0-9]/gi, "").slice(0, 3).toUpperCase() || "Q";
    return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
  }

  function summarizeText(text) {
    const normalized = String(text || "").replace(/\s+/g, " ").trim();
    return normalized.length > 64 ? `${normalized.slice(0, 64)}…` : normalized;
  }

  function parseTags(value) {
    return value
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  function getAvailableLevels(category) {
    const levels = new Set(getQuestions(category).map((question) => question.difficulty));
    return levelOrder.filter((level) => levels.has(level));
  }

  function renderSiteMeta() {
    const categories = data.categories;
    const totalQuestions = categories.reduce(
      (total, category) => total + getQuestionCount(category),
      0,
    );

    document.querySelector("[data-total-categories]").textContent = categories.length;
    document.querySelector("[data-total-questions]").textContent = totalQuestions;
    elements.lastUpdated.textContent = data.site?.updatedAt || "—";
  }

  function renderNavigation() {
    elements.typeNav.innerHTML = data.categories
      .map(
        (category, index) => `
          <a
            class="nav-link"
            href="#${escapeHtml(category.id)}"
            data-category-link="${escapeHtml(category.id)}"
          >
            <span class="nav-index">${escapeHtml(
              category.number || String(index + 1).padStart(2, "0"),
            )}</span>
            <span class="nav-copy">
              <strong>${escapeHtml(category.label)}</strong>
              <small>${escapeHtml(category.englishLabel || "")}</small>
            </span>
            <span class="nav-count">${String(getQuestionCount(category)).padStart(
              2,
              "0",
            )}</span>
          </a>
        `,
      )
      .join("");

    elements.typeNav.querySelectorAll("[data-category-link]").forEach((link) => {
      const isActive = link.dataset.categoryLink === state.categoryId;
      link.classList.toggle("is-active", isActive);

      if (isActive) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function renderCategoryHeading(category) {
    elements.currentCrumb.textContent = category.label;
    elements.categoryLabel.textContent = category.englishLabel;
    elements.categoryTitle.textContent = category.label;
    elements.categoryDescription.textContent = category.description;
    document.title = `${category.label} · SQL 题目笔记`;
  }

  function renderFilters(category) {
    const levels = getAvailableLevels(category);
    const questions = getQuestions(category);
    const options = [
      {
        level: "all",
        label: "全部",
        count: questions.length,
      },
      ...levels.map((level) => ({
        level,
        label: level,
        count: questions.filter((question) => question.difficulty === level).length,
      })),
    ];

    if (
      state.activeLevel !== "all" &&
      !levels.includes(state.activeLevel)
    ) {
      state.activeLevel = "all";
    }

    elements.filterGroup.innerHTML = options
      .map(
        (option) => `
          <button
            class="filter-button ${state.activeLevel === option.level ? "is-active" : ""}"
            type="button"
            data-level="${escapeHtml(option.level)}"
            aria-pressed="${state.activeLevel === option.level}"
          >
            ${escapeHtml(option.label)}
            <span>${option.count}</span>
          </button>
        `,
      )
      .join("");
  }

  function matchesSearch(question, query) {
    if (!query) {
      return true;
    }

    const searchableText = [
      question.id,
      question.title,
      question.summary,
      question.prompt,
      question.answer,
      question.sql,
      question.thinking,
      question.note,
      ...(question.tags || []),
      ...(question.schema || []).flatMap((item) => [item.table, item.fields]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(query);
  }

  function getFilteredQuestions(category) {
    const query = state.searchQuery.trim().toLowerCase();

    return getQuestions(category).filter((question) => {
      const levelMatch =
        state.activeLevel === "all" || question.difficulty === state.activeLevel;
      return levelMatch && matchesSearch(question, query);
    });
  }

  function renderQuestionCard(question) {
    const questionId = escapeHtml(question.id);
    const questionTitle = escapeHtml(question.title || "未命名题目");
    const difficulty = escapeHtml(question.difficulty || "基础");
    const summary = escapeHtml(
      question.summary ||
        summarizeText(question.prompt) ||
        question.title ||
        "暂无题目摘要",
    );
    const answer = question.answer || question.sql || "";
    const image = question.image
      ? `
        <figure class="question-image">
          <img
            src="${escapeHtml(question.image)}"
            alt="${questionTitle} 的题目图片"
            loading="lazy"
          />
        </figure>
      `
      : "";
    const prompt = question.prompt
      ? `<p>${escapeHtml(question.prompt)}</p>`
      : "";

    const tags = (question.tags || [])
      .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
      .join("");

    const schema = (question.schema || [])
      .map(
        (item) => `
          <div class="schema-item">
            <code>${escapeHtml(item.table)}</code>
            <span>${escapeHtml(item.fields)}</span>
          </div>
        `,
      )
      .join("");

    const schemaBlock = schema
      ? `<div class="schema-list">${schema}</div>`
      : "";

    const note = question.note
      ? `
        <div class="answer-note">
          <span>补充</span>
          <p>${escapeHtml(question.note)}</p>
        </div>
      `
      : "";

    return `
      <article
        class="question-card"
        data-difficulty="${difficulty}"
      >
        <header class="question-card-head">
          <div class="question-heading-row">
            <div class="question-meta">
              <span class="question-id">#${questionId}</span>
              <span class="difficulty-badge">${difficulty}</span>
              ${
                question.status
                  ? `<span class="question-status">${escapeHtml(question.status)}</span>`
                  : ""
              }
            </div>
            <div class="question-actions">
              <button
                type="button"
                class="card-action"
                data-edit-question="${questionId}"
              >
                编辑
              </button>
              <button
                type="button"
                class="card-action card-action-danger"
                data-delete-question="${questionId}"
              >
                删除
              </button>
            </div>
          </div>
          <h3>${questionTitle}</h3>
          <p class="question-summary">${summary}</p>
          <div class="tag-list">${tags}</div>
        </header>

        <div class="question-content">
          <section class="prompt-block" aria-label="题目">
            <span class="block-label">题目</span>
            ${image}
            ${prompt}
            ${schemaBlock}
          </section>

          <details class="answer-panel">
            <summary>
              <span>展开思路和答案</span>
              <span class="summary-symbol" aria-hidden="true"></span>
            </summary>
            <div class="answer-content">
              <div class="thinking-block">
                <span class="block-label">思路</span>
                <p>${escapeHtml(question.thinking || "暂无思路。")}</p>
              </div>

              <div class="code-block">
                <div class="code-head">
                  <span>答案</span>
                  <button class="copy-button" type="button" data-copy-sql>
                    复制答案
                  </button>
                </div>
                <pre><code>${escapeHtml(answer)}</code></pre>
              </div>
              ${note}
            </div>
          </details>
        </div>
      </article>
    `;
  }

  function renderEmptyState(hasQuestions) {
    const title = hasQuestions ? "没有匹配的题目" : "这一类题还在整理中";
    const description = hasQuestions
      ? "换个关键词或难度试试，也可以清除当前筛选。"
      : "点击“添加题目”，记录题目、思路和答案。";

    return `
      <div class="empty-state">
        <span class="empty-mark" aria-hidden="true">∅</span>
        <h3>${title}</h3>
        <p>${description}</p>
      </div>
    `;
  }

  function renderQuestions(category) {
    const allQuestions = getQuestions(category);
    const filteredQuestions = getFilteredQuestions(category);
    const hasFilter = Boolean(state.searchQuery.trim()) || state.activeLevel !== "all";

    elements.resultSummary.textContent = hasFilter
      ? `找到 ${filteredQuestions.length} 道题目，共 ${allQuestions.length} 道`
      : `共 ${allQuestions.length} 道题目`;

    elements.clearSearch.hidden = !hasFilter;

    elements.questionList.innerHTML = filteredQuestions.length
      ? filteredQuestions.map(renderQuestionCard).join("")
      : renderEmptyState(allQuestions.length > 0);
  }

  function render() {
    const categories = data.categories;
    const category =
      getCategory(state.categoryId) ||
      getCategory(window.location.hash.slice(1)) ||
      categories[0];

    if (!category) {
      elements.questionList.innerHTML =
        '<p class="empty-state">暂无题型，请先在 questions.js 中添加分类。</p>';
      return;
    }

    state.categoryId = category.id;
    renderNavigation();
    renderCategoryHeading(category);
    renderFilters(category);
    renderQuestions(category);
  }

  function updateCategoryFromHash() {
    const categoryId = window.location.hash.slice(1);
    if (!getCategory(categoryId)) {
      return;
    }

    if (state.categoryId !== categoryId) {
      state.activeLevel = "all";
      state.searchQuery = "";
      elements.searchInput.value = "";
    }

    state.categoryId = categoryId;
    render();
  }

  function clearFilters() {
    state.activeLevel = "all";
    state.searchQuery = "";
    elements.searchInput.value = "";
    render();
  }

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => {
      elements.toast.classList.remove("is-visible");
    }, 1800);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      return copied;
    }
  }

  function openDialog(dialog) {
    if (!dialog.open) {
      dialog.showModal();
    }
  }

  function closeDialog(dialog) {
    if (dialog.open) {
      dialog.close();
    }
  }

  function populateQuestionCategoryOptions(selectedId) {
    elements.questionCategoryField.innerHTML = data.categories
      .map(
        (category) => `
          <option value="${escapeHtml(category.id)}">
            ${escapeHtml(category.label)}
          </option>
        `,
      )
      .join("");

    if (selectedId && getCategory(selectedId)) {
      elements.questionCategoryField.value = selectedId;
    }
  }

  function setQuestionImage(imageData) {
    state.editingQuestionImage = imageData || "";
    const hasImage = Boolean(state.editingQuestionImage);
    elements.questionImagePreview.hidden = !hasImage;

    if (hasImage) {
      elements.questionImagePreviewImg.src = state.editingQuestionImage;
    } else {
      elements.questionImagePreviewImg.removeAttribute("src");
    }
  }

  async function compressQuestionImage(file) {
    if (!file || !file.type.startsWith("image/")) {
      throw new Error("请选择图片文件");
    }

    if (file.size > 20 * 1024 * 1024) {
      throw new Error("图片不能超过 20 MB");
    }

    const objectUrl = URL.createObjectURL(file);
    const image = await new Promise((resolve, reject) => {
      const imageElement = new Image();
      imageElement.onload = () => resolve(imageElement);
      imageElement.onerror = () => reject(new Error("图片读取失败"));
      imageElement.src = objectUrl;
    }).finally(() => URL.revokeObjectURL(objectUrl));

    const maxWidth = 1400;
    const maxHeight = 2200;
    const scale = Math.min(
      1,
      maxWidth / image.naturalWidth,
      maxHeight / image.naturalHeight,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    let quality = 0.9;
    let imageData = canvas.toDataURL("image/webp", quality);

    while (imageData.length > 1_800_000 && quality > 0.5) {
      quality -= 0.1;
      imageData = canvas.toDataURL("image/webp", quality);
    }

    if (imageData.length > 2_000_000) {
      throw new Error("图片压缩后仍然过大，请截取更小的区域");
    }

    return imageData;
  }

  async function handleQuestionImageFile(file) {
    try {
      showToast("正在处理图片…");
      const imageData = await compressQuestionImage(file);
      setQuestionImage(imageData);
      showToast("题目图片已添加");
    } catch (error) {
      showToast(error.message || "图片处理失败");
    } finally {
      elements.questionImageField.value = "";
    }
  }

  function openQuestionEditor(questionId = null) {
    if (data.categories.length === 0) {
      showToast("请先新增一个题型");
      openCategoryEditor();
      return;
    }

    const record = questionId ? findQuestionRecord(questionId) : null;
    const selectedCategoryId =
      record?.category.id || state.categoryId || data.categories[0].id;

    elements.questionForm.reset();
    populateQuestionCategoryOptions(selectedCategoryId);
    state.editingQuestionId = record?.question.id || null;
    elements.questionDialogTitle.textContent = record ? "编辑题目" : "添加题目";
    elements.questionForm.querySelector('button[type="submit"]').textContent =
      record ? "保存修改" : "保存题目";

    if (record) {
      const question = record.question;
      elements.questionCategoryField.value = record.category.id;
      elements.questionDifficultyField.value = question.difficulty || "基础";
      elements.questionTitleField.value = question.title || "";
      elements.questionPromptField.value = question.prompt || "";
      elements.questionThinkingField.value = question.thinking || "";
      elements.questionAnswerField.value = question.answer || question.sql || "";
      elements.questionTagsField.value = (question.tags || []).join(", ");
    }

    setQuestionImage(record?.question.image || "");
    openDialog(elements.questionDialog);
    window.setTimeout(() => elements.questionTitleField.focus(), 0);
  }

  function openCategoryEditor(categoryId = null) {
    const category = categoryId ? getCategory(categoryId) : null;

    elements.categoryForm.reset();
    state.editingCategoryId = category?.id || null;
    elements.categoryDialogTitle.textContent = category ? "编辑题型" : "新增题型";
    elements.categoryForm.querySelector('button[type="submit"]').textContent =
      category ? "保存修改" : "保存题型";
    elements.categoryNameField.value = category?.label || "";
    elements.categoryDescriptionField.value = category?.description || "";

    openDialog(elements.categoryDialog);
    window.setTimeout(() => elements.categoryNameField.focus(), 0);
  }

  function handleCategorySubmit(event) {
    event.preventDefault();

    const label = elements.categoryNameField.value.trim();
    const description = elements.categoryDescriptionField.value.trim();

    if (!label) {
      elements.categoryNameField.focus();
      return;
    }

    const previousData = cloneData(data);
    const editingCategory = state.editingCategoryId
      ? getCategory(state.editingCategoryId)
      : null;
    let savedCategory = editingCategory;

    if (editingCategory) {
      editingCategory.label = label;
      editingCategory.description =
        description || "暂未添加题型说明。";
    } else {
      savedCategory = {
        id: createCategoryId(),
        label,
        englishLabel: "CUSTOM",
        number: String(data.categories.length + 1).padStart(2, "0"),
        description: description || "暂未添加题型说明。",
        questions: [],
      };
      data.categories.push(savedCategory);
    }

    if (!persistData()) {
      data = previousData;
      renderSiteMeta();
      render();
      return;
    }

    closeDialog(elements.categoryDialog);
    renderSiteMeta();

    if (!editingCategory && savedCategory) {
      state.categoryId = savedCategory.id;
      state.activeLevel = "all";
      state.searchQuery = "";
      elements.searchInput.value = "";
      window.location.hash = savedCategory.id;
      showToast("题型已新增");
    } else {
      showToast("题型已更新");
    }

    render();
  }

  function handleQuestionSubmit(event) {
    event.preventDefault();

    const targetCategory = getCategory(elements.questionCategoryField.value);
    if (!targetCategory) {
      showToast("请选择所属题型");
      return;
    }

    const title = elements.questionTitleField.value.trim();
    const prompt = elements.questionPromptField.value.trim();
    const thinking = elements.questionThinkingField.value.trim();
    const answer = elements.questionAnswerField.value.trim();

    if (!title || !thinking || !answer) {
      showToast("请填写题目名称、思路和答案");
      return;
    }

    if (!prompt && !state.editingQuestionImage) {
      showToast("请填写题目文字或添加题目图片");
      return;
    }

    const previousData = cloneData(data);
    const record = state.editingQuestionId
      ? findQuestionRecord(state.editingQuestionId)
      : null;
    const existingQuestion = record?.question;
    const question = {
      ...(existingQuestion || {}),
      id: existingQuestion?.id || createQuestionId(targetCategory),
      title,
      difficulty: elements.questionDifficultyField.value || "基础",
      status: existingQuestion?.status || "网页添加",
      summary:
        existingQuestion && existingQuestion.prompt === prompt
          ? existingQuestion.summary
          : summarizeText(prompt),
      tags: parseTags(elements.questionTagsField.value),
      prompt,
      thinking,
      answer,
      image: state.editingQuestionImage,
    };

    if (record) {
      record.category.questions.splice(record.index, 1);
    }

    targetCategory.questions = getQuestions(targetCategory);
    targetCategory.questions.unshift(question);

    if (!persistData()) {
      data = previousData;
      renderSiteMeta();
      render();
      return;
    }

    state.categoryId = targetCategory.id;
    state.activeLevel = "all";
    state.searchQuery = "";
    elements.searchInput.value = "";
    closeDialog(elements.questionDialog);
    renderSiteMeta();

    if (window.location.hash.slice(1) !== targetCategory.id) {
      window.location.hash = targetCategory.id;
    }

    render();
    showToast(existingQuestion ? "题目已更新" : "题目已添加");
  }

  function handleDeleteQuestion(questionId) {
    const record = findQuestionRecord(questionId);
    if (!record) {
      return;
    }

    const confirmed = window.confirm(
      `确定删除“${record.question.title || "未命名题目"}”吗？`,
    );
    if (!confirmed) {
      return;
    }

    const previousData = cloneData(data);
    record.category.questions.splice(record.index, 1);

    if (!persistData()) {
      data = previousData;
      renderSiteMeta();
      render();
      return;
    }

    renderSiteMeta();
    render();
    showToast("题目已删除");
  }

  function exportQuestionsFile() {
    const confirmed = window.confirm(
      "将下载包含当前全部题型、题目和图片的 questions.js。下载后，请用它替换 SQL 文件夹中的同名文件，并重新发布网站。继续吗？",
    );
    if (!confirmed) {
      return;
    }

    const exportData = cloneData(data);
    exportData.site = exportData.site || {};
    exportData.site.updatedAt = formatUpdatedAt();
    const serializedData = JSON.stringify(exportData, null, 2)
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    const fileContent = `/*
 * SQL 题目笔记静态题库
 * 导出时间：${formatUpdatedAt()}
 * 使用方式：替换网站中的 questions.js 后重新发布。
 */
window.SQL_NOTEBOOK_DATA = ${serializedData};
`;
    const blob = new Blob([fileContent], {
      type: "text/javascript;charset=utf-8",
    });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = "questions.js";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    showToast("questions.js 已导出");
  }

  elements.filterGroup.addEventListener("click", (event) => {
    const button = event.target.closest("[data-level]");
    if (!button) {
      return;
    }

    state.activeLevel = button.dataset.level;
    render();
  });

  elements.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    render();
  });

  elements.clearSearch.addEventListener("click", clearFilters);
  elements.addQuestionButton.addEventListener("click", () =>
    openQuestionEditor(),
  );
  elements.addCategoryButton.addEventListener("click", () =>
    openCategoryEditor(),
  );
  elements.editCategoryButton.addEventListener("click", () =>
    openCategoryEditor(state.categoryId),
  );
  elements.exportDataButton.addEventListener("click", exportQuestionsFile);
  elements.questionForm.addEventListener("submit", handleQuestionSubmit);
  elements.categoryForm.addEventListener("submit", handleCategorySubmit);
  elements.chooseImageButton.addEventListener("click", () => {
    elements.questionImageField.click();
  });
  elements.imagePasteZone.addEventListener("click", (event) => {
    if (!event.target.closest("button")) {
      elements.questionImageField.click();
    }
  });
  elements.imagePasteZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      elements.questionImageField.click();
    }
  });
  elements.questionImageField.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) {
      handleQuestionImageFile(file);
    }
  });
  elements.removeImageButton.addEventListener("click", () => {
    setQuestionImage("");
    showToast("题目图片已移除");
  });

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => {
      closeDialog(button.closest("dialog"));
    });
  });

  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        closeDialog(dialog);
      }
    });
  });

  document.addEventListener("paste", (event) => {
    if (!elements.questionDialog.open) {
      return;
    }

    const imageItem = Array.from(event.clipboardData?.items || []).find(
      (item) => item.type.startsWith("image/"),
    );
    if (!imageItem) {
      return;
    }

    const file = imageItem.getAsFile();
    if (file) {
      event.preventDefault();
      handleQuestionImageFile(file);
    }
  });

  elements.questionList.addEventListener("click", async (event) => {
    const editButton = event.target.closest("[data-edit-question]");
    if (editButton) {
      openQuestionEditor(editButton.dataset.editQuestion);
      return;
    }

    const deleteButton = event.target.closest("[data-delete-question]");
    if (deleteButton) {
      handleDeleteQuestion(deleteButton.dataset.deleteQuestion);
      return;
    }

    const copyButton = event.target.closest("[data-copy-sql]");
    if (!copyButton) {
      return;
    }

    const code = copyButton
      .closest(".code-block")
      ?.querySelector("pre code")?.textContent;

    if (!code) {
      return;
    }

    const copied = await copyText(code);
    showToast(copied ? "答案已复制" : "复制失败，请手动选择");
  });

  window.addEventListener("hashchange", updateCategoryFromHash);

  renderSiteMeta();

  const initialCategoryId = window.location.hash.slice(1);
  if (getCategory(initialCategoryId)) {
    state.categoryId = initialCategoryId;
  }

  render();
})();
