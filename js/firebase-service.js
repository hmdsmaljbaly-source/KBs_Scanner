// ================= محرك تحليل منتجات الأوردرات (Structured Regex Parsing) =================
function parseDescriptionToProducts(rawDescription) {
    if (!rawDescription || typeof rawDescription !== 'string' || rawDescription.trim() === 'N/A' || rawDescription.trim() === 'na' || rawDescription.trim() === 'undefined') {
        return [];
    }
    const cleanRaw = rawDescription.trim();
    if (!cleanRaw) return [];

    const parsed = [];
    const regex = /\b[xX]\s*(\d+)/g;
    let match;
    let lastIndex = 0;
    let matchedAny = false;

    while ((match = regex.exec(cleanRaw)) !== null) {
        matchedAny = true;
        const qty = match[1] ? match[1].trim() : '1';
        let segment = cleanRaw.substring(lastIndex, match.index).trim();
        segment = segment.replace(/^[,;|\n\r\s-]+/, '').trim();
        segment = segment.replace(/[-\s/]+$/, '').trim();

        let name = segment;
        let condition = '';

        if (segment.includes('/')) {
            const parts = segment.split('/');
            const maybeCond = parts.pop().trim();
            condition = maybeCond.replace(/^\[|\]$/g, '').trim();
            name = parts.join('/').trim();
        } else {
            const bracketMatch = segment.match(/(\[[^\]]+\])$/);
            if (bracketMatch) {
                condition = bracketMatch[1].replace(/^\[|\]$/g, '').trim();
                name = segment.slice(0, -bracketMatch[0].length).trim();
            }
        }

        if (!condition && name.match(/(\[[^\]]+\])/)) {
            const bMatch = name.match(/(\[[^\]]+\])/);
            condition = bMatch[1].replace(/^\[|\]$/g, '').trim();
            name = name.replace(bMatch[0], '').trim();
        }

        if (name || condition) {
            parsed.push({
                name: name || (condition ? 'منتج مخصص' : '—'),
                condition: condition ? `[${condition}]` : '',
                quantity: qty
            });
        }
        lastIndex = regex.lastIndex;
    }

    if (!matchedAny || lastIndex < cleanRaw.length - 2) {
        let leftover = cleanRaw.substring(lastIndex).replace(/^[,;|\n\r\s-]+/, '').trim();
        if (leftover.length > 0) {
            if (!matchedAny && (leftover.includes(',') || leftover.includes('\n'))) {
                const chunks = leftover.split(/[,;\n]/);
                chunks.forEach(c => {
                    let sub = c.trim();
                    if (!sub) return;
                    let cName = sub;
                    let cCond = '';
                    if (sub.includes('/')) {
                        const p = sub.split('/');
                        cCond = p.pop().trim().replace(/^\[|\]$/g, '');
                        cName = p.join('/').trim();
                    }
                    parsed.push({ name: cName, condition: cCond ? `[${cCond}]` : '', quantity: '1' });
                });
            } else {
                let cName = leftover;
                let cCond = '';
                if (leftover.includes('/')) {
                    const p = leftover.split('/');
                    cCond = p.pop().trim().replace(/^\[|\]$/g, '');
                    cName = p.join('/').trim();
                }
                parsed.push({ name: cName, condition: cCond ? `[${cCond}]` : '', quantity: '1' });
            }
        }
    }

    return parsed;
}
window.parseDescriptionToProducts = parseDescriptionToProducts;

// ================= خدمات الاتصال والرفع للسحابة (Firebase Service) =================
function initFirebase() {
    if (typeof firebase === 'undefined') return false;
    try { firebase.initializeApp(firebaseConfig); database = firebase.database(); return true; } 
    catch (e) { return false; }
}

function setupRealtimeSync() {
    if (!database) return;
    
    database.ref(`artifacts/${appId}/orders`).on('value', (snapshot) => {
        try {
            const val = snapshot.val(); 
            const rawList = val ? Object.values(val) : [];
            orders = rawList.map(o => {
                if (o && !o.parsedProducts && o.products) {
                    o.parsedProducts = parseDescriptionToProducts(String(o.products));
                }
                return o;
            });
            updateStats(); 
            updateMissingList();
            
            if (!window.suppressTableRender) {
                renderOrdersTable(); 
                renderOrdersManagementTable(); 
            }
        } catch (err) {
            console.error("Error during real-time orders sync:", err);
        }
    });

    database.ref(`artifacts/${appId}/returns`).on('value', (snapshot) => {
        try {
            const val = snapshot.val(); returnsList = val ? Object.values(val) : [];
            updateStats(); renderReturnsTable();
        } catch (err) {
            console.error("Error during real-time returns sync:", err);
        }
    });
}

