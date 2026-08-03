window.switchTab = (tabId) => {
    document.querySelectorAll('.tab-btn').forEach(b => b.className = "tab-btn px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all duration-200 text-white hover:bg-white/10");
    let targetBtnId = "tab-upload";
    if(tabId === 'orders-management') targetBtnId = "tab-orders-management";
    if(tabId === 'returns-tab') targetBtnId = "tab-returns";
    if(tabId === 'scanner') targetBtnId = "tab-scanner";
    if(tabId === 'reports') targetBtnId = "tab-reports";

    const btn = document.getElementById(targetBtnId); 
    if(btn) btn.className = "tab-btn px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all duration-200 bg-white text-rose-700 shadow-sm";
    
    document.getElementById('section-upload').classList.add('hidden'); 
    document.getElementById('section-orders-management').classList.add('hidden'); 
    document.getElementById('section-returns-tab').classList.add('hidden'); 
    document.getElementById('section-scanner').classList.add('hidden'); 
    document.getElementById('section-reports').classList.add('hidden');
    
    const targetSec = document.getElementById(`section-${tabId}`);
    if(targetSec) targetSec.classList.remove('hidden');
    if (tabId === 'scanner') { startScanning(); } else { stopScanning(); }
    if (typeof lucide !== 'undefined') lucide.createIcons();
};

