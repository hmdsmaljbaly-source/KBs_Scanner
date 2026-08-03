let html5QrCode = null;
let isTorchOn = false;
let cameras = [];
let selectedCameraId = null;
let errorPaused = false;
let buffer = "";
let lastKeyTime = Date.now();

document.addEventListener('keydown', (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    const currentTime = Date.now();
    if (currentTime - lastKeyTime > 100) { buffer = ""; }
    lastKeyTime = currentTime;
    if (e.key === "Enter") {
        if (buffer.length >= 3) {
            processBarcode(buffer);
            buffer = "";
            e.preventDefault();
            const logBox = document.getElementById('live-scan-log');
            if(logBox) logBox.innerHTML = `<p class="text-indigo-600 font-bold border-b border-indigo-100 py-1">⚠️ تنبيه: تم التقاط باركود عبر جهاز خارجي دون الضغط داخل المربع.</p>` + logBox.innerHTML;
        }
    } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey) {
        buffer += e.key;
    }
});

function initCamera() {
    Html5Qrcode.getCameras().then(devices => {
        if (devices && devices.length) {
            cameras = devices;
            const select = document.getElementById('camera-select');
            if (select) {
                select.innerHTML = '<option value="">-- كاميرا الافتراضية (الخلفية) --</option>';
                devices.forEach(d => {
                    const opt = document.createElement('option');
                    opt.value = d.id;
                    opt.text = d.label || `Camera ${d.id}`;
                    select.appendChild(opt);
                });
            }
        }
    }).catch(err => console.log("خطأ في جلب الكاميرات: ", err));
}

function restartScannerWithSelectedCamera() {
    const select = document.getElementById('camera-select');
    if (!select) return;
    selectedCameraId = select.value;
    stopScanning().then(() => startScanning());
}

async function startScanning() {
    if (!html5QrCode) html5QrCode = new Html5Qrcode("reader");
    const config = { fps: 15, qrbox: { width: 280, height: 180 }, aspectRatio: 1.333333 };
    try {
        if (selectedCameraId) {
            await html5QrCode.start(selectedCameraId, config, onScanSuccess, () => {});
        } else {
            await html5QrCode.start({ facingMode: "environment" }, config, onScanSuccess, () => {});
        }
        checkTorchAvailability();
    } catch (err) {
        console.error("أمر الماسح:", err);
    }
}

function checkTorchAvailability() {
    if (html5QrCode) {
        try {
            const capabilities = html5QrCode.getRunningTrackCameraCapabilities();
            const torchBtn = document.getElementById('torch-btn');
            if (torchBtn) {
                if (capabilities.torchFeature().isSupported()) torchBtn.classList.remove('hidden');
                else torchBtn.classList.add('hidden');
            }
        } catch (e) {}
    }
}

function toggleTorch() {
    if (!html5QrCode) return;
    try {
        const torchFeature = html5QrCode.getRunningTrackCameraCapabilities().torchFeature();
        if (torchFeature.isSupported()) {
            isTorchOn = !isTorchOn;
            torchFeature.apply(isTorchOn);
            const btn = document.getElementById('torch-btn');
            if (btn) btn.className = isTorchOn ? "bg-amber-400 text-slate-900 p-2.5 rounded-xl shadow-inner font-extrabold" : "bg-slate-100 hover:bg-slate-200 text-slate-700 p-2.5 rounded-xl";
        }
    } catch (e) {}
}

async function stopScanning() {
    if (html5QrCode && html5QrCode.isScanning) {
        try { await html5QrCode.stop(); isTorchOn = false; }
        catch (err) {}
    }
}

function onScanSuccess(decodedText) {
    if (errorPaused) return;
    processBarcode(decodedText);
}

function triggerOverlay(id, isError = false) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('overlay-active');
    if (!isError) {
        setTimeout(() => el.classList.remove('overlay-active'), 1500);
    }
}

function resumeScanningAfterError() {
    document.getElementById('overlay-error').classList.remove('overlay-active');
    errorPaused = false;
}

function initAudio() {
    if (!audioCtx && typeof (window.AudioContext || window.webkitAudioContext) !== 'undefined') {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
    }
}

function playTone(freq = 800, type = 'sine', duration = 150) {
    initAudio();
    if (!audioCtx) return;
    try {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (duration / 1000));
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + (duration / 1000));
    } catch (e) {}
}

