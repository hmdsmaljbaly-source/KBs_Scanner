window.addEventListener('DOMContentLoaded', () => {
    if (typeof lucide !== 'undefined') lucide.createIcons();
    if (initFirebase()) { setupRealtimeSync(); }
    let savedName = localStorage.getItem('kb_worker_name');
    if (!savedName) { savedName = 'عامل-' + Math.floor(100 + Math.random() * 900); localStorage.setItem('kb_worker_name', savedName); }
    workerName = savedName; document.getElementById('worker-name-input').value = workerName;
    detectCameras();
});

window.switchTab = (tabId) => {
    document.querySelectorAll('.tab-btn').forEach(b => b.className = "tab-btn px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all duration-200 text-white hover:bg-white/10");
    let targetBtnId = "tab-upload";
    if(tabId === 'returns-tab') targetBtnId = "tab-returns";
    if(tabId === 'scanner') targetBtnId = "tab-scanner";
    if(tabId === 'reports') targetBtnId = "tab-reports";

    const btn = document.getElementById(targetBtnId); 
    if(btn) btn.className = "tab-btn px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all duration-200 bg-white text-rose-700 shadow-sm";
    
    document.getElementById('section-upload').classList.add('hidden'); 
    document.getElementById('section-returns-tab').classList.add('hidden'); 
    document.getElementById('section-scanner').classList.add('hidden'); 
    document.getElementById('section-reports').classList.add('hidden');
    
    document.getElementById(`section-${tabId}`).classList.remove('hidden');
    if (tabId === 'scanner') { startScanning(); } else { stopScanning(); }
};

function saveWorkerName(name) {
    const cleanName = name.trim();
    if (cleanName) { workerName = cleanName; localStorage.setItem('kb_worker_name', workerName); showNotification(`تم حفظ الاسم: ${workerName}`); }
}

function updateStats() {
    const total = orders.length;
    const shippedOrders = orders.filter(o => o.status === 'Shipped');
    const shipped = shippedOrders.length; const pending = total - shipped;
    let totalCod = 0; shippedOrders.forEach(o => { let num = parseFloat(o.cod); if(!isNaN(num)) totalCod += num; });

    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-shipped').textContent = shipped;
    document.getElementById('stat-pending').textContent = pending;
    document.getElementById('stat-cod').textContent = totalCod.toLocaleString() + ' ج';
    
    const retTotal = returnsList.length;
    const retScanned = returnsList.filter(r => r.status === 'Shipped').length;
    document.getElementById('stat-returns-total').textContent = retTotal;
    document.getElementById('stat-returns-scanned').textContent = retScanned;

    const scanCountEl = document.getElementById('scanner-count');
    if(scanCountEl) scanCountEl.textContent = (shipped + retScanned);
    const badgeEl = document.getElementById('badge-missing-count');
    if(badgeEl) badgeEl.textContent = `${pending} معلقة`;
}

function renderOrdersTable() {
    const tbody = document.getElementById('orders-table-body'); tbody.innerHTML = '';
    if (orders.length === 0) { tbody.innerHTML = `<tr><td colspan="7" class="p-8 text-center text-slate-400">في انتظار الرفع السحابي للأوردرات...</td></tr>`; return; }
    const sorted = [...orders].sort((a, b) => (b.scanTime || '').localeCompare(a.scanTime || ''));
    sorted.forEach(order => {
        const tr = document.createElement('tr'); tr.className = "hover:bg-slate-50 transition-colors text-xs";
        const statusBadge = order.status === 'Shipped' ? `<span class="text-emerald-600 font-bold">تم الشحن</span>` : `<span class="text-amber-500 font-bold animate-pulse">معلق</span>`;
        
        let codDisplay = 'N/A';
        if (order.cod !== undefined && order.cod !== null && order.cod !== 0 && order.cod !== '0' && String(order.cod).toLowerCase() !== 'n/a' && String(order.cod).toLowerCase() !== 'undefined') {
            codDisplay = `<span class="text-rose-600 font-bold">${order.cod} ج</span>`;
        } else {
            codDisplay = '<span class="text-slate-400">N/A</span>';
        }

        const noteInput = `<input type="text" class="live-note-input" value="${order.notes || ''}" placeholder="أضف ملاحظة..." onkeyup="saveLiveNote('${order.trackingNumber}', this.value, 'orders')">`;

        tr.innerHTML = `
            <td class="p-2.5 font-bold">${order.orderId}</td>
            <td class="p-2.5 font-mono">${order.trackingNumber}</td>
            <td class="p-2.5">${codDisplay}</td>
            <td class="p-2.5">${noteInput}</td>
            <td class="p-2.5">${statusBadge}</td>
            <td class="p-2.5 text-center font-bold text-slate-600">${order.scannedBy || '—'}</td>
            <td class="p-2.5 text-center font-mono text-slate-400">${order.scanTime || '—'}</td>
        `;
        tbody.appendChild(tr);
    });
}