function onNoteInputChange(btnId) {
    const btn = document.getElementById(btnId);
    if (btn) btn.classList.remove('hidden');
}

function saveLiveNoteManually(trackingNumber, inputId, btnId, nodeType = 'orders') {
    try {
        const input = document.getElementById(inputId);
        const btn = document.getElementById(btnId);
        if (!input || !database || !trackingNumber) return;
        const noteValue = input.value.trim();
        const safeTracking = String(trackingNumber).trim();
        database.ref(`artifacts/${appId}/${nodeType}/${safeTracking}`).update({ notes: noteValue }).then(() => {
            if (btn) btn.classList.add('hidden');
            showNotification("تم حفظ الملاحظة بنجاح 💾");
        }).catch(e => console.error("Error saving manual note:", e));
    } catch (err) {
        console.error("Exception in saveLiveNoteManually:", err);
    }
}

async function handleFileSelect(event) {
    const file = event.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result); const workbook = XLSX.read(data, {type: 'array'});
            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {header: 1});
            let hIdx = rows.findIndex(r => r && r.filter(c => c).length >= 2); 
            const headers = rows[hIdx] || [];
            const mapping = findColumns(headers); 
            const { orderIdColIdx, trackingColIdx, codColIdx, productsColIdx } = mapping;
            const parsed = {};

            for (let i = hIdx + 1; i < rows.length; i++) {
                const row = rows[i];
                if (!row) continue;

                if (Array.isArray(row)) {
                    headers.forEach((h, colIndex) => {
                        if (h && typeof h === 'string') {
                            const key = h.trim();
                            row[key] = row[colIndex];
                            row[key.toLowerCase()] = row[colIndex];
                        }
                    });
                }

                const orderIdRaw = row['Business Reference Number'] || row['business reference number'] || row[orderIdColIdx] || '';
                const orderId = String(orderIdRaw).trim();

                const trackingRaw = row['Tracking Number'] || row['tracking number'] || row['Waybill'] || row['waybill'] || row[trackingColIdx] || '';
                const trackingNumber = String(trackingRaw).trim();

                if (orderId && trackingNumber && orderId !== 'undefined' && trackingNumber !== 'undefined') {
                    const rawCod = row['Cod Amount'] || row['cod amount'] || row[codColIdx];
                    const cod = (rawCod !== undefined && rawCod !== null && rawCod !== '' && !isNaN(rawCod)) ? Number(rawCod) : 0;

                    let productsClean = 'N/A';
                    let parsedProds = [];
                    const rawProd = row['Description'] || row['description'] || row['Products'] || row['products'] || (productsColIdx !== -1 ? row[productsColIdx] : undefined);
                    if (rawProd !== undefined && rawProd !== null && String(rawProd).trim() !== '') {
                        productsClean = String(rawProd).trim();
                        parsedProds = parseDescriptionToProducts(productsClean);
                    }
                    parsed[trackingNumber] = { orderId, trackingNumber, cod, products: productsClean, parsedProducts: parsedProds, notes: "", status: 'Pending', scanTime: null, scannedBy: null, isLeo: false };
                }
            }
            if (database && Object.keys(parsed).length > 0) database.ref(`artifacts/${appId}/orders`).update(parsed);
            showNotification("تم رفع شيت الأوردرات بنجاح!");
        } catch (err) {
            console.error("Error parsing orders file:", err);
        }
    }; reader.readAsArrayBuffer(file);
}

async function handleReturnsFileSelect(event) {
    const file = event.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result); const workbook = XLSX.read(data, {type: 'array'});
            const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {header: 1});
            let hIdx = rows.findIndex(r => r && r.filter(c => c).length >= 2);
            let orderIdColIdx = rows[hIdx].findIndex(h => h && ['business reference number', 'order_id', 'order id', 'رقم الأوردر', 'رقم الاوردر', 'رقم الطلب'].includes(String(h).trim().toLowerCase()));
            let trackingColIdx = rows[hIdx].findIndex(h => h && ['tracking_number', 'tracking number', 'waybill', 'بوليصة الشحن', 'رقم التتبع', 'تتبع'].includes(String(h).trim().toLowerCase()));
            if(orderIdColIdx === -1) orderIdColIdx = 0; if(trackingColIdx === -1) trackingColIdx = 1;
            const parsedReturns = {};
            for (let i = hIdx + 1; i < rows.length; i++) {
                const row = rows[i];
                if (row && (row[orderIdColIdx] || row[0]) && (row[trackingColIdx] || row[1])) {
                    const orderId = String(row[orderIdColIdx] || row[0]).trim(); 
                    const trackingNumber = String(row[trackingColIdx] || row[1]).trim();
                    parsedReturns[trackingNumber] = { orderId, trackingNumber, notes: "", status: 'Pending', scanTime: null, scannedBy: null };
                }
            }
            if (database && Object.keys(parsedReturns).length > 0) database.ref(`artifacts/${appId}/returns`).update(parsedReturns);
            showNotification("✓ تم رفع شيت المرتجعات بنجاح!"); document.getElementById('csv-file-returns').value = "";
        } catch (err) {
            console.error("Error parsing returns file:", err);
        }
    }; reader.readAsArrayBuffer(file);
}

