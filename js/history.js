// ================= وحدة السجل التاريخي والأرشفة (History Archive Module) =================

let historyFilterState = {
    search: '',
    type: 'all',
    status: 'all',
    preset: 'all',
    specificDate: '',
    fromDate: '',
    toDate: ''
};

function escapeHtml(val) {
    if (val === undefined || val === null) return '';
    return String(val)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getLocalYMD(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getPresetDateBounds(preset, referenceDate = new Date()) {
    const today = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    if (preset === 'today') {
        const ymd = getLocalYMD(today);
        return { fromDate: ymd, toDate: ymd };
    }
    if (preset === 'yesterday') {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const ymd = getLocalYMD(yesterday);
        return { fromDate: ymd, toDate: ymd };
    }
    if (preset === 'last7') {
        const start = new Date(today);
        start.setDate(start.getDate() - 6);
        return { fromDate: getLocalYMD(start), toDate: getLocalYMD(today) };
    }
    return { fromDate: '', toDate: '' };
}

function getHistoryStatusLabel(record) {
    const isReturn = record && record.recordType === 'return';
    const status = record && record.status ? String(record.status) : 'Pending';
    if (isReturn) {
        return (status === 'Returned' || status === 'Shipped') ? 'تم استلام المرتجع' : 'مرتجع لم يستلم';
    }
    return status === 'Shipped' ? 'تم الشحن' : 'معلق';
}

function getArchiveActionLabel(action) {
    if (action === 'end_of_day') return 'تقفيل اليوم';
    if (action === 'reset_orders') return 'تصفير الأوردرات';
    if (action === 'reset_returns') return 'تصفير المرتجعات';
    return 'أرشفة';
}

function getFilteredHistoryRecords(records, filters = historyFilterState, referenceDate = new Date()) {
    const list = Array.isArray(records) ? records.filter(Boolean) : [];
    const searchQuery = (filters.search || '').toLowerCase().trim();
    const typeFilter = filters.type || 'all';
    const statusFilter = filters.status || 'all';
    const specificDate = (filters.specificDate || '').trim();

    let rangeFrom = (filters.fromDate || '').trim();
    let rangeTo = (filters.toDate || '').trim();
    if (!specificDate && !rangeFrom && !rangeTo && filters.preset && filters.preset !== 'all' && filters.preset !== 'custom') {
        const bounds = getPresetDateBounds(filters.preset, referenceDate);
        rangeFrom = bounds.fromDate;
        rangeTo = bounds.toDate;
    }

    return list.filter(record => {
        const isReturn = record.recordType === 'return';
        const recType = isReturn ? 'return' : 'order';

        // 1. Type Filter
        if (typeFilter !== 'all' && recType !== typeFilter) {
            return false;
        }

        // 2. Status Filter
        const normalizedStatus = isReturn
            ? ((record.status === 'Returned' || record.status === 'Shipped' || record.rawStatus === 'Shipped') ? 'Returned' : 'Pending')
            : (record.status === 'Shipped' ? 'Shipped' : 'Pending');

        if (statusFilter !== 'all' && normalizedStatus !== statusFilter) {
            return false;
        }

        // 3. Date / Day Filter
        const recDate = (record.archiveDate && String(record.archiveDate).trim())
            || (record.archivedAt ? String(record.archivedAt).slice(0, 10) : '');

        if (specificDate) {
            if (recDate !== specificDate) return false;
        } else if (rangeFrom || rangeTo) {
            if (!recDate) return false;
            if (rangeFrom && recDate < rangeFrom) return false;
            if (rangeTo && recDate > rangeTo) return false;
        }

        // 4. Instant Search across all fields
        if (searchQuery) {
            const typeAr = isReturn ? 'مرتجع return' : 'أوردر عادي order';
            const statusAr = getHistoryStatusLabel(record);
            const actionAr = getArchiveActionLabel(record.archiveAction);
            const leoText = record.isLeo ? 'leo محظور نشط' : '';
            const searchableBlob = [
                record.orderId,
                record.trackingNumber,
                record.customerName,
                record.products,
                record.notes,
                record.cod,
                record.scannedBy,
                record.scanTime,
                record.createdAt,
                record.archiveDate,
                record.archiveTime,
                record.archivedAt,
                record.archivedBy,
                record.status,
                record.rawStatus,
                typeAr,
                statusAr,
                actionAr,
                leoText
            ]
                .filter(v => v !== undefined && v !== null && v !== '')
                .join(' ')
                .toLowerCase();

            if (!searchableBlob.includes(searchQuery)) {
                return false;
            }
        }

        return true;
    });
}

function updatePresetButtonsUI(activePreset) {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.history-preset-btn').forEach(btn => {
        const p = btn.getAttribute('data-preset');
        if (p === activePreset) {
            btn.className = 'history-preset-btn px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all bg-rose-600 text-white shadow-xs';
        } else {
            btn.className = 'history-preset-btn px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-slate-100 hover:bg-slate-200 text-slate-700';
        }
    });
}

