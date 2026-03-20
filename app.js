/* Measurements
*/

const STORAGE_KEY = "measurements_app_v2";

const els = {
    form: document.getElementById("measureForm"),
    date: document.getElementById("date"),
    personName: document.getElementById("personName"),
    //   shoeSize: document.getElementById("shoeSize"), not using it right now, add back in later?
    globalUnit: document.getElementById("globalUnit"),
    generalNotes: document.getElementById("generalNotes"),

    btnSave: document.getElementById("btnSave"),
    btnNew: document.getElementById("btnNew"),
    btnClearAll: document.getElementById("btnClearAll"),
    btnDownload: document.getElementById("btnDownload"),
    fileUpload: document.getElementById("fileUpload"),

    savedList: document.getElementById("savedList"),
    savedCount: document.getElementById("savedCount"),
    status: document.getElementById("status")
};

const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function todayISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function setStatus(msg, tone = "muted") {
    const map = {
        muted: "text-secondary",
        success: "text-success",
        danger: "text-danger",
        warning: "text-warning"
    };
    if (!els.status) return;
    els.status.className = `small ${map[tone] || map.muted}`;
    els.status.textContent = msg || "";
}

function getSavedData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { version: 2, records: [] };
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.records)) return { version: 2, records: [] };
        return parsed;
    } catch {
        return { version: 2, records: [] };
    }
}