function findColumns(headers) {
    if (!Array.isArray(headers)) headers = [];
    
    // Strict Priority: Business Reference Number
    let orderIdColIdx = headers.findIndex(h => h && String(h).trim().toLowerCase() === 'business reference number');
    if (orderIdColIdx === -1) {
        orderIdColIdx = headers.findIndex(h => {
            if (!h) return false;
            const str = String(h).trim().toLowerCase();
            if (str.includes('date') || str.includes('time') || str.includes('tracking') || str.includes('at')) return false;
            return ['order_id', 'order id', 'رقم الأوردر', 'رقم الاوردر', 'رقم الطلب', 'id'].includes(str);
        });
    }

    let trackingColIdx = headers.findIndex(h => {
        if (!h) return false;
        const str = String(h).trim().toLowerCase();
        return ['tracking_number', 'tracking number', 'waybill', 'بوليصة الشحن', 'رقم التتبع', 'تتبع', 'tracking'].includes(str);
    });

    // Strict Priority: Cod Amount. Absolute Rule: Never read timestamp/date columns under any circumstances.
    let codColIdx = headers.findIndex(h => h && String(h).trim().toLowerCase() === 'cod amount');
    if (codColIdx === -1) {
        codColIdx = headers.findIndex(h => {
            if (!h) return false;
            const str = String(h).trim().toLowerCase();
            if (str.includes('date') || str.includes('at') || str.includes('time') || str.includes('تاريخ') || str.includes('وقت') || str.includes('delivery')) return false;
            return ['cod', 'cash', 'التحصيل', 'المبلغ', 'سعر', 'قيمة', 'amount'].includes(str);
        });
    }

    let productsColIdx = headers.findIndex(h => h && ['products', 'items', 'product', 'item', 'description', 'desc', 'المنتجات', 'المنتج', 'الأصناف', 'الصنف', 'الوصف', 'وصف'].includes(String(h).trim().toLowerCase()));
    
    if (orderIdColIdx === -1) orderIdColIdx = 0; 
    if (trackingColIdx === -1) trackingColIdx = 1; 
    if (codColIdx === -1) codColIdx = 2;
    return { orderIdColIdx, trackingColIdx, codColIdx, productsColIdx };
}

async function addSingleManualOrder() {
    try {
        const oId = document.getElementById('manual-order-id').value.trim(); const tNum = document.getElementById('manual-tracking-num').value.trim();
        let codVal = document.getElementById('manual-cod').value.trim(); const notes = document.getElementById('manual-notes').value.trim(); if (!oId || !tNum) return;
        let codClean = 'N/A'; if(codVal && codVal.toLowerCase() !== 'n/a' && codVal.toLowerCase() !== 'undefined') { let p = parseFloat(codVal); if(!isNaN(p)) codClean = p; }
        const obj = {}; obj[tNum] = { orderId: oId, trackingNumber: tNum, cod: codClean, products: "N/A", parsedProducts: [], notes, status: 'Pending', scanTime: null, scannedBy: null, isLeo: false };
        if(database) await database.ref(`artifacts/${appId}/orders`).update(obj);
        document.getElementById('manual-order-id').value = ''; document.getElementById('manual-tracking-num').value = ''; document.getElementById('manual-cod').value = ''; document.getElementById('manual-notes').value = '';
        showNotification("تم إضافة الأوردر يدوياً!");
    } catch (e) { console.error("Error adding manual order:", e); }
}

async function addSingleManualReturn() {
    try {
        const oId = document.getElementById('manual-return-id').value.trim(); const tNum = document.getElementById('manual-return-tracking').value.trim();
        const notes = document.getElementById('manual-return-notes').value.trim(); if (!oId || !tNum) return;
        const obj = {}; obj[tNum] = { orderId: oId, trackingNumber: tNum, notes, status: 'Pending', scanTime: null, scannedBy: null };
        if(database) await database.ref(`artifacts/${appId}/returns`).update(obj);
        document.getElementById('manual-return-id').value = ''; document.getElementById('manual-return-tracking').value = ''; document.getElementById('manual-return-notes').value = '';
        showNotification("تم إضافة المرتجع يدوياً!");
    } catch (e) { console.error("Error adding manual return:", e); }
}