function renderReturnsTable() {
    const tbody = document.getElementById('returns-table-body'); tbody.innerHTML = '';
    if (returnsList.length === 0) { tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-400">في انتظار رفع شيت المرتجعات...</td></tr>`; return; }
    const sorted = [...returnsList].sort((a, b) => (b.scanTime || '').localeCompare(a.scanTime || ''));
    sorted.forEach(ret => {
        const tr = document.createElement('tr'); tr.className = "hover:bg-slate-50 transition-colors text-xs";
        const statusBadge = ret.status === 'Shipped' ? `<span class="text-purple-600 font-bold">✓ تم الاستلام</span>` : `<span class="text-amber-500 font-bold animate-pulse">لم يستلم</span>`;
        const noteInput = `<input type="text" class="live-note-input" value="${ret.notes || ''}" placeholder="ملاحظة مرتجع..." onkeyup="saveLiveNote('${ret.trackingNumber}', this.value, 'returns')">`;

        tr.innerHTML = `
            <td class="p-2.5 font-bold text-amber-800">${ret.orderId}</td>
            <td class="p-2.5 font-mono">${ret.trackingNumber}</td>
            <td class="p-2.5">${noteInput}</td>
            <td class="p-2.5">${statusBadge}</td>
            <td class="p-2.5 text-center font-bold text-slate-600">${ret.scannedBy || '—'}</td>
            <td class="p-2.5 text-center font-mono text-slate-400">${ret.scanTime || '—'}</td>
        `;
        tbody.appendChild(tr);
    });
}

function updateMissingList() {
    const listContainer = document.getElementById('missing-orders-list'); if(!listContainer) return; listContainer.innerHTML = '';
    const missing = orders.filter(o => o.status === 'Pending');
    if (missing.length === 0) { listContainer.innerHTML = `<div class="text-center text-emerald-600 py-4 text-xs bg-emerald-50 rounded-xl">✨ كافة الطرود مشحونة!</div>`; return; }
    missing.forEach(item => {
        const div = document.createElement('div'); div.className = "bg-rose-50 border p-2 rounded-xl flex items-center justify-between text-xs";
        div.innerHTML = `<div><p class="font-extrabold text-slate-700">${item.orderId}</p><p class="font-mono text-[10px] text-slate-400">${item.trackingNumber}</p></div><span class="text-rose-600 font-bold">قيد الانتظار</span>`;
        listContainer.appendChild(div);
    });
}

function filterTable(tbodyId, val) { const clean = val.toLowerCase(); document.querySelectorAll(`#${tbodyId} tr`).forEach(r => { r.style.display = r.textContent.toLowerCase().includes(clean) ? '' : 'none'; }); }
function getFormattedTimestamp() { return new Date().toTimeString().split(' ')[0]; }
function showNotification(msg) { const div = document.createElement('div'); div.className = "fixed bottom-5 left-5 z-50 p-4 bg-slate-800 rounded-xl shadow-lg text-sm font-bold text-white transition-all transform duration-300 animate-bounce"; div.textContent = msg; document.body.appendChild(div); setTimeout(() => div.remove(), 3500); }
