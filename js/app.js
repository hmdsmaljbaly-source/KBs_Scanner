window.switchTab = (tabId) => {
    try {
        document.querySelectorAll('.tab-btn').forEach(b => b.className = "tab-btn px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all duration-200 text-white hover:bg-white/10");
        let targetBtnId = "tab-upload";
        if(tabId === 'orders-management') targetBtnId = "tab-orders-management";
        if(tabId === 'returns-tab') targetBtnId = "tab-returns";
        if(tabId === 'scanner') targetBtnId = "tab-scanner";
        if(tabId === 'reports') targetBtnId = "tab-reports";
        if(tabId === 'history') targetBtnId = "tab-history";

        const btn = document.getElementById(targetBtnId); 
        if(btn) btn.className = "tab-btn px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-all duration-200 bg-white text-rose-700 shadow-sm";
        
        const secUpload = document.getElementById('section-upload'); if (secUpload) secUpload.classList.add('hidden'); 
        const secMgmt = document.getElementById('section-orders-management'); if (secMgmt) secMgmt.classList.add('hidden'); 
        const secRet = document.getElementById('section-returns-tab'); if (secRet) secRet.classList.add('hidden'); 
        const secScan = document.getElementById('section-scanner'); if (secScan) secScan.classList.add('hidden'); 
        const secRep = document.getElementById('section-reports'); if (secRep) secRep.classList.add('hidden');
        const secHist = document.getElementById('section-history'); if (secHist) secHist.classList.add('hidden');
        
        const targetSec = document.getElementById(`section-${tabId}`);
        if(targetSec) targetSec.classList.remove('hidden');
        
        const mainEl = document.querySelector('main');
        if (mainEl) {
            if (tabId === 'orders-management' || tabId === 'history') {
                mainEl.className = "flex-grow max-w-full w-full mx-auto p-4 sm:px-6";
            } else {
                mainEl.className = "flex-grow max-w-7xl w-full mx-auto p-4";
            }
        }

        if (tabId === 'history' && typeof renderHistoryTable === 'function') { renderHistoryTable(); }
        if (tabId === 'scanner') { startScanning(); } else { stopScanning(); }
        if (tabId !== 'returns-tab' && typeof stopReturnsScanner === 'function') { stopReturnsScanner(); }
        if (typeof lucide !== 'undefined') lucide.createIcons();
    } catch (e) { console.error("Error switching tab:", e); }
};

function initApp() {
    try {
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
    } catch (e) { console.error("Error initializing app:", e); }
}

function updateStats() {
    try {
        const validOrders = Array.isArray(orders) ? orders.filter(Boolean) : [];
        const total = validOrders.length; const shipped = validOrders.filter(o => o && o.status === 'Shipped').length; const pending = total - shipped;
        const codSum = validOrders.filter(o => o && o.status === 'Shipped' && typeof o.cod === 'number').reduce((sum, o) => sum + o.cod, 0);
        const totEl = document.getElementById('stat-total'); if(totEl) totEl.textContent = total;
        const shpEl = document.getElementById('stat-shipped'); if(shpEl) shpEl.textContent = shipped;
        const pndEl = document.getElementById('stat-pending'); if(pndEl) pndEl.textContent = pending;
        const codEl = document.getElementById('stat-cod'); if(codEl) codEl.textContent = codSum.toLocaleString('en-US') + " ج";

        const scanTotalEl = document.getElementById('stat-scanner-total'); if(scanTotalEl) scanTotalEl.textContent = total;
        const scanShippedEl = document.getElementById('stat-scanner-shipped'); if(scanShippedEl) scanShippedEl.textContent = shipped;
        const scanPendingEl = document.getElementById('stat-scanner-pending'); if(scanPendingEl) scanPendingEl.textContent = pending;

        const validReturns = Array.isArray(returnsList) ? returnsList.filter(Boolean) : [];
        const retTotal = validReturns.length; const retScanned = validReturns.filter(r => r && r.status === 'Shipped').length;
        const rTotEl = document.getElementById('stat-returns-total'); if(rTotEl) rTotEl.textContent = retTotal;
        const rScnEl = document.getElementById('stat-returns-scanned'); if(rScnEl) rScnEl.textContent = retScanned;
        const scCount = document.getElementById('scanner-count'); if(scCount) scCount.textContent = (shipped + retScanned);
    } catch (e) { console.error("Error updating stats:", e); }
}