function openClearModal(nodeType) {
    targetClearType = nodeType;
    const modal = document.getElementById('clear-modal');
    if (modal) modal.classList.remove('hidden');
}

function closeClearModal() {
    targetClearType = null;
    const modal = document.getElementById('clear-modal');
    if (modal) modal.classList.add('hidden');
}

async function confirmClearData() {
    try {
        if (!database || !targetClearType) return;
        await database.ref(`artifacts/${appId}/${targetClearType}`).remove();
        closeClearModal();
        showNotification("تم التصفير سحابياً بنجاح.");
    } catch (e) { console.error("Error clearing data:", e); }
}

async function closeDay() {
    try {
        if (!database) return;
        const shippedOrders = orders.filter(o => o && o.status === 'Shipped');
        const pendingOrders = orders.filter(o => o && o.status === 'Pending');
        if (shippedOrders.length === 0) {
            showNotification("لا يوجد أوردرات مشحونة اليوم لتقفيلها!");
            return;
        }
        const updates = {};
        shippedOrders.forEach(o => {
            if (o && o.trackingNumber) updates[o.trackingNumber] = null;
        });
        await database.ref(`artifacts/${appId}/orders`).update(updates);
        showNotification(`✔️ تم تقفيل اليوم: حذف (${shippedOrders.length}) أوردر مشحون والاحتفاظ بـ (${pendingOrders.length}) معلق.`);
    } catch (e) { console.error("Error closing day:", e); }
}

// ================= محرك تبديل علامة LEO حصراً بالتعديل اللحظي في الـ DOM (Atomic In-Place Toggle) =================
function toggleLeoFlag(trackingNumber, currentStatus, element) {
    try {
        if (!trackingNumber) return;
        const safeTracking = String(trackingNumber).trim();
        if (!safeTracking) return;

        const currentBool = Boolean(currentStatus === true || currentStatus === 'true');
        const newStatus = !currentBool;

        // Step C (DO NOT RE-RENDER TABLE): Suppress automatic table re-render during Firebase sync
        window.suppressTableRender = true;
        if (window.leoSuppressTimer) clearTimeout(window.leoSuppressTimer);
        window.leoSuppressTimer = setTimeout(() => { window.suppressTableRender = false; }, 2500);

        // Step A: Send update strictly to Firebase
        if (database) {
            database.ref(`artifacts/${appId}/orders/${safeTracking}`).update({ isLeo: newStatus }).catch(err => {
                console.error("Firebase update error:", err);
                showNotification("❌ حدث خطأ أثناء الاتصال بالسحابة.");
            });
        }

        // Step B: Update ONLY the local memory object
        if (Array.isArray(orders)) {
            const targetOrder = orders.find(o => o && String(o.trackingNumber).trim() === safeTracking);
            if (targetOrder) targetOrder.isLeo = newStatus;
        }

        // Step D: Update ONLY the visually clicked toggle element in place directly on the target DOM row
        if (element) {
            element.checked = newStatus;
            element.setAttribute('onchange', `toggleLeoFlag('${safeTracking.replace(/'/g, "\\'")}', ${newStatus}, this)`);
            
            const labelEl = element.closest('label');
            const statusSpan = labelEl ? labelEl.querySelector('.leo-status-text') : null;
            if (statusSpan) {
                if (newStatus) {
                    statusSpan.textContent = 'LEO نشط';
                    statusSpan.className = 'ms-1.5 font-bold text-[11px] leo-status-text text-amber-700';
                } else {
                    statusSpan.textContent = 'عادي';
                    statusSpan.className = 'ms-1.5 font-bold text-[11px] leo-status-text text-slate-400';
                }
            }

            const row = element.closest('tr');
            if (row) {
                row.setAttribute('data-leo', newStatus ? 'active' : 'normal');
                if (newStatus) {
                    row.classList.add('bg-amber-50/60');
                } else {
                    row.classList.remove('bg-amber-50/60');
                }
            }
        }

        // Step E: Show brief notification toast
        showNotification(!currentBool ? "تم تفعيل حظر LEO على الأوردر" : "تم إلغاء علامة LEO عن الأوردر");
        
    } catch (error) {
        console.error("Runtime exception in toggleLeoFlag:", error);
    }
}
window.toggleLeoFlag = toggleLeoFlag;
