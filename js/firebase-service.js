function initFirebase() {
    if (typeof firebase === 'undefined') return false;
    try { firebase.initializeApp(firebaseConfig); database = firebase.database(); return true; } 
    catch (e) { return false; }
}

function setupRealtimeSync() {
    if (!database) return;
    
    database.ref(`artifacts/${appId}/orders`).on('value', (snapshot) => {
        const val = snapshot.val(); orders = val ? Object.values(val) : [];
        updateStats(); renderOrdersTable(); updateMissingList();
    });

    database.ref(`artifacts/${appId}/returns`).on('value', (snapshot) => {
        const val = snapshot.val(); returnsList = val ? Object.values(val) : [];
        updateStats(); renderReturnsTable();
    });
}

function saveLiveNote(trackingNumber, noteValue, nodeType = 'orders') {
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => { if(database) { database.ref(`artifacts/${appId}/${nodeType}/${trackingNumber}`).update({ notes: noteValue }); } }, 600);
}

async function handleFileSelect(event) {
    const file = event.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const data = new Uint8Array(e.target.result); const workbook = XLSX.read(data, {type: 'array'});
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {header: 1});
        let hIdx = rows.findIndex(r => r && r.filter(c => c).length >= 2); const mapping = findColumns(rows[hIdx]); const parsed = {};
        for (let i = hIdx + 1; i < rows.length; i++) {
            const row = rows[i];
            if (row && row[mapping.orderIdColIdx] && row[mapping.trackingColIdx]) {
                const orderId = String(row[mapping.orderIdColIdx]).trim(); const trackingNumber = String(row[mapping.trackingColIdx]).trim();
                let codRaw = row[mapping.codColIdx], codClean = 'N/A';
                if(codRaw !== undefined && codRaw !== null) {
                    let str = String(codRaw).toLowerCase().trim();
                    if(str !== 'n/a' && str !== 'na' && str !== 'مدفوع' && str !== '' && str !== 'undefined') { let parsedNum = parseFloat(str.replace(/[^0-9.]/g, '')); if(!isNaN(parsedNum)) codClean = parsedNum; }
                }
                parsed[trackingNumber] = { orderId, trackingNumber, cod: codClean, notes: "", status: 'Pending', scanTime: null, scannedBy: null };
            }
        }
        if (database) database.ref(`artifacts/${appId}/orders`).update(parsed);
        showNotification("تم رفع شيت الأوردرات بنجاح!");
    }; reader.readAsArrayBuffer(file);
}

async function handleReturnsFileSelect(event) {
    const file = event.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const data = new Uint8Array(e.target.result); const workbook = XLSX.read(data, {type: 'array'});
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {header: 1});
        let hIdx = rows.findIndex(r => r && r.filter(c => c).length >= 2);
        let orderIdColIdx = rows[hIdx].findIndex(h => ['order_id', 'order id', 'رقم الأوردر', 'رقم الاوردر', 'رقم الطلب'].includes(String(h).trim().toLowerCase()));
        let trackingColIdx = rows[hIdx].findIndex(h => ['tracking_number', 'tracking number', 'waybill', 'بوليصة الشحن', 'رقم التتبع', 'تتبع'].includes(String(h).trim().toLowerCase()));
        if(orderIdColIdx === -1) orderIdColIdx = 0; if(trackingColIdx === -1) trackingColIdx = 1;
        const parsedReturns = {};
        for (let i = hIdx + 1; i < rows.length; i++) {
            const row = rows[i];
            if (row && row[orderIdColIdx] && row[trackingColIdx]) {
                const orderId = String(row[orderIdColIdx]).trim(); const trackingNumber = String(row[trackingColIdx]).trim();
                parsedReturns[trackingNumber] = { orderId, trackingNumber, notes: "", status: 'Pending', scanTime: null, scannedBy: null };
            }
        }
        if (database) database.ref(`artifacts/${appId}/returns`).update(parsedReturns);
        showNotification("✓ تم رفع شيت المرتجعات بنجاح!"); document.getElementById('csv-file-returns').value = "";
    }; reader.readAsArrayBuffer(file);
}

function findColumns(headers) {
    let orderIdColIdx = headers.findIndex(h => ['order_id', 'order id', 'رقم الأوردر', 'رقم الاوردر', 'رقم الطلب', 'id'].includes(String(h).trim().toLowerCase()));
    let trackingColIdx = headers.findIndex(h => ['tracking_number', 'tracking number', 'waybill', 'بوليصة الشحن', 'رقم التتبع', 'تتبع'].includes(String(h).trim().toLowerCase()));
    let codColIdx = headers.findIndex(h => ['cod', 'cash', 'التحصيل', 'المبلغ', 'سعر', 'قيمة', 'amount'].includes(String(h).trim().toLowerCase()));
    if (orderIdColIdx === -1) orderIdColIdx = 0; if (trackingColIdx === -1) trackingColIdx = 1; if (codColIdx === -1) codColIdx = 2;
    return { orderIdColIdx, trackingColIdx, codColIdx };
}

async function addSingleManualOrder() {
    const oId = document.getElementById('manual-order-id').value.trim(); const tNum = document.getElementById('manual-tracking-num').value.trim();
    let codVal = document.getElementById('manual-cod').value.trim(); const notes = document.getElementById('manual-notes').value.trim(); if (!oId || !tNum) return;
    let codClean = 'N/A'; if(codVal && codVal.toLowerCase() !== 'n/a' && codVal.toLowerCase() !== 'undefined') { let p = parseFloat(codVal); if(!isNaN(p)) codClean = p; }
    const obj = {}; obj[tNum] = { orderId: oId, trackingNumber: tNum, cod: codClean, notes, status: 'Pending', scanTime: null, scannedBy: null };
    if(database) await database.ref(`artifacts/${appId}/orders`).update(obj);
    document.getElementById('manual-order-id').value = ''; document.getElementById('manual-tracking-num').value = ''; document.getElementById('manual-cod').value = ''; document.getElementById('manual-notes').value = '';
    showNotification("تم إضافة الأوردر يدوياً!");
}

async function addSingleManualReturn() {
    const oId = document.getElementById('manual-return-id').value.trim(); const tNum = document.getElementById('manual-return-tracking').value.trim();
    const notes = document.getElementById('manual-return-notes').value.trim(); if (!oId || !tNum) return;
    const obj = {}; obj[tNum] = { orderId: oId, trackingNumber: tNum, notes, status: 'Pending', scanTime: null, scannedBy: null };
    if(database) await database.ref(`artifacts/${appId}/returns`).update(obj);
    document.getElementById('manual-return-id').value = ''; document.getElementById('manual-return-tracking').value = ''; document.getElementById('manual-return-notes').value = '';
    showNotification("تم إضافة المرتجع يدوياً!");
}

async function clearAllOrders(nodeType) {
    if (!database || !confirm("هل أنت متأكد من المسح الكلي؟")) return;
    await database.ref(`artifacts/${appId}/${nodeType}`).remove(); showNotification("تم التصفير سحابياً.");
}
