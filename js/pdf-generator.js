// ================= محرك الـ PDF والطباعة المباشرة وتصدير الإكسيل =================

function getCourierDetails() {
    const name = (document.getElementById('pdf-courier-name') && document.getElementById('pdf-courier-name').value.trim()) || '—';
    const id = (document.getElementById('pdf-courier-id') && document.getElementById('pdf-courier-id').value.trim()) || '—';
    const plate = (document.getElementById('pdf-car-plate') && document.getElementById('pdf-car-plate').value.trim()) || '—';
    return { name, id, plate };
}

function createPrintWindow(htmlContent, title) {
    try {
        const win = window.open('', '_blank', 'width=900,height=700,scrollbars=yes,resizable=yes');
        if (!win) {
            alert("يرجى السماح بالنوافذ المنبثقة (Popups) لتشغيل الطباعة المباشرة.");
            return;
        }
        win.document.open();
        win.document.write(`
            <!DOCTYPE html>
            <html lang="ar" dir="rtl">
            <head>
                <meta charset="UTF-8">
                <title>${title}</title>
                <style>
                    body { font-family: 'Tajawal', Arial, sans-serif; padding: 20px; color: #000000 !important; background: #fff; line-height: 1.3; font-size: 11px !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
                    table { border-collapse: collapse !important; width: 100% !important; margin-top: 15px; margin-bottom: 15px; font-size: 11px !important; }
                    th, td { border: 1px solid #1e293b !important; padding: 6px 8px !important; text-align: center !important; color: #000000 !important; font-size: 11px !important; line-height: 1.3 !important; }
                    th { background-color: #f1f5f9 !important; font-weight: bold !important; border-bottom: 2px solid #0f172a !important; color: #000000 !important; }
                    tr:nth-child(even) { background-color: #f8fafc; }
                    tr { page-break-inside: avoid !important; }
                    .header { border-bottom: 2px solid #0f172a !important; padding: 10px 0 !important; margin: 0 0 15px 0 !important; display: flex !important; justify-content: space-between !important; align-items: flex-start !important; flex-wrap: wrap !important; width: 100% !important; box-sizing: border-box !important; color: #000000 !important; }
                    .header h1 { font-size: 20px !important; margin: 0 0 4px 0 !important; color: #000000 !important; font-weight: 900 !important; }
                    .header p { margin: 0 !important; color: #334155 !important; font-size: 14px !important; font-weight: bold !important; }
                    .info-box { background-color: #f8fafc !important; border: 1.5px solid #1e293b !important; padding: 10px 14px !important; border-radius: 6px; margin-bottom: 15px; display: flex; justify-content: space-between; font-size: 12px !important; font-weight: bold !important; color: #000000 !important; }
                    .signatures { display: flex; justify-content: space-between; margin-top: 25px; padding-top: 15px; border-top: 2px solid #1e293b !important; page-break-inside: avoid !important; }
                    .sig-box { width: 45%; border: 1.5px dashed #1e293b !important; border-radius: 6px; padding: 12px; text-align: center; background-color: #f8fafc !important; font-size: 11px !important; font-weight: bold !important; color: #000000 !important; }
                    .badge-shipped { color: #000000 !important; font-weight: 900 !important; }
                    .badge-pending { color: #000000 !important; font-weight: 900 !important; }
                    @media print {
                        * { color: #000000 !important; }
                        body { padding: 10px !important; color: #000000 !important; background: #fff !important; font-size: 11px !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
                        table { border-collapse: collapse !important; width: 100% !important; margin-top: 15px !important; margin-bottom: 15px !important; font-size: 11px !important; }
                        th, td { border: 1px solid #1e293b !important; padding: 6px 8px !important; text-align: center !important; color: #000000 !important; font-size: 11px !important; }
                        th { background-color: #f1f5f9 !important; font-weight: bold !important; border-bottom: 2px solid #0f172a !important; color: #000000 !important; }
                        tr { page-break-inside: avoid !important; }
                        .header { border-bottom: 2px solid #0f172a !important; margin: 0 0 15px 0 !important; padding: 10px 0 !important; display: flex !important; justify-content: space-between !important; align-items: flex-start !important; width: 100% !important; box-sizing: border-box !important; color: #000000 !important; }
                        .info-box { background-color: #f8fafc !important; border: 1.5px solid #1e293b !important; color: #000000 !important; }
                        .sig-box { border: 1.5px dashed #1e293b !important; color: #000000 !important; }
                        button, .no-print { display: none !important; }
                    }
                </style>
            </head>
            <body>
                <div class="no-print" style="margin-bottom: 20px; text-align: left;">
                    <button onclick="window.print()" style="background: #be123c; color: #fff; border: none; padding: 8px 16px; font-weight: bold; border-radius: 6px; cursor: pointer;">🖨️ بدء الطباعة</button>
                    <button onclick="window.close()" style="background: #e2e8f0; color: #334155; border: none; padding: 8px 16px; font-weight: bold; border-radius: 6px; cursor: pointer; margin-right: 10px;">إغلاق</button>
                </div>
                ${htmlContent}
                <script>
                    setTimeout(() => { window.print(); }, 500);
                </script>
            </body>
            </html>
        `);
        win.document.close();
    } catch (e) {
        console.error("Print window error:", e);
    }
}

