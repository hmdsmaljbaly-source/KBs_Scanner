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

    database.ref(`artifacts/${appId}/history`).on('value', (snapshot) => {
        try {
            const val = snapshot.val();
            if (!val) {
                historyList = [];
            } else {
                historyList = Object.entries(val)
                    .map(([key, item]) => {
                        if (!item || typeof item !== 'object') return null;
                        return { historyId: item.historyId || key, ...item };
                    })
                    .filter(Boolean)
                    .sort((a, b) => (b.archivedTimestamp || 0) - (a.archivedTimestamp || 0));
            }
            if (typeof renderHistoryTable === 'function') {
                renderHistoryTable();
            }
        } catch (err) {
            console.error("Error during real-time history sync:", err);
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

function getArchiveDateTimeInfo(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const seconds = String(dateObj.getSeconds()).padStart(2, '0');
    const archiveDate = `${year}-${month}-${day}`;
    const archiveTime = `${hours}:${minutes}:${seconds}`;
    return {
        archiveDate,
        archiveTime,
        archivedAt: `${archiveDate} ${archiveTime}`,
        archivedTimestamp: dateObj.getTime()
    };
}

function parseOptionalExcelDate(rawVal) {
    if (rawVal === undefined || rawVal === null || rawVal === '') return '';
    if (typeof rawVal === 'number' && rawVal > 25569 && rawVal < 70000) {
        const utcMs = Math.round((rawVal - 25569) * 86400 * 1000);
        const d = new Date(utcMs);
        if (!isNaN(d.getTime())) {
            const y = d.getUTCFullYear();
            const m = String(d.getUTCMonth() + 1).padStart(2, '0');
            const day = String(d.getUTCDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }
    }
    const str = String(rawVal).trim();
    return str === 'undefined' ? '' : str;
}

function buildHistoryRecord(item, recordType, actionType, dtInfo, archiveSeq = 0) {
    const isReturn = recordType === 'return';
    const rawStatus = item && item.status ? String(item.status) : 'Pending';
    let normalizedStatus = 'Pending';
    if (isReturn) {
        normalizedStatus = (rawStatus === 'Shipped' || rawStatus === 'Returned') ? 'Returned' : 'Pending';
    } else {
        normalizedStatus = rawStatus === 'Shipped' ? 'Shipped' : 'Pending';
    }

    const parsedProducts = (item && Array.isArray(item.parsedProducts))
        ? item.parsedProducts
        : (item && item.products && typeof parseDescriptionToProducts === 'function')
            ? parseDescriptionToProducts(String(item.products))
            : [];

    return {
        orderId: item && item.orderId ? String(item.orderId).trim() : '',
        trackingNumber: item && item.trackingNumber ? String(item.trackingNumber).trim() : '',
        customerName: item && (item.customerName || item.customer) ? String(item.customerName || item.customer).trim() : '',
        recordType: isReturn ? 'return' : 'order',
        status: normalizedStatus,
        rawStatus,
        cod: (!isReturn && item && item.cod !== undefined && item.cod !== null && item.cod !== '') ? item.cod : 'N/A',
        products: item && item.products ? String(item.products) : 'N/A',
        parsedProducts,
        notes: item && item.notes ? String(item.notes) : '',
        isLeo: Boolean(item && (item.isLeo === true || item.isLeo === 'true' || item.isLeo === 1)),
        scannedBy: item && item.scannedBy ? String(item.scannedBy) : '',
        scanTime: item && item.scanTime ? String(item.scanTime) : '',
        createdAt: item && item.createdAt ? String(item.createdAt) : '',
        archiveDate: dtInfo.archiveDate,
        archiveTime: dtInfo.archiveTime,
        archivedAt: dtInfo.archivedAt,
        archivedTimestamp: dtInfo.archivedTimestamp + archiveSeq,
        archivedBy: (typeof workerName !== 'undefined' && workerName) ? workerName : 'عامل المخزن',
        archiveAction: actionType
    };
}

async function archiveRecordsToHistory(ordersToArchive = [], returnsToArchive = [], actionType = 'end_of_day') {
    const validOrders = Array.isArray(ordersToArchive) ? ordersToArchive.filter(Boolean) : [];
    const validReturns = Array.isArray(returnsToArchive) ? returnsToArchive.filter(Boolean) : [];
    const totalCount = validOrders.length + validReturns.length;
    if (totalCount === 0) return 0;

    const dtInfo = getArchiveDateTimeInfo(new Date());
    const historyRef = database ? database.ref(`artifacts/${appId}/history`) : null;
    const updates = {};
    let seq = 0;

    validOrders.forEach(order => {
        const key = historyRef ? historyRef.push().key : `hist_${dtInfo.archivedTimestamp}_${seq}`;
        const entry = buildHistoryRecord(order, 'order', actionType, dtInfo, seq++);
        entry.historyId = key;
        updates[key] = entry;
    });

    validReturns.forEach(ret => {
        const key = historyRef ? historyRef.push().key : `hist_${dtInfo.archivedTimestamp}_${seq}`;
        const entry = buildHistoryRecord(ret, 'return', actionType, dtInfo, seq++);
        entry.historyId = key;
        updates[key] = entry;
    });

    if (historyRef && Object.keys(updates).length > 0) {
        await historyRef.update(updates);
    }

    return totalCount;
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
            const { orderIdColIdx, trackingColIdx, codColIdx, productsColIdx, customerColIdx, createdDateColIdx } = mapping;
            const parsed = {};
            const uploadTimestamp = getArchiveDateTimeInfo().archivedAt;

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

                    const rawCustomer = row['Customer Name'] || row['customer name'] || row['Consignee Name'] || row['consignee name'] || (customerColIdx !== -1 ? row[customerColIdx] : '');
                    const customerName = (rawCustomer !== undefined && rawCustomer !== null && String(rawCustomer).trim() !== 'undefined') ? String(rawCustomer).trim() : '';

                    const rawCreated = createdDateColIdx !== -1 ? row[createdDateColIdx] : (row['Created At'] || row['created at'] || '');
                    const createdAt = parseOptionalExcelDate(rawCreated) || uploadTimestamp;

                    parsed[trackingNumber] = { orderId, trackingNumber, customerName, cod, products: productsClean, parsedProducts: parsedProds, notes: "", status: 'Pending', scanTime: null, scannedBy: null, isLeo: false, createdAt };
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
            const headers = rows[hIdx] || [];
            let orderIdColIdx = headers.findIndex(h => h && ['business reference number', 'order_id', 'order id', 'رقم الأوردر', 'رقم الاوردر', 'رقم الطلب'].includes(String(h).trim().toLowerCase()));
            let trackingColIdx = headers.findIndex(h => h && ['tracking_number', 'tracking number', 'waybill', 'بوليصة الشحن', 'رقم التتبع', 'تتبع'].includes(String(h).trim().toLowerCase()));
            let customerColIdx = headers.findIndex(h => h && ['customer name', 'customer', 'consignee name', 'consignee', 'receiver name', 'receiver', 'اسم العميل', 'العميل', 'المستلم', 'اسم المستلم'].includes(String(h).trim().toLowerCase()));
            if(orderIdColIdx === -1) orderIdColIdx = 0; if(trackingColIdx === -1) trackingColIdx = 1;
            const parsedReturns = {};
            const uploadTimestamp = getArchiveDateTimeInfo().archivedAt;
            for (let i = hIdx + 1; i < rows.length; i++) {
                const row = rows[i];
                if (row && (row[orderIdColIdx] || row[0]) && (row[trackingColIdx] || row[1])) {
                    const orderId = String(row[orderIdColIdx] || row[0]).trim(); 
                    const trackingNumber = String(row[trackingColIdx] || row[1]).trim();
                    const rawCust = customerColIdx !== -1 ? row[customerColIdx] : '';
                    const customerName = (rawCust !== undefined && rawCust !== null && String(rawCust).trim() !== 'undefined') ? String(rawCust).trim() : '';
                    parsedReturns[trackingNumber] = { orderId, trackingNumber, customerName, notes: "", status: 'Pending', scanTime: null, scannedBy: null, createdAt: uploadTimestamp };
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
    let customerColIdx = headers.findIndex(h => h && ['customer name', 'customer', 'consignee name', 'consignee', 'receiver name', 'receiver', 'recipient', 'client name', 'اسم العميل', 'العميل', 'المستلم', 'اسم المستلم'].includes(String(h).trim().toLowerCase()));
    let createdDateColIdx = headers.findIndex(h => h && ['created at', 'created_at', 'creation date', 'order date', 'تاريخ الإنشاء', 'تاريخ الطلب'].includes(String(h).trim().toLowerCase()));
    
    if (orderIdColIdx === -1) orderIdColIdx = 0; 
    if (trackingColIdx === -1) trackingColIdx = 1; 
    if (codColIdx === -1) codColIdx = 2;
    return { orderIdColIdx, trackingColIdx, codColIdx, productsColIdx, customerColIdx, createdDateColIdx };
}

async function addSingleManualOrder() {
    try {
        const oId = document.getElementById('manual-order-id').value.trim(); const tNum = document.getElementById('manual-tracking-num').value.trim();
        let codVal = document.getElementById('manual-cod').value.trim(); const notes = document.getElementById('manual-notes').value.trim(); if (!oId || !tNum) return;
        let codClean = 'N/A'; if(codVal && codVal.toLowerCase() !== 'n/a' && codVal.toLowerCase() !== 'undefined') { let p = parseFloat(codVal); if(!isNaN(p)) codClean = p; }
        const createdAt = getArchiveDateTimeInfo().archivedAt;
        const obj = {}; obj[tNum] = { orderId: oId, trackingNumber: tNum, customerName: '', cod: codClean, products: "N/A", parsedProducts: [], notes, status: 'Pending', scanTime: null, scannedBy: null, isLeo: false, createdAt };
        if(database) await database.ref(`artifacts/${appId}/orders`).update(obj);
        document.getElementById('manual-order-id').value = ''; document.getElementById('manual-tracking-num').value = ''; document.getElementById('manual-cod').value = ''; document.getElementById('manual-notes').value = '';
        showNotification("تم إضافة الأوردر يدوياً!");
    } catch (e) { console.error("Error adding manual order:", e); }
}

async function addSingleManualReturn() {
    try {
        const oId = document.getElementById('manual-return-id').value.trim(); const tNum = document.getElementById('manual-return-tracking').value.trim();
        const notes = document.getElementById('manual-return-notes').value.trim(); if (!oId || !tNum) return;
        const createdAt = getArchiveDateTimeInfo().archivedAt;
        const obj = {}; obj[tNum] = { orderId: oId, trackingNumber: tNum, customerName: '', notes, status: 'Pending', scanTime: null, scannedBy: null, createdAt };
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

let isArchiveOpRunning = false;

async function confirmClearData() {
    if (isArchiveOpRunning) return;
    try {
        if (!database || !targetClearType) return;
        isArchiveOpRunning = true;
        const clearTarget = targetClearType;
        let archivedCount = 0;

        if (clearTarget === 'orders') {
            const allOrders = Array.isArray(orders) ? orders.filter(Boolean) : [];
            if (allOrders.length > 0) {
                archivedCount = await archiveRecordsToHistory(allOrders, [], 'reset_orders');
            }
        } else if (clearTarget === 'returns') {
            const allReturns = Array.isArray(returnsList) ? returnsList.filter(Boolean) : [];
            if (allReturns.length > 0) {
                archivedCount = await archiveRecordsToHistory([], allReturns, 'reset_returns');
            }
        }

        await database.ref(`artifacts/${appId}/${clearTarget}`).remove();
        closeClearModal();
        if (archivedCount > 0) {
            showNotification(`✔️ تم أرشفة (${archivedCount}) عنصر في السجل وتصفير القائمة بنجاح.`);
        } else {
            showNotification("تم التصفير سحابياً بنجاح.");
        }
    } catch (e) {
        console.error("Error clearing data:", e);
        showNotification("⚠️ تعذر إتمام الأرشفة أو التصفير، لم يتم حذف البيانات.");
    } finally {
        isArchiveOpRunning = false;
    }
}

async function closeDay() {
    if (isArchiveOpRunning) return;
    try {
        if (!database) return;
        isArchiveOpRunning = true;

        const validOrders = Array.isArray(orders) ? orders.filter(Boolean) : [];
        const validReturns = Array.isArray(returnsList) ? returnsList.filter(Boolean) : [];

        const shippedOrders = validOrders.filter(o => o.status === 'Shipped');
        const pendingOrders = validOrders.filter(o => o.status !== 'Shipped');
        const receivedReturns = validReturns.filter(r => r.status === 'Shipped');
        const pendingReturns = validReturns.filter(r => r.status !== 'Shipped');

        if (shippedOrders.length === 0 && receivedReturns.length === 0) {
            showNotification("لا يوجد أوردرات مشحونة أو مرتجعات مستلمة اليوم لتقفيلها!");
            return;
        }

        // Archive shipped orders and received returns into History BEFORE removing from active lists
        await archiveRecordsToHistory(shippedOrders, receivedReturns, 'end_of_day');

        if (shippedOrders.length > 0) {
            const orderDeletes = {};
            shippedOrders.forEach(o => {
                if (o && o.trackingNumber) orderDeletes[o.trackingNumber] = null;
            });
            if (Object.keys(orderDeletes).length > 0) {
                await database.ref(`artifacts/${appId}/orders`).update(orderDeletes);
            }
        }

        if (receivedReturns.length > 0) {
            const returnDeletes = {};
            receivedReturns.forEach(r => {
                if (r && r.trackingNumber) returnDeletes[r.trackingNumber] = null;
            });
            if (Object.keys(returnDeletes).length > 0) {
                await database.ref(`artifacts/${appId}/returns`).update(returnDeletes);
            }
        }

        showNotification(`✔️ تم تقفيل اليوم وأرشفة (${shippedOrders.length}) أوردر مشحون و(${receivedReturns.length}) مرتجع في السجل (متبقي ${pendingOrders.length} أوردر و${pendingReturns.length} مرتجع معلق).`);
    } catch (e) {
        console.error("Error closing day:", e);
        showNotification("⚠️ حدث خطأ أثناء تقفيل اليوم والأرشفة، لم يتم حذف البيانات.");
    } finally {
        isArchiveOpRunning = false;
    }
}

// ================= محرك تبديل علامة LEO حصراً بالتعديل اللحظي في الـ DOM (Atomic In-Place Toggle) =================
function toggleLeoFlag(trackingNumber, currentStatus, element) {
    try {
        if (!trackingNumber) return;
        const safeTracking = String(trackingNumber).trim();
        if (!safeTracking) return;

        const currentBool = (currentStatus === true || currentStatus === 'true');
        const newStatus = !currentBool;

        // Step 1: Suppress table render to prevent UI crash when Firebase syncs
        window.suppressTableRender = true;
        if (window.leoSuppressTimer) clearTimeout(window.leoSuppressTimer);
        window.leoSuppressTimer = setTimeout(() => { window.suppressTableRender = false; }, 3000);

        // Step 2: Send atomic update to Firebase
        if (database) {
            database.ref(`artifacts/${appId}/orders/${safeTracking}`).update({ isLeo: newStatus }).catch(err => {
                console.error("Firebase update error:", err);
            });
        }

        // Step 3: Update local memory object immediately
        if (Array.isArray(orders)) {
            const targetOrder = orders.find(o => o && String(o.trackingNumber).trim() === safeTracking);
            if (targetOrder) targetOrder.isLeo = newStatus;
        }

        // Step 4: DOM Update Only in-place
        if (element) {
            element.checked = newStatus;
            element.setAttribute('onchange', `toggleLeoFlag('${safeTracking.replace(/'/g, "\\'")}', ${newStatus}, this)`);
            
            const labelEl = element.closest('label');
            if (labelEl) {
                const statusSpan = labelEl.querySelector('.leo-status-text');
                if (statusSpan) {
                    statusSpan.textContent = newStatus ? 'LEO نشط' : 'عادي';
                    statusSpan.className = newStatus ? 'ms-1.5 font-bold text-[11px] leo-status-text text-amber-700' : 'ms-1.5 font-bold text-[11px] leo-status-text text-slate-400';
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

        // Step 5: Show Toast
        if (typeof showNotification === 'function') {
            showNotification(newStatus ? "تم تفعيل حظر LEO" : "تم إلغاء حظر LEO");
        }
        
    } catch (error) {
        console.error("Runtime exception in toggleLeoFlag:", error);
    }
}
window.toggleLeoFlag = toggleLeoFlag;