function syncFilterStateFromInputs() {
    if (typeof document === 'undefined') return;
    const searchEl = document.getElementById('history-search-input');
    const typeEl = document.getElementById('history-filter-type');
    const statusEl = document.getElementById('history-filter-status');
    const dateEl = document.getElementById('history-filter-date');
    const fromEl = document.getElementById('history-filter-from');
    const toEl = document.getElementById('history-filter-to');

    if (searchEl) historyFilterState.search = searchEl.value || '';
    if (typeEl) historyFilterState.type = typeEl.value || 'all';
    if (statusEl) historyFilterState.status = statusEl.value || 'all';
    if (dateEl) historyFilterState.specificDate = dateEl.value || '';
    if (fromEl) historyFilterState.fromDate = fromEl.value || '';
    if (toEl) historyFilterState.toDate = toEl.value || '';
}

function applyHistoryFilters() {
    syncFilterStateFromInputs();
    renderHistoryTable();
}

function setHistoryDatePreset(preset) {
    historyFilterState.preset = preset || 'all';
    const dateEl = document.getElementById('history-filter-date');
    const fromEl = document.getElementById('history-filter-from');
    const toEl = document.getElementById('history-filter-to');

    if (dateEl) dateEl.value = '';
    historyFilterState.specificDate = '';

    if (preset === 'all') {
        if (fromEl) fromEl.value = '';
        if (toEl) toEl.value = '';
        historyFilterState.fromDate = '';
        historyFilterState.toDate = '';
    } else {
        const bounds = getPresetDateBounds(preset);
        if (fromEl) fromEl.value = bounds.fromDate;
        if (toEl) toEl.value = bounds.toDate;
        historyFilterState.fromDate = bounds.fromDate;
        historyFilterState.toDate = bounds.toDate;
    }

    updatePresetButtonsUI(historyFilterState.preset);
    applyHistoryFilters();
}

function onHistorySpecificDateChange() {
    const dateEl = document.getElementById('history-filter-date');
    const fromEl = document.getElementById('history-filter-from');
    const toEl = document.getElementById('history-filter-to');

    if (dateEl && dateEl.value) {
        if (fromEl) fromEl.value = '';
        if (toEl) toEl.value = '';
        historyFilterState.preset = 'custom';
    } else if (!fromEl?.value && !toEl?.value) {
        historyFilterState.preset = 'all';
    }
    updatePresetButtonsUI(historyFilterState.preset);
    applyHistoryFilters();
}

function onHistoryDateRangeChange() {
    const dateEl = document.getElementById('history-filter-date');
    const fromEl = document.getElementById('history-filter-from');
    const toEl = document.getElementById('history-filter-to');

    if ((fromEl && fromEl.value) || (toEl && toEl.value)) {
        if (dateEl) dateEl.value = '';
        historyFilterState.preset = 'custom';
    } else if (!dateEl?.value) {
        historyFilterState.preset = 'all';
    }
    updatePresetButtonsUI(historyFilterState.preset);
    applyHistoryFilters();
}