// دوالة المساعدة لحساب إجمالي التحصيل
function calculateTotalCOD(shippedOrders) {
    return shippedOrders.reduce((sum, order) => {
        const codVal = parseFloat(order.cod);
        return sum + (!isNaN(codVal) && isFinite(codVal) ? codVal : 0);
    }, 0);
}

// 1. تقرير المانيفست الرسمي (Courier Manifest)
function generateCourierManifestPDF(mode = 'download') {
    if (orders.length === 0 && returnsList.length === 0) {
        alert("لا توجد أي بيانات لطباعتها حالياً.");
        return;
    }

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;
    const courier = getCourierDetails();

    const shippedOrders = orders.filter(o => o.status === 'Shipped');
    const scannedReturns = returnsList.filter(r => r.status === 'Shipped');
    
    const totalCOD = calculateTotalCOD(shippedOrders);
    const formattedTotalCOD = totalCOD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ج.م';

    let htmlContent = `
        <div class="header" style="margin: 0; padding: 10px 0; display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; width: 100%; box-sizing: border-box; border-bottom: 2px solid #0f172a;">
            <div style="text-align: right; flex: 1; min-width: 250px;">
                <h1 style="font-size: 20px; font-weight: 900; margin: 0 0 4px 0; color: #000000;">مانفيست تسليم المندوب الرسمي</h1>
                <p style="margin: 0; font-size: 14px; font-weight: bold; color: #334155;">Korean Beautys</p>
            </div>
            <div style="text-align: left; font-size: 12px; line-height: 1.6; color: #000000; flex-shrink: 0; padding-left: 15px;">
                <div><strong>التاريخ:</strong> ${dateStr}</div>
                <div><strong>الوقت:</strong> ${timeStr}</div>
            </div>
        </div>

        <div style="background-color: #fff1f2; border: 1px solid #ffe4e6; padding: 12px; border-radius: 8px; margin-bottom: 15px; font-size: 13px; color: #881337; line-height: 1.6;">
            نقر نحن إدارة مستودعات <strong>Korean Beautys</strong> بأنه قد تم تسليم المندوب الموضح تفاصيله أدناه طرداً مغلفة بالكامل عددها الإجمالي (<strong>${shippedOrders.length} طرد</strong>)، محصلة بإجمالي مبالغ قيمتها (<strong>${formattedTotalCOD}</strong>) عهدة الناقل للاعتماد المتبادل.
        </div>

        <div class="info-box">
            <div><strong>المندوب المستلم:</strong> ${courier.name}</div>
            <div><strong>رقم الهوية:</strong> ${courier.id}</div>
            <div><strong>رقم لوحة السيارة:</strong> ${courier.plate}</div>
            <div><strong>إجمالي الطرود:</strong> ${shippedOrders.length}</div>
        </div>

        <h3 style="color: #047857; font-size: 14px; margin-bottom: 5px;">🚚 الطرود المسلمة عهدة للناقل (الأوردرات المشحونة)</h3>
        <table>
            <thead>
                <tr>
                    <th style="width: 40px; text-align: center;">#</th>
                    <th>رقم الأوردر</th>
                    <th>رقم التتبع (Tracking)</th>
                    <th>مسؤول الإسكان</th>
                    <th>وقت الإسكان</th>
                    <th style="text-align: center;">التحصيل (COD)</th>
                </tr>
            </thead>
            <tbody>
    `;

    if (shippedOrders.length === 0) {
        htmlContent += `<tr><td colspan="6" style="text-align: center; padding: 15px; color: #64748b;">لا يوجد أوردرات مشحونة مدرجة حالياً</td></tr>`;
    } else {
        shippedOrders.forEach((o, idx) => {
            let codDisplay;
            const parsedCod = parseFloat(o.cod);
            if (isNaN(parsedCod) || !isFinite(parsedCod) || parsedCod === 0 || o.cod === 'N/A' || String(o.cod) === 'undefined') {
                codDisplay = 'N/A';
            } else {
                codDisplay = parsedCod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ج.م';
            }
            htmlContent += `
                <tr>
                    <td style="text-align: center;">${idx + 1}</td>
                    <td style="font-weight: bold; color:#0f172a;">${o.orderId || '—'}</td>
                    <td style="font-family: monospace;">${o.trackingNumber || '—'}</td>
                    <td>${o.scannedBy || '—'}</td>
                    <td>${o.scanTime || '—'}</td>
                    <td style="text-align: center; font-weight: bold; color: #be123c;">${codDisplay}</td>
                </tr>
            `;
        });
    }

    htmlContent += `
                <tr style="background-color: #fff1f2; font-weight: bold; color: #9f1239; page-break-inside: avoid;">
                    <td colspan="5" style="text-align: left; padding: 6px 10px;">إجمالي عهدة الشحنات الموجهة للمندوب:</td>
                    <td style="text-align: center; padding: 6px 10px;">${formattedTotalCOD}</td>
                </tr>
            </tbody>
        </table>

        <h3 style="color: #b45309; font-size: 14px; margin-top: 25px; margin-bottom: 5px;">🔄 المرتجعات المستلمة من الناقل (Returns Table)</h3>
        <table>
            <thead>
                <tr>
                    <th style="width: 40px; text-align: center;">#</th>
                    <th>رقم الأوردر المرتجع</th>
                    <th>رقم التتبع</th>
                    <th>مسؤول الاستلام</th>
                    <th>وقت الاستلام</th>
                    <th style="text-align: center;">الحالة</th>
                </tr>
            </thead>
            <tbody>
    `;

    if (scannedReturns.length === 0) {
        htmlContent += `<tr><td colspan="6" style="text-align: center; padding: 15px; color: #64748b;">لا يوجد مرتجعات مستلمة من المندوب اليوم</td></tr>`;
    } else {
        scannedReturns.forEach((r, idx) => {
            htmlContent += `
                <tr>
                    <td style="text-align: center;">${idx + 1}</td>
                    <td style="font-weight: bold; color: #9a3412;">${r.orderId || '—'}</td>
                    <td style="font-family: monospace;">${r.trackingNumber || '—'}</td>
                    <td>${r.scannedBy || '—'}</td>
                    <td>${r.scanTime || '—'}</td>
                    <td style="text-align: center; font-weight: bold; color: #6b21a8;">تم الاستلام</td>
                </tr>
            `;
        });
    }

    htmlContent += `
            </tbody>
        </table>

        <div class="signatures">
            <div class="sig-box">
                <div>مسؤول مستودع كوريان بيوتيز</div>
                <div style="margin-top: 45px; font-weight: normal; color: #64748b; font-size: 11px;">التوقيع والاعتماد: .......................................</div>
            </div>
            <div class="sig-box">
                <div>مندوب شركة الشحن المستلم (${courier.name})</div>
                <div style="margin-top: 45px; font-weight: normal; color: #64748b; font-size: 11px;">توقيع وبصمة المندوب: .......................................</div>
            </div>
        </div>
    `;

    if (mode === 'print') {
        createPrintWindow(htmlContent, `مانيفست تسليم المندوب الرسمي - ${courier.name}`);
        return;
    }

    // mode === 'download'
    const loader = document.createElement('div');
    loader.className = "fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center text-slate-800 text-lg font-bold";
    loader.innerHTML = `<div class="bg-white p-6 rounded-2xl text-center shadow-xl"><div class="w-12 h-12 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div><p>جاري استخراج ملف الـ PDF للمانيفست الرسمي...</p></div>`;
    document.body.appendChild(loader);

    const renderContainer = document.getElementById('pdf-container-render');
    if (!renderContainer) { loader.remove(); return; }
    renderContainer.innerHTML = `<div class="pdf-container-style" style="padding: 20px; background: #fff;">${htmlContent}</div>`;
    
    const wrapper = document.getElementById('pdf-template-wrapper');
    if(wrapper) wrapper.classList.remove('hidden');

    const opt = { 
        margin: 0.3, 
        filename: `Manifest_${courier.name}_${dateStr.replace(/\//g, '-')}.pdf`, 
        image: { type: 'jpeg', quality: 0.98 }, 
        html2canvas: { scale: 2, useCORS: true, logging: false }, 
        jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' } 
    };

    setTimeout(() => {
        html2pdf().from(renderContainer).set(opt).save().then(() => {
            if(wrapper) wrapper.classList.add('hidden');
            renderContainer.innerHTML = ''; loader.remove();
            showNotification("✓ تم تحميل PDF مانيفست المندوب بنجاح!");
        }).catch(() => { if(wrapper) wrapper.classList.add('hidden'); loader.remove(); });
    }, 800);
}