function playSirenAlarm(durationSec = 2) {
    initAudio();
    if (!audioCtx) return;
    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, now);
        for (let i = 0; i < durationSec * 4; i++) {
            osc.frequency.linearRampToValueAtTime(1200, now + (i * 0.25) + 0.125);
            osc.frequency.linearRampToValueAtTime(600, now + ((i + 1) * 0.25));
        }
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.linearRampToValueAtTime(0.01, now + durationSec);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + durationSec);
    } catch (e) {}
}

function playBuzzSound() {
    initAudio();
    if (!audioCtx) return;
    try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.setValueAtTime(120, now + 0.1);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
    } catch (e) {}
}

function vibrateDevice(pattern) {
    if ("vibrate" in navigator) {
        try { navigator.vibrate(pattern); } catch(e) {}
    }
}

async function processBarcode(barcode) {
    barcode = barcode.trim(); if (!barcode) return;
    
    const orderIdx = orders.findIndex(o => o.trackingNumber.toLowerCase() === barcode.toLowerCase() || o.orderId.toLowerCase() === barcode.toLowerCase());
    if (orderIdx !== -1) {
        const target = orders[orderIdx];
        if (target.isLeo) {
            playSirenAlarm(1.0);
            vibrateDevice([300, 100, 300, 100, 300]);
            triggerOverlay('overlay-leo', true);
            const logBox = document.getElementById('live-scan-log');
            if (logBox) logBox.innerHTML = `<p class="text-amber-700 font-extrabold border-b border-slate-100 py-1">⚠️ تم حظر إسكان الأوردر (${target.orderId}) - عليه علامة LEO!</p>` + logBox.innerHTML;
            return;
        }
        if (target.status === 'Shipped') { 
            playSirenAlarm(0.5); 
            vibrateDevice([200, 100, 200]); 
            document.getElementById('overlay-duplicate-id').textContent = `تم الشحن بواسطة (${target.scannedBy || 'الموظف'})`; 
            triggerOverlay('overlay-duplicate'); 
        } else {
            await database.ref(`artifacts/${appId}/orders/${target.trackingNumber}`).update({ status: 'Shipped', scanTime: getFormattedTimestamp(), scannedBy: workerName });
            document.getElementById('success-title-text').textContent = "أوردر صحيح!"; 
            document.getElementById('overlay-success-id').textContent = `رقم الأوردر: ${target.orderId}`;
            triggerOverlay('overlay-success'); 
            playTone(800, 'sine', 150); 
            vibrateDevice([100]);
        } 
        return;
    }

    const retIdx = returnsList.findIndex(r => r.trackingNumber.toLowerCase() === barcode.toLowerCase() || r.orderId.toLowerCase() === barcode.toLowerCase());
    if (retIdx !== -1) {
        const targetRet = returnsList[retIdx];
        if (targetRet.status === 'Shipped') { 
            playSirenAlarm(0.5); 
            vibrateDevice([200, 100, 200]); 
            document.getElementById('overlay-duplicate-id').textContent = `مرتجعات: مستلم من (${targetRet.scannedBy || 'الموظف'})`; 
            triggerOverlay('overlay-duplicate'); 
        } else {
            await database.ref(`artifacts/${appId}/returns/${targetRet.trackingNumber}`).update({ status: 'Shipped', scanTime: getFormattedTimestamp(), scannedBy: workerName });
            document.getElementById('success-title-text').textContent = "مرتجع مؤهل!"; 
            document.getElementById('overlay-success-id').textContent = `تم استلام مرتجع: ${targetRet.orderId}`;
            triggerOverlay('overlay-success'); 
            playTone(900, 'triangle', 200); 
            vibrateDevice([100, 50, 100]);
        } 
        return;
    }

    errorPaused = true;
    playBuzzSound();
    vibrateDevice([400, 100, 400]);
    triggerOverlay('overlay-error', true);
    const logBox = document.getElementById('live-scan-log');
    if (logBox) logBox.innerHTML = `<p class="text-rose-600 font-bold border-b border-slate-100 py-1 text-[11px]">❌ خطأ: (${barcode}) غير مسجل بقاعدة البيانات.</p>` + logBox.innerHTML;
}

function simulateScanAction() {
    const inp = document.getElementById('sim-input');
    const val = inp ? inp.value.trim() : "";
    if (!val) return;
    processBarcode(val);
    inp.value = "";
}