function renderOrdersTable() {
    try {
        const tbody = document.getElementById('orders-table-body'); if (!tbody) return;
        tbody.innerHTML = '';
        if (!Array.isArray(orders) || orders.length === 0) { tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-400">في انتظار الرفع السحابي للأوردرات...</td></tr>`; return; }
        const sorted = [...orders].filter(Boolean).sort((a, b) => {
            const tA = (a && a.scanTime) ? String(a.scanTime) : '';
            const tB = (b && b.scanTime) ? String(b.scanTime) : '';
            return tB.localeCompare(tA);
        });
        sorted.forEach((order, index) => {
            if (!order) return;
            const tr = document.createElement('tr'); tr.className = "hover:bg-slate-50 transition-colors text-xs";
            const statusSafe = order.status ? String(order.status) : 'Pending';
            const statusBadge = statusSafe === 'Shipped' ? `<span class="text-emerald-600 font-bold">تم الشحن</span>` : `<span class="text-amber-500 font-bold animate-pulse">معلق</span>`;
            
            const trackingSafe = order.trackingNumber ? String(order.trackingNumber).trim() : '';
            const notesSafe = (order.notes !== undefined && order.notes !== null) ? String(order.notes) : '';
            const inputId = `note-input-up-${index}`;
            const btnId = `note-btn-up-${index}`;
            const noteCell = `
                <div class="flex items-center">
                    <input type="text" id="${inputId}" class="live-note-input" value="${notesSafe.replace(/"/g, '&quot;')}" placeholder="أضف ملاحظة..." oninput="onNoteInputChange('${btnId}')">
                    <button id="${btnId}" class="note-save-btn hidden" type="button" onclick="saveLiveNoteManually('${trackingSafe.replace(/'/g, "\\'")}', '${inputId}', '${btnId}', 'orders')">حفظ 💾</button>
                </div>
            `;

            tr.innerHTML = `
                <td class="p-2.5 font-bold">${order.orderId ? String(order.orderId) : '—'}</td>
                <td class="p-2.5 font-mono">${trackingSafe}</td>
                <td class="p-2.5">${noteCell}</td>
                <td class="p-2.5">${statusBadge}</td>
                <td class="p-2.5 text-center font-bold text-slate-600">${order.scannedBy || '—'}</td>
                <td class="p-2.5 text-center font-mono text-slate-400">${order.scanTime || '—'}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (e) { console.error("Error rendering orders table:", e); }
}

function toggleOrderProducts(btn, extraCount, forceState = null) {
    try {
        const container = btn.closest('.prod-list-container');
        if (!container) return;
        const currentExpanded = btn.getAttribute('data-expanded') === 'true';
        const newExpanded = forceState !== null ? forceState : !currentExpanded;
        
        container.querySelectorAll('.prod-extra-card').forEach(card => {
            if (newExpanded) {
                card.classList.remove('hidden');
            } else {
                card.classList.add('hidden');
            }
        });

        btn.setAttribute('data-expanded', newExpanded ? 'true' : 'false');
        if (newExpanded) {
            btn.innerHTML = `▲ إخفاء (${extraCount}) منتجات`;
            btn.classList.add('bg-rose-50', 'text-rose-700', 'border-rose-200');
            btn.classList.remove('bg-slate-100', 'text-slate-700', 'border-slate-200');
        } else {
            btn.innerHTML = `+ إظهار (${extraCount}) منتجات إضافية`;
            btn.classList.remove('bg-rose-50', 'text-rose-700', 'border-rose-200');
            btn.classList.add('bg-slate-100', 'text-slate-700', 'border-slate-200');
        }
    } catch (e) {
        console.error("Error toggling order products:", e);
    }
}
window.toggleOrderProducts = toggleOrderProducts;

function renderOrdersManagementTable() {
    try {
        const tbody = document.getElementById('orders-mgmt-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';
        if (!Array.isArray(orders) || orders.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="p-8 text-center text-slate-400">لا يوجد أوردرات في النظام حالياً...</td></tr>`;
            return;
        }
        const sorted = [...orders].filter(Boolean).sort((a, b) => {
            const tA = (a && a.scanTime) ? String(a.scanTime) : '';
            const tB = (b && b.scanTime) ? String(b.scanTime) : '';
            return tB.localeCompare(tA);
        });

        sorted.forEach((order, index) => {
            if (!order) return;
            const tr = document.createElement('tr');
            tr.className = "hover:bg-slate-50 transition-colors text-xs";
            
            const isLeoActive = Boolean(order.isLeo === true || order.isLeo === 'true');
            if (isLeoActive) tr.classList.add('bg-amber-50/60');

            const orderIdSafe = order.orderId ? String(order.orderId).trim() : '—';
            const trackingSafe = order.trackingNumber ? String(order.trackingNumber).trim() : '';
            const statusSafe = order.status ? String(order.status) : 'Pending';
            
            tr.setAttribute('data-status', statusSafe === 'Shipped' ? 'Shipped' : 'Pending');
            tr.setAttribute('data-leo', isLeoActive ? 'active' : 'normal');

            const notesSafe = (order.notes !== undefined && order.notes !== null) ? String(order.notes) : '';
            const scannedBySafe = order.scannedBy ? String(order.scannedBy) : '—';
            const scanTimeSafe = order.scanTime ? String(order.scanTime) : '';

            const statusBadge = statusSafe === 'Shipped' ? `<span class="text-emerald-600 font-bold">تم الشحن</span>` : `<span class="text-amber-500 font-bold animate-pulse">معلق</span>`;
            
            let codDisplay = '<span class="text-slate-400">N/A</span>';
            if (order.cod !== undefined && order.cod !== null && order.cod !== 0 && order.cod !== '0' && String(order.cod).toLowerCase() !== 'n/a' && String(order.cod).toLowerCase() !== 'undefined') {
                codDisplay = `<span class="text-rose-600 font-bold">${order.cod} ج</span>`;
            }

            // ================= تصميم بطاقات المنتجات القابلة للطي (Collapsible Product Cards UI) =================
            let productsUI = '<span class="text-slate-400 font-mono text-[11px]">N/A</span>';
            const prodList = (order.parsedProducts && Array.isArray(order.parsedProducts) && order.parsedProducts.length > 0)
                ? order.parsedProducts
                : (typeof window.parseDescriptionToProducts === 'function' && order.products)
                    ? window.parseDescriptionToProducts(String(order.products))
                    : [];

            if (prodList && prodList.length > 0) {
                const hasExtra = prodList.length > 2;
                const extraCount = prodList.length - 2;
                productsUI = `<div class="space-y-1.5 min-w-[240px] max-w-[360px] my-1 prod-list-container" data-extra-count="${extraCount}">`;
                
                prodList.forEach((p, pIdx) => {
                    const nameSafe = p.name ? String(p.name).replace(/"/g, '&quot;') : '—';
                    const condSafe = p.condition ? String(p.condition).replace(/"/g, '&quot;') : '';
                    const qtySafe = p.quantity ? String(p.quantity) : '1';
                    
                    let condBadge = '';
                    if (condSafe) {
                        const isNoBox = condSafe.toLowerCase().includes('no box') || condSafe.includes('بدون') || condSafe.toLowerCase().includes('damage');
                        const badgeStyle = isNoBox ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-amber-50 text-amber-800 border-amber-200';
                        condBadge = `<span class="inline-block border text-[10px] px-2 py-0.5 rounded-md font-bold mt-1 shadow-2xs ${badgeStyle}">${condSafe}</span>`;
                    }

                    const isExtra = pIdx >= 2;
                    const extraClass = isExtra ? 'hidden prod-extra-card' : '';

                    productsUI += `
                        <div class="prod-card ${extraClass} p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-start justify-between gap-2.5 shadow-2xs hover:bg-white hover:border-rose-300 transition-all text-right">
                            <div class="flex-1 min-w-0">
                                <div class="font-bold text-slate-800 text-xs leading-tight font-sans break-words prod-name-text">${nameSafe}</div>
                                ${condBadge}
                            </div>
                            <span class="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 self-start shadow-2xs">العدد: ${qtySafe}</span>
                        </div>
                    `;
                });

                if (hasExtra) {
                    productsUI += `
                        <button type="button" onclick="toggleOrderProducts(this, ${extraCount})" data-expanded="false" class="prod-toggle-btn w-full py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-lg text-[11px] transition-all flex items-center justify-center gap-1 mt-1 shadow-2xs border border-slate-200">
                            + إظهار (${extraCount}) منتجات إضافية
                        </button>
                    `;
                }

                productsUI += '</div>';
            } else if (order.products && String(order.products).trim() !== 'N/A' && String(order.products).trim() !== 'undefined') {
                productsUI = `<span class="font-medium text-slate-700 break-words">${String(order.products)}</span>`;
            }

            const inputId = `note-input-mgmt-${index}`;
            const btnId = `note-btn-mgmt-${index}`;
            const noteCell = `
                <div class="flex items-center">
                    <input type="text" id="${inputId}" class="live-note-input" value="${notesSafe.replace(/"/g, '&quot;')}" placeholder="أضف ملاحظة..." oninput="onNoteInputChange('${btnId}')">
                    <button id="${btnId}" class="note-save-btn hidden" type="button" onclick="saveLiveNoteManually('${trackingSafe.replace(/'/g, "\\'")}', '${inputId}', '${btnId}', 'orders')">حفظ 💾</button>
                </div>
            `;

            const checkId = `leo-chk-${index}`;
            const leoCheckbox = `
                <label class="inline-flex items-center cursor-pointer">
                    <input type="checkbox" id="${checkId}" class="sr-only peer" ${isLeoActive ? 'checked' : ''} onchange="toggleLeoFlag('${trackingSafe.replace(/'/g, "\\'")}', ${isLeoActive}, this)">
                    <div class="relative w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                    <span class="ms-1.5 font-bold text-[11px] leo-status-text ${isLeoActive ? 'text-amber-700' : 'text-slate-400'}">${isLeoActive ? 'LEO نشط' : 'عادي'}</span>
                </label>
            `;

            tr.innerHTML = `
                <td class="p-2.5 font-bold align-top pt-3">${orderIdSafe}</td>
                <td class="p-2.5 font-mono align-top pt-3">${trackingSafe}</td>
                <td class="p-2.5 align-top pt-3">${codDisplay}</td>
                <td class="p-2.5 align-top">${productsUI}</td>
                <td class="p-2.5 align-top pt-3">${noteCell}</td>
                <td class="p-2.5 align-top pt-3">${statusBadge}</td>
                <td class="p-2.5 align-top pt-3">${leoCheckbox}</td>
                <td class="p-2.5 text-center font-mono text-[10px] text-slate-400 align-top pt-3">${scannedBySafe} ${scanTimeSafe ? ('| ' + scanTimeSafe) : ''}</td>
            `;
            tbody.appendChild(tr);
        });
        if (typeof window.filterOrdersMgmtTable === 'function') window.filterOrdersMgmtTable();
    } catch (err) {
        console.error("Error rendering orders management table:", err);
    }
}

function renderReturnsTable() {
    try {
        const tbody = document.getElementById('returns-table-body'); if (!tbody) return;
        tbody.innerHTML = '';
        if (!Array.isArray(returnsList) || returnsList.length === 0) { tbody.innerHTML = `<tr><td colspan="6" class="p-8 text-center text-slate-400">في انتظار رفع شيت المرتجعات...</td></tr>`; return; }
        const sorted = [...returnsList].filter(Boolean).sort((a, b) => {
            const tA = (a && a.scanTime) ? String(a.scanTime) : '';
            const tB = (b && b.scanTime) ? String(b.scanTime) : '';
            return tB.localeCompare(tA);
        });
        sorted.forEach((ret, index) => {
            if (!ret) return;
            const tr = document.createElement('tr'); tr.className = "hover:bg-slate-50 transition-colors text-xs";
            const statusSafe = ret.status ? String(ret.status) : 'Pending';
            const statusBadge = statusSafe === 'Shipped' ? `<span class="text-purple-600 font-bold">✓ تم الاستلام</span>` : `<span class="text-amber-500 font-bold animate-pulse">لم يستلم</span>`;
            
            const trackingSafe = ret.trackingNumber ? String(ret.trackingNumber).trim() : '';
            const notesSafe = (ret.notes !== undefined && ret.notes !== null) ? String(ret.notes) : '';
            const inputId = `note-input-ret-${index}`;
            const btnId = `note-btn-ret-${index}`;
            const noteCell = `
                <div class="flex items-center">
                    <input type="text" id="${inputId}" class="live-note-input" value="${notesSafe.replace(/"/g, '&quot;')}" placeholder="ملاحظة مرتجع..." oninput="onNoteInputChange('${btnId}')">
                    <button id="${btnId}" class="note-save-btn hidden" type="button" onclick="saveLiveNoteManually('${trackingSafe.replace(/'/g, "\\'")}', '${inputId}', '${btnId}', 'returns')">حفظ 💾</button>
                </div>
            `;

            tr.innerHTML = `
                <td class="p-2.5 font-bold text-amber-800">${ret.orderId ? String(ret.orderId) : '—'}</td>
                <td class="p-2.5 font-mono">${trackingSafe}</td>
                <td class="p-2.5">${noteCell}</td>
                <td class="p-2.5">${statusBadge}</td>
                <td class="p-2.5 text-center font-bold text-slate-600">${ret.scannedBy || '—'}</td>
                <td class="p-2.5 text-center font-mono text-slate-400">${ret.scanTime || '—'}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (e) { console.error("Error rendering returns table:", e); }
}

function filterTable(tableBodyId, val) {
    try {
        const clean = val.toLowerCase().trim();
        document.querySelectorAll(`#${tableBodyId} tr`).forEach(r => {
            let text = r.textContent.toLowerCase();
            r.querySelectorAll('input[type="text"]').forEach(inp => {
                if (inp && inp.value) text += " " + inp.value.toLowerCase();
            });
            r.style.display = text.includes(clean) ? '' : 'none';
        });
    } catch (e) {}
}

function filterOrdersMgmtTable(val) {
    try {
        const searchInput = document.getElementById('search-mgmt-input');
        const query = (typeof val === 'string') ? val : (searchInput ? searchInput.value : '');
        const clean = query ? query.toLowerCase().trim() : "";
        const isSearching = clean.length > 0;

        const statusSelect = document.getElementById('filter-mgmt-status');
        const leoSelect = document.getElementById('filter-mgmt-leo');
        const statusFilter = statusSelect ? statusSelect.value : 'all';
        const leoFilter = leoSelect ? leoSelect.value : 'all';

        document.querySelectorAll('#orders-mgmt-table-body tr').forEach(r => {
            let matchesStatus = true;
            if (statusFilter === 'Shipped') {
                matchesStatus = r.getAttribute('data-status') === 'Shipped' || r.textContent.includes('تم الشحن');
            } else if (statusFilter === 'Pending') {
                matchesStatus = r.getAttribute('data-status') === 'Pending' || r.textContent.includes('معلق');
            }

            let matchesLeo = true;
            if (leoFilter !== 'all') {
                const chk = r.querySelector('input[type="checkbox"]');
                const isLeo = chk ? chk.checked : (r.getAttribute('data-leo') === 'active');
                if (leoFilter === 'leo_active') matchesLeo = isLeo;
                else if (leoFilter === 'leo_normal') matchesLeo = !isLeo;
            }

            let content = r.textContent.toLowerCase();
            r.querySelectorAll('input[type="text"]').forEach(inp => {
                if (inp && inp.value) content += " " + inp.value.toLowerCase();
            });
            
            const rowMatches = isSearching ? content.includes(clean) : true;
            const finalShow = matchesStatus && matchesLeo && rowMatches;
            r.style.display = finalShow ? '' : 'none';

            // ================= Search Highlighting & Auto-Expand Logic =================
            const container = r.querySelector('.prod-list-container');
            if (!container) return;
            const toggleBtn = container.querySelector('.prod-toggle-btn');
            const extraCount = parseInt(container.getAttribute('data-extra-count') || '0', 10);

            if (!isSearching) {
                container.querySelectorAll('.prod-card').forEach(card => {
                    card.className = card.className.replace(/\bbg-amber-100\b|\bborder-amber-400\b|\btext-amber-950\b|\bring-2\b|\bring-amber-300\b|\bshadow-md\b|\bglowing-highlight\b/g, '').trim();
                    if (!card.classList.contains('bg-slate-50')) card.classList.add('bg-slate-50');
                    if (!card.classList.contains('border-slate-200')) card.classList.add('border-slate-200');
                    if (!card.classList.contains('shadow-2xs')) card.classList.add('shadow-2xs');
                    const nameEl = card.querySelector('.prod-name-text');
                    if (nameEl) {
                        nameEl.classList.remove('text-amber-950', 'font-extrabold');
                        if (!nameEl.classList.contains('text-slate-800')) nameEl.classList.add('text-slate-800');
                    }
                });
                if (toggleBtn) {
                    toggleOrderProducts(toggleBtn, extraCount, false);
                }
            } else if (rowMatches) {
                let matchedInExtra = false;
                container.querySelectorAll('.prod-card').forEach(card => {
                    const cardText = card.textContent.toLowerCase();
                    const isCardMatch = cardText.includes(clean);
                    const nameEl = card.querySelector('.prod-name-text');

                    if (isCardMatch) {
                        card.classList.remove('bg-slate-50', 'border-slate-200', 'shadow-2xs');
                        card.classList.add('bg-amber-100', 'border-amber-400', 'text-amber-950', 'font-extrabold', 'ring-2', 'ring-amber-300', 'shadow-md', 'glowing-highlight');
                        if (nameEl) {
                            nameEl.classList.remove('text-slate-800');
                            nameEl.classList.add('text-amber-950', 'font-extrabold');
                        }
                        if (card.classList.contains('prod-extra-card')) {
                            matchedInExtra = true;
                        }
                    } else {
                        card.className = card.className.replace(/\bbg-amber-100\b|\bborder-amber-400\b|\btext-amber-950\b|\bring-2\b|\bring-amber-300\b|\bshadow-md\b|\bglowing-highlight\b/g, '').trim();
                        if (!card.classList.contains('bg-slate-50')) card.classList.add('bg-slate-50');
                        if (!card.classList.contains('border-slate-200')) card.classList.add('border-slate-200');
                        if (!card.classList.contains('shadow-2xs')) card.classList.add('shadow-2xs');
                        if (nameEl) {
                            nameEl.classList.remove('text-amber-950', 'font-extrabold');
                            if (!nameEl.classList.contains('text-slate-800')) nameEl.classList.add('text-slate-800');
                        }
                    }
                });

                if (matchedInExtra && toggleBtn) {
                    toggleOrderProducts(toggleBtn, extraCount, true);
                }
            }
        });
    } catch (e) {
        console.error("Error in filterOrdersMgmtTable:", e);
    }
}
window.filterOrdersMgmtTable = filterOrdersMgmtTable;
window.filterOrdersManagementTable = filterOrdersMgmtTable;

function updateMissingList() {
    try {
        const container = document.getElementById('missing-orders-list'); const badge = document.getElementById('badge-missing-count');
        if(!container || !badge) return;
        const validOrders = Array.isArray(orders) ? orders.filter(Boolean) : [];
        const missing = validOrders.filter(o => o.status !== 'Shipped'); badge.textContent = `${missing.length} معلقة`; container.innerHTML = '';
        if (missing.length === 0) { container.innerHTML = `<div class="text-center text-slate-400 py-6 text-xs">لا يوجد أوردرات معلقة حالياً.</div>`; return; }
        missing.forEach(o => {
            if (!o) return;
            const item = document.createElement('div'); item.className = "flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs font-mono";
            item.innerHTML = `
                <div class="flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                    <span class="font-bold text-slate-800">${o.orderId ? String(o.orderId) : '—'}</span>
                    <span class="text-slate-400">|</span>
                    <span class="text-rose-600">${o.trackingNumber ? String(o.trackingNumber) : '—'}</span>
                </div>
                <span class="bg-white px-2 py-0.5 rounded text-[10px] border border-slate-200 text-slate-600 font-sans font-bold">قيد الانتظار</span>
            `;
            container.appendChild(item);
        });
    } catch (e) { console.error("Error updating missing list:", e); }
}

function showNotification(msg) {
    try {
        let el = document.getElementById('temp-notif');
        if (!el) { el = document.createElement('div'); el.id = 'temp-notif'; el.className = 'fixed top-4 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white px-6 py-3 rounded-full text-xs font-bold shadow-2xl z-50 backdrop-blur-sm border border-white/10 flex items-center gap-2 transition-opacity duration-300'; document.body.appendChild(el); }
        el.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span><span>${msg}</span>`; el.style.opacity = '1'; el.style.display = 'flex';
        if (window._notifFadeTimer) clearTimeout(window._notifFadeTimer);
        if (window._notifHideTimer) clearTimeout(window._notifHideTimer);
        window._notifFadeTimer = setTimeout(() => {
            if (el) {
                el.style.opacity = '0';
                window._notifHideTimer = setTimeout(() => { if (el) el.style.display = 'none'; }, 300);
            }
        }, 3500);
    } catch (e) {}
}

function saveWorkerName(name) {
    try {
        workerName = name ? name.trim() : "عامل المخزن"; localStorage.setItem('kbs_worker_name', workerName);
        showNotification(`تم اعتماد الاسم: ${workerName}`);
    } catch (e) {}
}

function getFormattedTimestamp() {
    const d = new Date(); const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0'); const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

// ================= حظر مفاتيح المطورين ومنع حقن F12 (Block F12 & DevTools Shortcuts Globally) =================
function interceptDevToolsGlobal(e) {
    try {
        if (!e) return true;
        const keyCode = e.keyCode || e.which || 0;
        const key = e.key ? String(e.key) : "";
        
        if (key === 'F12' || keyCode === 123 || 
           (e.ctrlKey && e.shiftKey && (key === 'I' || key === 'i' || keyCode === 73)) ||
           (e.ctrlKey && e.shiftKey && (key === 'J' || key === 'j' || keyCode === 74)) ||
           (e.ctrlKey && (key === 'U' || key === 'u' || keyCode === 85)) ||
           (key === 'F11' || keyCode === 122)) {
            e.preventDefault();
            e.stopPropagation();
            return false;
        }
        return true;
    } catch (err) { return true; }
}
if (typeof window !== 'undefined') {
    window.addEventListener('keydown', interceptDevToolsGlobal, true);
    window.addEventListener('keyup', interceptDevToolsGlobal, true);
    window.addEventListener('keypress', interceptDevToolsGlobal, true);
}
if (typeof document !== 'undefined') {
    document.addEventListener('keydown', interceptDevToolsGlobal, true);
    document.addEventListener('keyup', interceptDevToolsGlobal, true);
    document.addEventListener('keypress', interceptDevToolsGlobal, true);
}

window.addEventListener('DOMContentLoaded', () => { initApp(); });