// 2. تقرير الإغلاق والجرد الداخلي (Internal Audit Report)
function generateInternalAuditPDF(mode = 'download') {
    if (orders.length === 0 && returnsList.length === 0) {
        alert("لا توجد أي بيانات لطباعتها حالياً.");
        return;
    }

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;

    const shippedOrders = orders.filter(o => o.status === 'Shipped');
    const pendingOrders = orders.filter(o => o.status !== 'Shipped');
    const totalCOD = calculateTotalCOD(shippedOrders);
    const formattedTotalCOD = totalCOD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ج.م';

    let htmlContent = `
        <div class="header" style="margin: 0; padding: 10px 0; display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; width: 100%; box-sizing: border-box; border-bottom: 2px solid #0f172a;">
            <div style="text-align: right; flex: 1; min-width: 250px;">
                <h1 style="font-size: 20px; font-weight: 900; margin: 0 0 4px 0; color: #000000;">تقرير الإغلاق والجرد الداخلي الشامل للمستودع</h1>
                <p style="margin: 0; font-size: 14px; font-weight: bold; color: #334155;">Korean Beautys Logistics</p>
            </div>
            <div style="text-align: left; font-size: 12px; line-height: 1.6; color: #000000; flex-shrink: 0; padding-left: 15px;">
                <div><strong>التاريخ:</strong> ${dateStr}</div>
                <div><strong>الوقت:</strong> ${timeStr}</div>
                <div><strong>المشرف:</strong> ${workerName || '—'}</div>
            </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; text-align: center;">
            <div style="background: #f8fafc; padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px;">
                <div style="font-size: 11px; color: #64748b;">إجمالي الأوردرات</div>
                <div style="font-size: 16px; font-weight: 900; color: #1e293b; margin-top: 4px;">${orders.length}</div>
            </div>
            <div style="background: #ecfdf5; padding: 10px; border: 1px solid #d1fae5; border-radius: 8px;">
                <div style="font-size: 11px; color: #065f46;">تم شحنها</div>
                <div style="font-size: 16px; font-weight: 900; color: #047857; margin-top: 4px;">${shippedOrders.length}</div>
            </div>
            <div style="background: #fffbeb; padding: 10px; border: 1px solid #fde68a; border-radius: 8px;">
                <div style="font-size: 11px; color: #92400e;">معلق (لم يشحن)</div>
                <div style="font-size: 16px; font-weight: 900; color: #d97706; margin-top: 4px;">${pendingOrders.length}</div>
            </div>
            <div style="background: #fff1f2; padding: 10px; border: 1px solid #ffe4e6; border-radius: 8px;">
                <div style="font-size: 11px; color: #9f1239;">إجمالي التحصيل</div>
                <div style="font-size: 16px; font-weight: 900; color: #be123c; margin-top: 4px;">${formattedTotalCOD}</div>
            </div>
        </div>

        <h3 style="color: #1e293b; font-size: 14px; margin-bottom: 5px;">📋 جدول الجرد الشامل للأوردرات والمنتجات</h3>
        <table>
            <thead>
                <tr>
                    <th style="width: 30px; text-align: center;">#</th>
                    <th>رقم الأوردر</th>
                    <th>رقم التتبع</th>
                    <th>المنتجات (Products)</th>
                    <th>التحصيل (COD)</th>
                    <th>الملاحظات</th>
                    <th>المسؤول</th>
                    <th>الوقت</th>
                    <th style="text-align: center;">الحالة</th>
                </tr>
            </thead>
            <tbody>
    `;

    const allSorted = [...shippedOrders, ...pendingOrders];
    if (allSorted.length === 0) {
        htmlContent += `<tr><td colspan="9" style="text-align: center; padding: 15px; color: #64748b;">لا توجد أوردرات مسجلة</td></tr>`;
    } else {
        allSorted.forEach((o, idx) => {
            let codDisplay;
            const parsedCod = parseFloat(o.cod);
            if (isNaN(parsedCod) || !isFinite(parsedCod) || parsedCod === 0 || o.cod === 'N/A' || String(o.cod) === 'undefined') {
                codDisplay = 'N/A';
            } else {
                codDisplay = parsedCod.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ج.م';
            }
            let isShipped = o.status === 'Shipped';
            let badgeText = isShipped ? '<span class="badge-shipped">تم الشحن</span>' : '<span class="badge-pending">معلق</span>';
            let bgStyle = isShipped ? '' : 'style="background-color: #fffbeb;"';

            htmlContent += `
                <tr ${bgStyle}>
                    <td style="text-align: center;">${idx + 1}</td>
                    <td style="font-weight: bold; color:#0f172a;">${o.orderId || '—'}</td>
                    <td style="font-family: monospace;">${o.trackingNumber || '—'}</td>
                    <td style="max-width: 160px; word-break: break-word;">${o.products || 'N/A'}</td>
                    <td style="font-weight: bold; color: #be123c;">${codDisplay}</td>
                    <td>${o.notes || '—'}</td>
                    <td>${o.scannedBy || '—'}</td>
                    <td style="font-family: monospace; font-size: 10px;">${o.scanTime || '—'}</td>
                    <td style="text-align: center;">${badgeText}</td>
                </tr>
            `;
        });
    }

    htmlContent += `
            </tbody>
        </table>

        <h3 style="color: #6b21a8; font-size: 14px; margin-top: 25px; margin-bottom: 5px;">🔄 تقرير المرتجعات الداخلي</h3>
        <table>
            <thead>
                <tr>
                    <th style="width: 30px; text-align: center;">#</th>
                    <th>رقم الأوردر</th>
                    <th>رقم التتبع</th>
                    <th>ملاحظات المرتجع</th>
                    <th>المسؤول</th>
                    <th>الوقت</th>
                    <th style="text-align: center;">الحالة بالسيستم</th>
                </tr>
            </thead>
            <tbody>
    `;

    if (returnsList.length === 0) {
        htmlContent += `<tr><td colspan="7" style="text-align: center; padding: 15px; color: #64748b;">لا توجد مرتجعات مسجلة في النظام</td></tr>`;
    } else {
        returnsList.forEach((r, idx) => {
            let isShipped = r.status === 'Shipped';
            let badgeText = isShipped ? '<span style="color: #6b21a8; font-weight: bold;">تم الاستلام</span>' : '<span style="color: #d97706; font-weight: bold;">لم يستلم</span>';
            htmlContent += `
                <tr>
                    <td style="text-align: center;">${idx + 1}</td>
                    <td style="font-weight: bold; color: #78350f;">${r.orderId || '—'}</td>
                    <td style="font-family: monospace;">${r.trackingNumber || '—'}</td>
                    <td>${r.notes || '—'}</td>
                    <td>${r.scannedBy || '—'}</td>
                    <td style="font-family: monospace; font-size: 10px;">${r.scanTime || '—'}</td>
                    <td style="text-align: center;">${badgeText}</td>
                </tr>
            `;
        });
    }

    htmlContent += `
            </tbody>
        </table>

        <div class="signatures" style="margin-top: 40px;">
            <div class="sig-box" style="width: 100%;">
                <div>اعتماد مسؤول الجرد ومراقب المخزون (${workerName || 'المشرف'})</div>
                <div style="margin-top: 40px; font-weight: normal; color: #64748b; font-size: 11px;">التوقيع والختم الداخلي: .....................................................................................</div>
            </div>
        </div>
    `;

    if (mode === 'print') {
        createPrintWindow(htmlContent, `تقرير الإغلاق والجرد الداخلي - ${dateStr}`);
        return;
    }

    // mode === 'download'
    const loader = document.createElement('div');
    loader.className = "fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center text-slate-800 text-lg font-bold";
    loader.innerHTML = `<div class="bg-white p-6 rounded-2xl text-center shadow-xl"><div class="w-12 h-12 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div><p>جاري استخراج ملف الـ PDF لتقرير الجرد الداخلي...</p></div>`;
    document.body.appendChild(loader);

    const renderContainer = document.getElementById('pdf-container-render');
    if (!renderContainer) { loader.remove(); return; }
    renderContainer.innerHTML = `<div class="pdf-container-style" style="padding: 20px; background: #fff;">${htmlContent}</div>`;
    
    const wrapper = document.getElementById('pdf-template-wrapper');
    if(wrapper) wrapper.classList.remove('hidden');

    const opt = { 
        margin: 0.3, 
        filename: `Internal_Audit_Report_${dateStr.replace(/\//g, '-')}.pdf`, 
        image: { type: 'jpeg', quality: 0.98 }, 
        html2canvas: { scale: 2, useCORS: true, logging: false }, 
        jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' } 
    };

    setTimeout(() => {
        html2pdf().from(renderContainer).set(opt).save().then(() => {
            if(wrapper) wrapper.classList.add('hidden');
            renderContainer.innerHTML = ''; loader.remove();
            showNotification("✓ تم تحميل PDF تقرير الجرد الداخلي بنجاح!");
        }).catch(() => { if(wrapper) wrapper.classList.add('hidden'); loader.remove(); });
    }, 800);
}

