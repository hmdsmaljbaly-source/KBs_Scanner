let html5QrCode = null; let activeCameraId = null; let isTorchOn = false; let scanCooldown = false;
function startScanning() { if (html5QrCode && html5QrCode.isScanning) return; html5QrCode = new Html5Qrcode("reader"); html5QrCode.start(activeCameraId || { facingMode: "environment" }, { fps: 20, qrbox: { width: 250, height: 180 } }, (text) => { if (!scanCooldown) { scanCooldown = true; processBarcode(text); setTimeout(() => { scanCooldown = false; }, 1200); } }, () => {}); }
function stopScanning() { if (html5QrCode && html5QrCode.isScanning) html5QrCode.stop(); }
function restartScannerWithSelectedCamera() { activeCameraId = document.getElementById('camera-select').value; stopScanning(); startScanning(); }
function toggleTorch() { if (html5QrCode && html5QrCode.isScanning) { isTorchOn = !isTorchOn; html5QrCode.applyVideoConstraints({ advanced: [{ torch: isTorchOn }] }); } }
function simulateScanAction() { const input = document.getElementById('sim-input'); processBarcode(input.value); input.value = ''; }
function detectCameras() { if (typeof Html5Qrcode === 'undefined') return; Html5Qrcode.getCameras().then(cams => { const select = document.getElementById('camera-select'); select.innerHTML = ''; cams.forEach((c, i) => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.label || `كاميرا ${i+1}`; select.appendChild(o); }); if (cams.length > 0) activeCameraId = cams[0].id; }).catch(() => {}); }

async function processBarcode(barcode) {
    barcode = barcode.trim(); if (!barcode) return;
    const orderIdx = orders.findIndex(o => o.trackingNumber.toLowerCase() === barcode.toLowerCase() || o.orderId.toLowerCase() === barcode.toLowerCase());
    if (orderIdx !== -1) {
        const target = orders[orderIdx];
        if (target.status === 'Shipped') { playSirenAlarm(0.5); vibrateDevice([200, 100, 200]); }
        else {
            await database.ref(`artifacts/${appId}/orders/${target.trackingNumber}`).update({ status: 'Shipped', scanTime: getFormattedTimestamp(), scannedBy: workerName });
            document.getElementById('success-title-text').textContent = "أوردر صحيح!"; document.getElementById('overlay-success-id').textContent = `رقم الأوردر: ${target.orderId}`;
            triggerOverlay('overlay-success'); playTone(800, 'sine', 150); vibrateDevice([100]);
        } return;
    }
    const returnIdx = returnsList.findIndex(r => r.trackingNumber.toLowerCase() === barcode.toLowerCase() || r.orderId.toLowerCase() === barcode.toLowerCase());
    if (returnIdx !== -1) {
        const targetReturn = returnsList[returnIdx];
        if (targetReturn.status === 'Shipped') { playSirenAlarm(0.5); vibrateDevice([200, 100, 200]); }
        else {
            await database.ref(`artifacts/${appId}/returns/${targetReturn.trackingNumber}`).update({ status: 'Shipped', scanTime: getFormattedTimestamp(), scannedBy: workerName });
            document.getElementById('success-title-text').textContent = "مرتجع صحيح! 🔄"; document.getElementById('overlay-success-id').textContent = `رقم المرتجع: ${targetReturn.orderId}`;
            triggerOverlay('overlay-success'); playTone(550, 'triangle', 200); vibrateDevice([120]);
        } return;
    }
    playBuzzSound(); vibrateDevice([600]); triggerOverlay('overlay-error', false);
}

function triggerOverlay(id, autoHide = true) {
    const overlay = document.getElementById(id); overlay.classList.add('overlay-active'); if (autoHide) { setTimeout(() => { overlay.classList.remove('overlay-active'); }, 1000); }
}
function resumeScanningAfterError() { document.getElementById('overlay-error').classList.remove('overlay-active'); }

function vibrateDevice(pattern) { if ('vibrate' in navigator) navigator.vibrate(pattern); }
function initAudioContext() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
function playTone(freq, type, dur) { try { initAudioContext(); const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(); osc.type = type; osc.frequency.value = freq; gain.gain.setValueAtTime(0.08, audioCtx.currentTime); osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + (dur / 1000)); } catch(e){} }
function playSirenAlarm(dur) { try { initAudioContext(); const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(); osc.type = 'sawtooth'; for(let t=0; t<dur; t+=0.1) osc.frequency.setValueAtTime((Math.floor(t*10)%2===0)?750:350, audioCtx.currentTime+t); gain.gain.setValueAtTime(0.2, audioCtx.currentTime); osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime+dur); } catch(e){} }
function playBuzzSound() { try { initAudioContext(); const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(); osc.type = 'sawtooth'; osc.frequency.setValueAtTime(130, audioCtx.currentTime); gain.gain.setValueAtTime(0.15, audioCtx.currentTime); osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime+0.5); } catch(e){} }

let scannerBuffer = ""; let lastKeyTime = Date.now();
document.addEventListener('keydown', function(e) {
    if (e.key === 'F12' || e.keyCode === 123) { e.preventDefault(); e.stopPropagation(); return false; }
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return;
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') && activeEl.type !== 'file') return;
    const currentTime = Date.now(); if (currentTime - lastKeyTime > 80) scannerBuffer = ""; lastKeyTime = currentTime;
    if (e.key.length === 1) scannerBuffer += e.key;
    if (e.key === 'Enter') {
        e.preventDefault(); const barcode = scannerBuffer.trim(); if (barcode.length > 2) { processBarcode(barcode); } scannerBuffer = ""; 
    }
}, true);