function resetHistoryFilters() {
    const searchEl = document.getElementById('history-search-input');
    const typeEl = document.getElementById('history-filter-type');
    const statusEl = document.getElementById('history-filter-status');
    const dateEl = document.getElementById('history-filter-date');
    const fromEl = document.getElementById('history-filter-from');
    const toEl = document.getElementById('history-filter-to');

    if (searchEl) searchEl.value = '';
    if (typeEl) typeEl.value = 'all';
    if (statusEl) statusEl.value = 'all';
    if (dateEl) dateEl.value = '';
    if (fromEl) fromEl.value = '';
    if (toEl) toEl.value = '';

    historyFilterState = {
        search: '',
        type: 'all',
        status: 'all',
        preset: 'all',
        specificDate: '',
        fromDate: '',
        toDate: ''
    };
    updatePresetButtonsUI('all');
    renderHistoryTable();
}

function toggleHistoryProducts(btn, extraCount) {
    try {
        const container = btn.closest('.hist-prod-container');
        if (!container) return;
        const currentExpanded = btn.getAttribute('data-expanded') === 'true';
        const newExpanded = !currentExpanded;
        container.querySelectorAll('.hist-prod-extra').forEach(el => {
            el.classList.toggle('hidden', !newExpanded);
        });
        btn.setAttribute('data-expanded', newExpanded ? 'true' : 'false');
        btn.innerHTML = newExpanded
            ? `▲ إخفاء (${extraCount}) منتجات`
            : `+ إظهار (${extraCount}) منتجات إضافية`;
    } catch (e) {
        console.error("Error toggling history products:", e);
    }
}

function updateHistoryStats(allRecords, filteredRecords) {
    const total = allRecords.length;
    const ordersCount = allRecords.filter(r => r && r.recordType !== 'return').length;
    const returnsCount = allRecords.filter(r => r && r.recordType === 'return').length;
    const filteredCount = filteredRecords.length;

    const totalEl = document.getElementById('stat-history-total');
    const ordersEl = document.getElementById('stat-history-orders');
    const returnsEl = document.getElementById('stat-history-returns');
    const filteredEl = document.getElementById('stat-history-filtered');

    if (totalEl) totalEl.textContent = total;
    if (ordersEl) ordersEl.textContent = ordersCount;
    if (returnsEl) returnsEl.textContent = returnsCount;
    if (filteredEl) filteredEl.textContent = filteredCount;
}