// 3. تصدير الإكسيل المخصص (Filtered Excel Export)
function exportFilteredExcel() {
    try {
        const select = document.getElementById('excel-filter-type');
        const filterVal = select ? select.value : 'all';
        
        let dataToExport = [];
        let sheetTitle = 'كشوفات الأوردرات';

        if (filterVal === 'returns') {
            sheetTitle = 'المرتجعات';
            if (returnsList.length === 0) { alert("لا توجد مرتجعات لتصديرها."); return; }
            dataToExport = returnsList.map((r, idx) => ({
                "م": idx + 1,
                "رقم الأوردر": r.orderId || '',
                "رقم التتبع": r.trackingNumber || '',
                "الملاحظات": r.notes || '',
                "الحالة بالسيستم": r.status === 'Shipped' ? 'تم الاستلام' : 'لم يستلم',
                "المسؤول": r.scannedBy || '',
                "وقت الاستلام": r.scanTime || ''
            }));
        } else {
            let list = [...orders];
            if (filterVal === 'shipped') {
                list = list.filter(o => o.status === 'Shipped');
                sheetTitle = 'الأوردرات المشحونة';
            } else if (filterVal === 'pending') {
                list = list.filter(o => o.status !== 'Shipped');
                sheetTitle = 'الأوردرات المعلقة';
            }
            if (list.length === 0) { alert("لا توجد بيانات مطابقة للفلتر المختار."); return; }

            dataToExport = list.map((o, idx) => ({
                "م": idx + 1,
                "رقم الأوردر": o.orderId || '',
                "رقم التتبع": o.trackingNumber || '',
                "التحصيل (COD)": o.cod || 'N/A',
                "المنتجات (Products)": o.products || 'N/A',
                "الملاحظات": o.notes || '',
                "الحالة": o.status === 'Shipped' ? 'تم الشحن' : 'معلق',
                "علامة LEO": o.isLeo ? 'نشط' : 'عادي',
                "المسؤول": o.scannedBy || '',
                "وقت الإسكان": o.scanTime || ''
            }));
        }

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, sheetTitle);
        
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-GB').replace(/\//g, '-');
        const filename = `KBs_${filterVal}_${dateStr}.xlsx`;
        
        XLSX.writeFile(workbook, filename);
        showNotification(`✓ تم تصدير شيت الإكسيل (${filename}) بنجاح!`);
    } catch (err) {
        console.error("Excel export error:", err);
        alert("حدث خطأ أثناء تصدير شيت الإكسيل.");
    }
}

// للتوافق القديم
function generatePDFReport() {
    generateCourierManifestPDF('download');
}