function setSavedData(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/* DOM helpers */

function getSections() {
    return $$("section[data-section]");
}

function getSectionKey(sectionEl) {
    return sectionEl.getAttribute("data-section");
}

function getEntriesContainer(sectionEl) {
    return sectionEl.querySelector("[data-entries]");
}

function getEntryRows(sectionEl) {
    const container = getEntriesContainer(sectionEl);
    if (!container) return [];
    return $$(".row", container);
}

function getEntryFields(entryRow) {
    return {
        valueEl: entryRow.querySelector('[data-field="value"]'),
        unitEl: entryRow.querySelector('[data-field="unit"]'),
        sizingTypeEl: entryRow.querySelector('[data-field="sizingType"]'),
        noteEl: entryRow.querySelector('[data-field="note"]')
    };
}

/*Read / Write record */

function readFormRecord() {
    const record = {
        id: crypto.randomUUID(),
        savedAt: new Date().toISOString(),
        date: els.date?.value || "",
        personName: els.personName?.value?.trim() || "",
        // shoeSize: els.shoeSize?.value?.trim?.() || "",
        generalNotes: els.generalNotes?.value?.trim() || "",
        defaultUnit: els.globalUnit?.value || "in",
        measurements: {}
    };

    getSections().forEach(section => {
        const key = getSectionKey(section);
        const entries = [];

        getEntryRows(section).forEach(row => {
            const { valueEl, unitEl, sizingTypeEl, noteEl } = getEntryFields(row);

            // skip rows that don't have fields 
            if (!valueEl && !unitEl && !noteEl && !sizingTypeEl) return;

            const valueRaw = valueEl?.value?.trim?.() ?? "";
            const sizing = sizingTypeEl?.value ?? "";
            const note = noteEl?.value?.trim?.() ?? "";
            const unit = unitEl?.value ?? null;

            // ignore empty rows
            const isEmpty = valueRaw === "" && sizing === "" && note === "";
            if (isEmpty) return;

            entries.push({
                value: valueRaw === "" ? null : Number(valueRaw),
                unit,
                sizingType: sizing,
                note
            });
        });

        record.measurements[key] = entries;
    });

    return record;
}

function writeFormRecord(record) {
    if (els.date) els.date.value = record.date || todayISO();
    if (els.personName) els.personName.value = record.personName || "";
    // if (els.shoeSize) els.shoeSize.value = record.shoeSize || "";
    if (els.generalNotes) els.generalNotes.value = record.generalNotes || "";
    if (els.globalUnit) els.globalUnit.value = record.defaultUnit || "in";

    // measurement entries back into sections
    getSections().forEach(section => {
        const key = getSectionKey(section);
        const container = getEntriesContainer(section);
        if (!container) return;

        const allowMultiple = section.getAttribute("data-allow-multiple") === "true";
        const list = record.measurements?.[key] || [];

        // Clear existing rows
        container.innerHTML = "";

        // If there are no saved entries, create one empty row
        if (list.length === 0) {
            container.appendChild(makeEntryRow(section, {}, true));
            return;
        }

        const toRender = allowMultiple ? list : [list[0]];

        toRender.forEach((item, idx) => {

            container.appendChild(makeEntryRow(section, item, idx !== 0));
        });
    });

}

/* Entry row creation / Add Another */

function makeEntryRow(sectionEl, preset = {}, allowRemove = true) {
    
    const row = document.createElement("div");
    row.className = "row g-2 mt-2 align-items-end";

    row.innerHTML = `
    <div class="col-12 col-md-4">
      <label class="form-label small mb-1">Value</label>
      <input class="form-control" type="number" step="0.1" min="0" data-field="value" placeholder="e.g., 38">
    </div>

    <div class="col-12 col-md-3">
      <label class="form-label small mb-1">Unit</label>
      <select class="form-select" data-field="unit">
        <option value="in">in</option>
        <option value="cm">cm</option>
      </select>
    </div>

    <div class="col-12 col-md-3">
      <label class="form-label">Sizing / Fit Type</label>
      <select class="form-select" data-field="sizingType">
        <option value="">Unspecified</option>
        <option value="female">Female / Women’s</option>
        <option value="male">Male / Men’s</option>
        <option value="petite">Petite</option>
        <option value="kids">Kids</option>
        <option value="unisex">Unisex</option>
        <option value="custom">Custom</option>
      </select>
    </div>

    <div class="col-12 col-md-5">
      <label class="form-label small mb-1">Notes</label>
      <input class="form-control" type="text" data-field="note" placeholder="e.g., measured at fullest point">
    </div>

    <div class="col-12 col-md-1 d-grid">
      <button type="button" class="btn btn-outline-danger btn-sm" data-remove-row title="Remove entry">✕</button>
    </div>
  `;

    const { valueEl, unitEl, sizingTypeEl, noteEl } = getEntryFields(row);

    if (valueEl) valueEl.value = preset.value ?? "";
    if (unitEl) unitEl.value = preset.unit ?? (els.globalUnit?.value || "in");
    if (sizingTypeEl) sizingTypeEl.value = preset.sizingType ?? "";
    if (noteEl) noteEl.value = preset.note ?? "";

    const removeBtn = row.querySelector("[data-remove-row]");
    if (!allowRemove) {
        removeBtn?.classList.add("d-none");
    } else {
        // removeBtn?.addEventListener("click", () => {
        //     row.remove();
        //     ensureAtLeastOneRow(sectionEl);
        removeBtn?.addEventListener("click", (e) => {
            const entryRow = e.target.closest(".row"); // traversal
            const container = entryRow.parentNode;     // traversal
            entryRow.remove();

            if (container.children.length === 0) {
                container.appendChild(makeEntryRow(sectionEl, {}, false));
            }

        });
    }


    return row;
}

function ensureAtLeastOneRow(sectionEl) {
    const container = getEntriesContainer(sectionEl);
    if (!container) return;


    if (getEntryRows(sectionEl).length === 0) {
        container.appendChild(makeEntryRow(sectionEl, {}, false));
    }
}

function wireAddButtons() {
    getSections().forEach(section => {
        const btn = section.querySelector("[data-add-entry]");
        if (!btn) return;

        btn.addEventListener("click", () => {
            const container = getEntriesContainer(section);
            if (!container) return;
            container.appendChild(makeEntryRow(section, {}, true));

            // make sure the newly created row unit matches default - shouldnt cause issues 
            applyGlobalUnitToAll(els.globalUnit?.value || "in");
        });
    });
}

/*  Units: change ALL in/cm selects to match default - worried about errors with mixed units */

function applyGlobalUnitToAll(unit) {
    // Find EVERY select and set it.
    const unitSelects = $$('select[data-field="unit"]');
    unitSelects.forEach(sel => {
        const options = Array.from(sel.options).map(o => o.value);
        if (options.includes("in") && options.includes("cm")) {
            sel.value = unit;
        }
    });

    setStatus(`Default units set to ${unit}.`, "muted");
}

/* Saved list */

function recordTitle(r) {
    const name = r.personName ? ` — ${r.personName}` : "";
    return `${r.date || "No date"}${name}`;
}

function renderSavedList() {
    const data = getSavedData();
    const records = data.records || [];
    if (els.savedCount) els.savedCount.textContent = String(records.length);

    if (!els.savedList) return;

    if (records.length === 0) {
        els.savedList.innerHTML = `<div class="text-secondary small">No saved entries yet.</div>`;
        return;
    }

    const sorted = [...records].sort((a, b) => (b.savedAt || "").localeCompare(a.savedAt || ""));
    const frag = document.createDocumentFragment();
    sorted.forEach(r => {
        const item = document.createElement("div");
        item.className = "list-group-item d-flex justify-content-between align-items-start gap-2";

        const left = document.createElement("div");
        left.className = "me-auto";
        left.innerHTML = `
    <div class="fw-semibold">${escapeHtml(recordTitle(r))}</div>
    <div class="text-secondary small">${escapeHtml(new Date(r.savedAt).toLocaleString())}</div>
  `;

        const actions = document.createElement("div");
        actions.className = "d-flex gap-2";

        const btnLoad = document.createElement("button");
        btnLoad.type = "button";
        btnLoad.className = "btn btn-sm btn-outline-primary";
        btnLoad.textContent = "Load";
        btnLoad.addEventListener("click", () => {
            writeFormRecord(r);
            setStatus(`Loaded entry: ${recordTitle(r)}`, "success");
        });

        const btnDel = document.createElement("button");
        btnDel.type = "button";
        btnDel.className = "btn btn-sm btn-outline-danger";
        btnDel.textContent = "Delete";
        btnDel.addEventListener("click", () => deleteRecord(r.id));

        actions.append(btnLoad, btnDel);
        item.append(left, actions);

        frag.appendChild(item);
    });

    els.savedList.innerHTML = "";
    els.savedList.appendChild(frag);

};


/* Buttons: Save / Clear / Delete / Import / Export */

function saveCurrent() {
    if (!els.date?.value) {
        els.form?.classList?.add("was-validated");
        setStatus("Please choose a date before saving.", "danger");
        return;
    }

    const record = readFormRecord();
    const data = getSavedData();

    data.records = data.records || [];
    data.records.push(record);

    setSavedData(data);
    renderSavedList();
    setStatus(`Saved entry: ${recordTitle(record)} -- Find saved records at the bottom of the page.`, "success");
}

function clearForm() {
    if (els.date) els.date.value = todayISO();
    if (els.personName) els.personName.value = "";
    // if (els.shoeSize) els.shoeSize.value = "";
    if (els.generalNotes) els.generalNotes.value = "";

    // clear all measurement rows and leave one blank per section
    getSections().forEach(section => {
        const container = getEntriesContainer(section);
        if (!container) return;
        container.innerHTML = "";
        container.appendChild(makeEntryRow(section, {}, false));
    });

    // set units to default
    applyGlobalUnitToAll(els.globalUnit?.value || "in");
    setStatus("Cleared form (not saved yet).", "muted");
}

function deleteRecord(id) {
    const data = getSavedData();
    const before = data.records.length;
    data.records = data.records.filter(r => r.id !== id);
    const after = data.records.length;

    setSavedData(data);
    renderSavedList();
    setStatus(before === after ? "Nothing deleted." : "Deleted entry.", "warning");
}

function clearAllSaved() {
    setSavedData({ version: 2, records: [] });
    renderSavedList();
    setStatus("Cleared all saved entries.", "warning");
}

function downloadJSON() {
    const data = getSavedData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });

    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `measurements_backup_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setStatus("Downloaded JSON backup.", "success");
}

function uploadJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(reader.result);

            if (!parsed || !Array.isArray(parsed.records)) {
                setStatus("Upload failed: JSON format not recognized (missing records[]).", "danger");
                return;
            }

            setSavedData({ version: 2, records: parsed.records });
            renderSavedList();
            setStatus(`Uploaded and restored ${parsed.records.length} record(s).`, "success");
        } catch {
            setStatus("Upload failed: could not parse JSON.", "danger");
        }
    };
    reader.readAsText(file);
}

function escapeHtml(str) {
    // escaping for display 
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

/* Init, uploaded json handling */

document.addEventListener("DOMContentLoaded", () => {
    if (els.date && !els.date.value) els.date.value = todayISO();

    // Ensure each section starts with at least one entry row
    getSections().forEach(section => {
        const container = getEntriesContainer(section);
        if (!container) return;

        // If empty, add one row.
        const existing = getEntryRows(section);
        if (existing.length === 0) {
            container.appendChild(makeEntryRow(section, {}, false));
        } else {
            // not used yet

        }
    });


    els.date?.addEventListener("change", () => {
        if (!els.date.value) {
            els.date.classList.add("is-invalid");
            setStatus("Date is required.", "danger");
        } else {
            els.date.classList.remove("is-invalid");
            setStatus("", "muted");
        }
    });


    // Wire section "+ Add another" buttons
    wireAddButtons();

    // Load saved list
    renderSavedList();

    // Buttons
    els.btnSave?.addEventListener("click", saveCurrent);
    els.btnNew?.addEventListener("click", clearForm);
    els.btnClearAll?.addEventListener("click", clearAllSaved);
    els.btnDownload?.addEventListener("click", downloadJSON);

    els.fileUpload?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        uploadJSON(file);
        e.target.value = "";
    });

    // Default unit change -> update ALL unit selects
    els.globalUnit?.addEventListener("change", () => {
        applyGlobalUnitToAll(els.globalUnit.value);
    });

    // Apply default unit on first load too
    applyGlobalUnitToAll(els.globalUnit?.value || "in");

    setStatus("Ready. Fill out measurements and click 'Save Entry'.", "muted");
});