function renderHistoryTable() {
    try {
        if (typeof document === 'undefined') return;
        const tbody = document.getElementById('history-table-body');
        if (!tbody) return;

        syncFilterStateFromInputs();
        const allRecords = Array.isArray(historyList) ? historyList.filter(Boolean) : [];
        const filtered = getFilteredHistoryRecords(allRecords, historyFilterState);

        updateHistoryStats(allRecords, filtered);
        tbody.innerHTML = '';

        if (allRecords.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10" class="p-10 text-center text-slate-400 text-sm font-medium">لا توجد سجلات مؤرشفة بعد. عند تنفيذ "تقفيل اليوم" أو "تصفير الأوردرات/المرتجعات" سيتم حفظ البيانات هنا تلقائياً.</td></tr>`;
            return;
        }

        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10" class="p-10 text-center text-slate-400 text-sm font-medium">لا توجد نتائج مطابقة للبحث أو الفلاتر المحددة حالياً.</td></tr>`;
            return;
        }

        filtered.forEach((rec, idx) => {
            const isReturn = rec.recordType === 'return';
            const tr = document.createElement('tr');
            tr.className = isReturn
                ? 'hover:bg-amber-50/40 bg-amber-50/20 transition-colors text-xs'
                : 'hover:bg-slate-50 transition-colors text-xs';

            const typeBadge = isReturn
                ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-[11px] whitespace-nowrap">🔄 مرتجع</span>`
                : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-extrabold text-[11px] whitespace-nowrap">📦 أوردر</span>`;

            const normalizedStatus = isReturn
                ? ((rec.status === 'Returned' || rec.status === 'Shipped' || rec.rawStatus === 'Shipped') ? 'Returned' : 'Pending')
                : (rec.status === 'Shipped' ? 'Shipped' : 'Pending');

            let statusBadge = '';
            if (normalizedStatus === 'Shipped') {
                statusBadge = `<span class="inline-block px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-[11px] whitespace-nowrap">✓ تم الشحن</span>`;
            } else if (normalizedStatus === 'Returned') {
                statusBadge = `<span class="inline-block px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 font-extrabold text-[11px] whitespace-nowrap">✓ تم استلام المرتجع</span>`;
            } else if (isReturn) {
                statusBadge = `<span class="inline-block px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-extrabold text-[11px] whitespace-nowrap">مرتجع لم يستلم</span>`;
            } else {
                statusBadge = `<span class="inline-block px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-extrabold text-[11px] whitespace-nowrap">معلق</span>`;
            }

            let codDisplay = '<span class="text-slate-400">N/A</span>';
            if (!isReturn && rec.cod !== undefined && rec.cod !== null && rec.cod !== 0 && rec.cod !== '0' && String(rec.cod).toLowerCase() !== 'n/a' && String(rec.cod).toLowerCase() !== 'undefined') {
                const numCod = parseFloat(rec.cod);
                codDisplay = !isNaN(numCod)
                    ? `<span class="text-rose-600 font-bold whitespace-nowrap">${numCod.toLocaleString('en-US')} ج</span>`
                    : `<span class="text-rose-600 font-bold">${escapeHtml(rec.cod)}</span>`;
            }

            // Build items / products UI
            let productsUI = '<span class="text-slate-400 font-mono text-[11px]">—</span>';
            const prodList = (Array.isArray(rec.parsedProducts) && rec.parsedProducts.length > 0)
                ? rec.parsedProducts
                : (typeof parseDescriptionToProducts === 'function' && rec.products && rec.products !== 'N/A')
                    ? parseDescriptionToProducts(String(rec.products))
                    : [];

            if (prodList.length > 0) {
                const hasExtra = prodList.length > 2;
                const extraCount = prodList.length - 2;
                productsUI = `<div class="space-y-1 min-w-[200px] max-w-[300px] hist-prod-container">`;
                prodList.forEach((p, pIdx) => {
                    const extraCls = pIdx >= 2 ? 'hidden hist-prod-extra' : '';
                    const condBadge = p.condition
                        ? `<span class="inline-block text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold mt-0.5">${escapeHtml(p.condition)}</span>`
                        : '';
                    productsUI += `
                        <div class="${extraCls} p-1.5 bg-slate-50 border border-slate-200 rounded-lg flex items-start justify-between gap-2 text-right">
                            <div class="min-w-0 flex-1">
                                <div class="font-bold text-slate-800 text-[11px] leading-tight break-words">${escapeHtml(p.name || '—')}</div>
                                ${condBadge}
                            </div>
                            <span class="bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0">×${escapeHtml(p.quantity || '1')}</span>
                        </div>
                    `;
                });
                if (hasExtra) {
                    productsUI += `<button type="button" onclick="toggleHistoryProducts(this, ${extraCount})" data-expanded="false" class="w-full py-1 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded text-[10px] transition-all border border-slate-200">+ إظهار (${extraCount}) منتجات إضافية</button>`;
                }
                productsUI += `</div>`;
            } else if (rec.products && String(rec.products).trim() !== 'N/A' && String(rec.products).trim() !== 'undefined') {
                productsUI = `<span class="text-slate-700 font-medium break-words">${escapeHtml(rec.products)}</span>`;
            }

            const notesText = rec.notes ? `<div class="mt-1 text-[11px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-100">📝 ${escapeHtml(rec.notes)}</div>` : '';
            const leoBadge = rec.isLeo ? `<span class="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold">LEO</span>` : '';

            const scanDetails = (rec.scannedBy || rec.scanTime)
                ? `<div class="font-bold text-slate-700">${escapeHtml(rec.scannedBy || '—')}</div><div class="font-mono text-[10px] text-slate-400">${escapeHtml(rec.scanTime || '')}</div>`
                : '<span class="text-slate-400">—</span>';

            const archiveBadgeLabel = getArchiveActionLabel(rec.archiveAction);

            tr.innerHTML = `
                <td class="p-2.5 text-center font-mono text-slate-400 align-top pt-3">${idx + 1}</td>
                <td class="p-2.5 align-top pt-3">${typeBadge}<div>${leoBadge}</div></td>
                <td class="p-2.5 font-bold text-slate-800 align-top pt-3 whitespace-nowrap">${escapeHtml(rec.orderId || '—')}</td>
                <td class="p-2.5 font-mono text-slate-700 align-top pt-3 whitespace-nowrap">${escapeHtml(rec.trackingNumber || '—')}</td>
                <td class="p-2.5 font-medium text-slate-700 align-top pt-3">${escapeHtml(rec.customerName || '—')}</td>
                <td class="p-2.5 align-top pt-3">${statusBadge}</td>
                <td class="p-2.5 align-top pt-3">${codDisplay}</td>
                <td class="p-2.5 align-top">${productsUI}${notesText}</td>
                <td class="p-2.5 text-center align-top pt-3">${scanDetails}</td>
                <td class="p-2.5 text-center align-top pt-3">
                    <div class="font-mono text-[11px] font-bold text-slate-700 whitespace-nowrap">${escapeHtml(rec.archiveDate || '—')}</div>
                    <div class="font-mono text-[10px] text-slate-400 whitespace-nowrap">${escapeHtml(rec.archiveTime || '')}</div>
                    <div class="text-[10px] text-rose-600 font-bold mt-0.5">${escapeHtml(archiveBadgeLabel)}</div>
                    ${rec.createdAt ? `<div class="text-[9px] text-slate-400 mt-0.5" title="تاريخ الإنشاء">إنشاء: ${escapeHtml(rec.createdAt)}</div>` : ''}
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (e) {
        console.error("Error rendering history table:", e);
    }
}

function buildHistoryExportRows(records) {
    return records.map((rec, idx) => {
        const isReturn = rec && rec.recordType === 'return';
        return {
            "م": idx + 1,
            "النوع": isReturn ? "مرتجع" : "أوردر",
            "رقم الأوردر": rec.orderId || '',
            "رقم التتبع": rec.trackingNumber || '',
            "اسم العميل": rec.customerName || '',
            "الحالة": getHistoryStatusLabel(rec),
            "التحصيل (COD)": (!isReturn && rec.cod !== undefined && rec.cod !== null) ? rec.cod : 'N/A',
            "المنتجات / التفاصيل": rec.products || 'N/A',
            "الملاحظات": rec.notes || '',
            "علامة LEO": rec.isLeo ? 'نشط' : 'عادي',
            "المسؤول": rec.scannedBy || '',
            "وقت الإسكان": rec.scanTime || '',
            "تاريخ الإنشاء": rec.createdAt || '',
            "تاريخ الأرشفة": rec.archiveDate || '',
            "وقت الأرشفة": rec.archiveTime || '',
            "إجراء الأرشفة": getArchiveActionLabel(rec.archiveAction),
            "تمت الأرشفة بواسطة": rec.archivedBy || ''
        };
    });
}

function buildCsvWithBom(rows) {
    if (!Array.isArray(rows) || rows.length === 0) return '\uFEFF';
    const headers = Object.keys(rows[0]);
    const escapeCsvCell = (val) => {
        const str = (val === undefined || val === null) ? '' : String(val);
        if (/[",\r\n]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };
    const lines = [
        headers.map(escapeCsvCell).join(','),
        ...rows.map(row => headers.map(h => escapeCsvCell(row[h])).join(','))
    ];
    return '\uFEFF' + lines.join('\r\n');
}

function exportHistoryExcel() {
    try {
        syncFilterStateFromInputs();
        const allRecords = Array.isArray(historyList) ? historyList.filter(Boolean) : [];
        const recordsToExport = getFilteredHistoryRecords(allRecords, historyFilterState);

        if (recordsToExport.length === 0) {
            showNotification("⚠️ لا توجد سجلات مطابقة لتصديرها.");
            return;
        }

        const exportRows = buildHistoryExportRows(recordsToExport);
        const worksheet = XLSX.utils.json_to_sheet(exportRows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'السجل التاريخي');

        const dateStr = getLocalYMD(new Date());
        const filename = `KBs_History_${dateStr}.xlsx`;
        XLSX.writeFile(workbook, filename, { bookType: 'xlsx' });
        showNotification(`✓ تم تصدير (${recordsToExport.length}) سجل إلى ملف Excel بنجاح!`);
    } catch (err) {
        console.error("History Excel export error:", err);
        showNotification("⚠️ حدث خطأ أثناء تصدير ملف Excel.");
    }
}

function exportHistoryCSV() {
    try {
        syncFilterStateFromInputs();
        const allRecords = Array.isArray(historyList) ? historyList.filter(Boolean) : [];
        const recordsToExport = getFilteredHistoryRecords(allRecords, historyFilterState);

        if (recordsToExport.length === 0) {
            showNotification("⚠️ لا توجد سجلات مطابقة لتصديرها.");
            return;
        }

        const exportRows = buildHistoryExportRows(recordsToExport);
        const csvWithBom = buildCsvWithBom(exportRows);
        const blob = new Blob([csvWithBom], { type: 'text/csv;charset=utf-8;' });
        const dateStr = getLocalYMD(new Date());
        const filename = `KBs_History_${dateStr}.csv`;

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        showNotification(`✓ تم تصدير (${recordsToExport.length}) سجل إلى ملف CSV (UTF-8) بنجاح!`);
    } catch (err) {
        console.error("History CSV export error:", err);
        showNotification("⚠️ حدث خطأ أثناء تصدير ملف CSV.");
    }
}

function openClearHistoryModal() {
    const modal = document.getElementById('clear-history-modal');
    if (modal) modal.classList.remove('hidden');
}

function closeClearHistoryModal() {
    const modal = document.getElementById('clear-history-modal');
    if (modal) modal.classList.add('hidden');
}

async function confirmClearHistory() {
    try {
        if (typeof database !== 'undefined' && database) {
            await database.ref(`artifacts/${appId}/history`).remove();
        }
        if (typeof historyList !== 'undefined') {
            historyList = [];
        }
        closeClearHistoryModal();
        renderHistoryTable();
        showNotification("✔️ تم مسح كافة بيانات السجل نهائياً.");
    } catch (e) {
        console.error("Error clearing history:", e);
        showNotification("⚠️ حدث خطأ أثناء مسح السجل.");
    }
}

if (typeof window !== 'undefined') {
    window.applyHistoryFilters = applyHistoryFilters;
    window.setHistoryDatePreset = setHistoryDatePreset;
    window.onHistorySpecificDateChange = onHistorySpecificDateChange;
    window.onHistoryDateRangeChange = onHistoryDateRangeChange;
    window.resetHistoryFilters = resetHistoryFilters;
    window.toggleHistoryProducts = toggleHistoryProducts;
    window.renderHistoryTable = renderHistoryTable;
    window.exportHistoryExcel = exportHistoryExcel;
    window.exportHistoryCSV = exportHistoryCSV;
    window.openClearHistoryModal = openClearHistoryModal;
    window.closeClearHistoryModal = closeClearHistoryModal;
    window.confirmClearHistory = confirmClearHistory;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        getLocalYMD,
        getPresetDateBounds,
        getHistoryStatusLabel,
        getArchiveActionLabel,
        getFilteredHistoryRecords,
        buildHistoryExportRows,
        buildCsvWithBom
    };
}