function initApp() {
    initCamera();
    const savedName = localStorage.getItem('kbs_worker_name');
    if(savedName) { workerName = savedName; const inp = document.getElementById('worker-name-input'); if(inp) inp.value = savedName; }
    else { const inp = document.getElementById('worker-name-input'); if(inp) inp.value = workerName; }

    const dropZone = document.getElementById('drop-zone');
    if (dropZone) {
        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('border-rose-500', 'bg-rose-50'); });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-rose-500', 'bg-rose-50'));
        dropZone.addEventListener('drop', (e) => { e.preventDefault(); dropZone.classList.remove('border-rose-500', 'bg-rose-50'); if (e.dataTransfer.files.length) { handleFileSelect({ target: { files: e.dataTransfer.files } }); } });
    }

    const dropZoneRet = document.getElementById('drop-zone-returns');
    if (dropZoneRet) {
        dropZoneRet.addEventListener('dragover', (e) => { e.preventDefault(); dropZoneRet.classList.add('border-amber-500', 'bg-amber-50'); });
        dropZoneRet.addEventListener('dragleave', () => dropZoneRet.classList.remove('border-amber-500', 'bg-amber-50'));
        dropZoneRet.addEventListener('drop', (e) => { e.preventDefault(); dropZoneRet.classList.remove('border-amber-500', 'bg-amber-50'); if (e.dataTransfer.files.length) { handleReturnsFileSelect({ target: { files: e.dataTransfer.files } }); } });
    }

    const fbReady = initFirebase();
    if(fbReady) {
        setupRealtimeSync();
        const pulse = document.getElementById('cloud-pulse'); const stText = document.getElementById('cloud-status-text');
        if(pulse && stText) { pulse.classList.remove('bg-amber-400'); pulse.classList.add('bg-emerald-400'); stText.textContent = "متصل بالسحابة اللحظية (أوردرات + مرتجعات)"; }
    } else {
        const pulse = document.getElementById('cloud-pulse'); const stText = document.getElementById('cloud-status-text');
        if(pulse && stText) { pulse.classList.remove('bg-amber-400', 'animate-pulse'); pulse.classList.add('bg-rose-500'); stText.textContent = "خطأ في الاتصال بالسحابة"; }
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function updateStats() {
    const total = orders.length; const shipped = orders.filter(o => o.status === 'Shipped').length; const pending = total - shipped;
    const codSum = orders.filter(o => o.status === 'Shipped' && typeof o.cod === 'number').reduce((sum, o) => sum + o.cod, 0);
    const totEl = document.getElementById('stat-total'); if(totEl) totEl.textContent = total;
    const shpEl = document.getElementById('stat-shipped'); if(shpEl) shpEl.textContent = shipped;
    const pndEl = document.getElementById('stat-pending'); if(pndEl) pndEl.textContent = pending;
    const codEl = document.getElementById('stat-cod'); if(codEl) codEl.textContent = codSum.toLocaleString('en-US') + " ج";

    const scanTotalEl = document.getElementById('stat-scanner-total'); if(scanTotalEl) scanTotalEl.textContent = total;
    const scanShippedEl = document.getElementById('stat-scanner-shipped'); if(scanShippedEl) scanShippedEl.textContent = shipped;
    const scanPendingEl = document.getElementById('stat-scanner-pending'); if(scanPendingEl) scanPendingEl.textContent = pending;

    const retTotal = returnsList.length; const retScanned = returnsList.filter(r => r.status === 'Shipped').length;
    const rTotEl = document.getElementById('stat-returns-total'); if(rTotEl) rTotEl.textContent = retTotal;
    const rScnEl = document.getElementById('stat-returns-scanned'); if(rScnEl) rScnEl.textContent = retScanned;
    const scCount = document.getElementById('scanner-count'); if(scCount) scCount.textContent = (shipped + retScanned);
}

function renderOrdersTable() {
    const tbody = document.getElementById('orders-table-body'); if (!tbody) return;
    tbody.innerHTML = '';
    if (orders.length === 0) { tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-400">في انتظار الرفع السحابي للأوردرات...</td></tr>`; return; }
    const sorted = [...orders].sort((a, b) => (b.scanTime || '').localeCompare(a.scanTime || ''));
    sorted.forEach((order, index) => {
        const tr = document.createElement('tr'); tr.className = "hover:bg-slate-50 transition-colors text-xs";
        const statusBadge = order.status === 'Shipped' ? `<span class="text-emerald-600 font-bold">تم الشحن</span>` : `<span class="text-amber-500 font-bold animate-pulse">معلق</span>`;
        
        const inputId = `note-input-up-${index}`;
        const btnId = `note-btn-up-${index}`;
        const noteCell = `
            <div class="flex items-center">
                <input type="text" id="${inputId}" class="live-note-input" value="${order.notes || ''}" placeholder="أضف ملاحظة..." oninput="onNoteInputChange('${btnId}')">
                <button id="${btnId}" class="note-save-btn hidden" onclick="saveLiveNoteManually('${order.trackingNumber}', '${inputId}', '${btnId}', 'orders')">حفظ 💾</button>
            </div>
        `;

        tr.innerHTML = `
            <td class="p-2.5 font-bold">${order.orderId}</td>
            <td class="p-2.5 font-mono">${order.trackingNumber}</td>
            <td class="p-2.5">${noteCell}</td>
            <td class="p-2.5">${statusBadge}</td>
            <td class="p-2.5 text-center font-bold text-slate-600">${order.scannedBy || '—'}</td>
            <td class="p-2.5 text-center font-mono text-slate-400">${order.scanTime || '—'}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderOrdersManagementTable() {
    const tbody = document.getElementById('orders-mgmt-table-body'); if (!tbody) return;
    tbody.innerHTML = '';
    if (orders.length === 0) { tbody.innerHTML = `<tr><td colspan="8" class="p-8 text-center text-slate-400">لا يوجد أوردرات في النظام حالياً...</td></tr>`; return; }
    const sorted = [...orders].sort((a, b) => (b.scanTime || '').localeCompare(a.scanTime || ''));
    sorted.forEach((order, index) => {
        const tr = document.createElement('tr'); tr.className = "hover:bg-slate-50 transition-colors text-xs";
        if (order.isLeo) tr.classList.add('bg-amber-50/60');

        const statusBadge = order.status === 'Shipped' ? `<span class="text-emerald-600 font-bold">تم الشحن</span>` : `<span class="text-amber-500 font-bold animate-pulse">معلق</span>`;
        
        let codDisplay = 'N/A';
        if (order.cod !== undefined && order.cod !== null && order.cod !== 0 && order.cod !== '0' && String(order.cod).toLowerCase() !== 'n/a' && String(order.cod).toLowerCase() !== 'undefined') {
            codDisplay = `<span class="text-rose-600 font-bold">${order.cod} ج</span>`;
        } else {
            codDisplay = '<span class="text-slate-400">N/A</span>';
        }

        const inputId = `note-input-mgmt-${index}`;
        const btnId = `note-btn-mgmt-${index}`;
        const noteCell = `
            <div class="flex items-center">
                <input type="text" id="${inputId}" class="live-note-input" value="${order.notes || ''}" placeholder="أضف ملاحظة..." oninput="onNoteInputChange('${btnId}')">
                <button id="${btnId}" class="note-save-btn hidden" onclick="saveLiveNoteManually('${order.trackingNumber}', '${inputId}', '${btnId}', 'orders')">حفظ 💾</button>
            </div>
        `;

        const leoCheckbox = `
            <label class="inline-flex items-center cursor-pointer">
                <input type="checkbox" class="sr-only peer" ${order.isLeo ? 'checked' : ''} onchange="toggleLeoFlag('${order.trackingNumber}', ${!!order.isLeo})">
                <div class="relative w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                <span class="ms-1.5 font-bold text-[11px] ${order.isLeo ? 'text-amber-700' : 'text-slate-400'}">${order.isLeo ? 'LEO نشط' : 'عادي'}</span>
            </label>
        `;

        tr.innerHTML = `
            <td class="p-2.5 font-bold">${order.orderId}</td>
            <td class="p-2.5 font-mono">${order.trackingNumber}</td>
            <td class="p-2.5">${codDisplay}</td>
            <td class="p-2.5 font-medium text-slate-700 max-w-[150px] truncate" title="${order.products || 'N/A'}">${order.products || 'N/A'}</td>
            <td class="p-2.5">${noteCell}</td>
            <td class="p-2.5">${statusBadge}</td>
            <td class="p-2.5">${leoCheckbox}</td>
            <td class="p-2.5 text-center font-mono text-[10px] text-slate-400">${order.scannedBy || '—'} ${order.scanTime ? ('| ' + order.scanTime) : ''}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderReturnsTable() {
    const tbody = document.getElementById('returns-table-body'); if (!tbody) return;
    tbody.innerHTML = '';
    if (returnsList.length === 0) { tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-400">في انتظار رفع شيت المرتجعات...</td></tr>`; return; }
    const sorted = [...returnsList].sort((a, b) => (b.scanTime || '').localeCompare(a.scanTime || ''));
    sorted.forEach((ret, index) => {
        const tr = document.createElement('tr'); tr.className = "hover:bg-slate-50 transition-colors text-xs";
        const statusBadge = ret.status === 'Shipped' ? `<span class="text-purple-600 font-bold">✓ تم الاستلام</span>` : `<span class="text-amber-500 font-bold animate-pulse">لم يستلم</span>`;
        
        const inputId = `note-input-ret-${index}`;
        const btnId = `note-btn-ret-${index}`;
        const noteCell = `
            <div class="flex items-center">
                <input type="text" id="${inputId}" class="live-note-input" value="${ret.notes || ''}" placeholder="ملاحظة مرتجع..." oninput="onNoteInputChange('${btnId}')">
                <button id="${btnId}" class="note-save-btn hidden" onclick="saveLiveNoteManually('${ret.trackingNumber}', '${inputId}', '${btnId}', 'returns')">حفظ 💾</button>
            </div>
        `;

        tr.innerHTML = `
            <td class="p-2.5 font-bold text-amber-800">${ret.orderId}</td>
            <td class="p-2.5 font-mono">${ret.trackingNumber}</td>
            <td class="p-2.5">${noteCell}</td>
            <td class="p-2.5">${statusBadge}</td>
            <td class="p-2.5 text-center font-bold text-slate-600">${ret.scannedBy || '—'}</td>
            <td class="p-2.5 text-center font-mono text-slate-400">${ret.scanTime || '—'}</td>
        `;
        tbody.appendChild(tr);
    });
}

function filterTable(tableBodyId, val) {
    const clean = val.toLowerCase().trim();
    document.querySelectorAll(`#${tableBodyId} tr`).forEach(r => {
        const text = r.textContent.toLowerCase();
        r.style.display = text.includes(clean) ? '' : 'none';
    });
}

function filterOrdersMgmtTable(val) {
    const clean = val.toLowerCase().trim();
    document.querySelectorAll('#orders-mgmt-table-body tr').forEach(r => {
        const text = r.textContent.toLowerCase();
        r.style.display = text.includes(clean) ? '' : 'none';
    });
}

function updateMissingList() {
    const container = document.getElementById('missing-orders-list'); const badge = document.getElementById('badge-missing-count');
    if(!container || !badge) return;
    const missing = orders.filter(o => o.status !== 'Shipped'); badge.textContent = `${missing.length} معلقة`; container.innerHTML = '';
    if (missing.length === 0) { container.innerHTML = `<div class="text-center text-slate-400 py-6 text-xs">لا يوجد أوردرات معلقة حالياً.</div>`; return; }
    missing.forEach(o => {
        const item = document.createElement('div'); item.className = "flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-mono";
        item.innerHTML = `
            <div class="flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                <span class="font-bold text-slate-800">${o.orderId}</span>
                <span class="text-slate-400">|</span>
                <span class="text-rose-600">${o.trackingNumber}</span>
            </div>
            <span class="bg-white px-2 py-0.5 rounded text-[10px] border border-slate-200 text-slate-600 font-sans font-bold">قيد الانتظار</span>
        `;
        container.appendChild(item);
    });
}

function showNotification(msg) {
    let el = document.getElementById('temp-notif');
    if (!el) { el = document.createElement('div'); el.id = 'temp-notif'; el.className = 'fixed top-4 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white px-6 py-3 rounded-full text-xs font-bold shadow-2xl z-50 backdrop-blur-sm border border-white/10 flex items-center gap-2'; document.body.appendChild(el); }
    el.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span><span>${msg}</span>`; el.style.opacity = '1'; el.style.display = 'flex';
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.style.display = 'none', 300); }, 3500);
}

function saveWorkerName(name) {
    workerName = name ? name.trim() : "عامل المخزن"; localStorage.setItem('kbs_worker_name', workerName);
    showNotification(`تم اعتماد الاسم: ${workerName}`);
}

function getFormattedTimestamp() {
    const d = new Date(); const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0'); const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

window.addEventListener('DOMContentLoaded', () => { initApp(); });
