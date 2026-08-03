// ================= محرك الـ PDF المتسلسل مع فرز المتبقي المعلق في آخر جدول الأوردرات =================
function generatePDFReport() {
    if (orders.length === 0 && returnsList.length === 0) { alert("لا توجد أي بيانات لطباعتها حالياً."); return; }
    const loader = document.createElement('div');
    loader.className = "fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center text-slate-800 text-lg font-bold";
    loader.innerHTML = `<div class="bg-white p-6 rounded-2xl text-center shadow-xl"><div class="w-12 h-12 border-4 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div><p>جاري ترتيب الأوردرات وفصل المعلق في ذيل الجدول...</p></div>`;
    document.body.appendChild(loader);

    const now = new Date();
    const dateStr = now.toLocaleDateString('ar-EG', { year: 'numeric', month: 'numeric', day: 'numeric' });
    const timeStr = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

    const shippedOrders = orders.filter(o => o.status === 'Shipped');
    const pendingOrders = orders.filter(o => o.status === 'Pending');
    const scannedReturns = returnsList.filter(r => r.status === 'Shipped');

    let totalCod = 0; shippedOrders.forEach(o => { let num = parseFloat(o.cod); if(!isNaN(num)) totalCod += num; });

    const cName = document.getElementById('pdf-courier-name').value || '—';
    const cId = document.getElementById('pdf-courier-id').value || '—';
    const cPlate = document.getElementById('pdf-car-plate').value || '—';

    const renderContainer = document.getElementById('pdf-container-render'); renderContainer.innerHTML = '';

    function createHeaderHTML(subtitle) {
        return `
            <div style="width: 100%; border-bottom: 2px solid #be123c; padding-bottom: 10px; margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <img src="logo.png" style="width: 55px; height: 55px; object-fit: contain;" onerror="this.style.display='none';">
                    <div>
                        <h2 style="font-size: 15px; font-weight: 900; margin: 0; color: #1e293b;">KOREAN BEAUTYS LOGISTICS</h2>
                        <p style="font-size: 9px; color: #64748b; margin: 2px 0 0 0; font-weight: bold;">${subtitle}</p>
                    </div>
                </div>
                <div style="text-align: left; font-size: 9px; color: #64748b;">
                    <p style="margin: 0;"><strong>التاريخ:</strong> ${dateStr}</p><p style="margin: 2px 0 0 0;"><strong>الوقت:</strong> ${timeStr}</p>
                </div>
            </div>
        `;
    }

    // 📄 الصفحة 1: تقرير الجرد والرقابة الداخلي للمستودع (بفرز معلق صريح في ذيل الجدول)
    let page1 = document.createElement('div'); page1.className = "pdf-container-style";
    let page1Content = `
        <div style="width: 100%;">
            ${createHeaderHTML('تقرير الجرد السنوي والرقابة الداخلي الشامل للمستودع')}
            <div style="display: grid; grid-template-cols: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 12px 0; text-align: center; font-size: 9px;">
                <div style="background-color: #f8fafc; padding: 8px; border: 1px solid #e2e8f0; border-radius: 6px;"><span>إجمالي طرود الطلبات</span><strong style="display: block; font-size: 13px; margin-top: 2px; color: #1e293b;">${orders.length}</strong></div>
                <div style="background-color: #ecfdf5; padding: 8px; border: 1px solid #d1fae5; border-radius: 6px;"><span>تم شحنها بنجاح</span><strong style="display: block; font-size: 13px; margin-top: 2px; color: #047857;">${shippedOrders.length}</strong></div>
                <div style="background-color: #fff1f2; padding: 8px; border: 1px solid #ffe4e6; border-radius: 6px;"><span>إجمالي تحصيل الوردية</span><strong style="display: block; font-size: 13px; margin-top: 2px; color: #be123c;">${totalCod.toLocaleString()} ج</strong></div>
                <div style="background-color: #faf5ff; padding: 8px; border: 1px solid #f3e8ff; border-radius: 6px;"><span>مرتجعات استُلمت</span><strong style="display: block; font-size: 13px; margin-top: 2px; color: #6b21a8;">${scannedReturns.length}</strong></div>
            </div>
            <h3 style="font-size: 11px; font-weight: 900; color: #334155; margin-bottom: 5px;">📋 جرد وتصنيف كافة الأوردرات اليومية</h3>
            <table class="pdf-table-style">
                <thead>
                    <tr>
                        <th style="text-align: center; width: 35px;">#</th><th>رقم الأوردر</th><th>رقم التتبع</th><th style="text-align: center; width: 80px;">التحصيل</th><th>الملاحظات</th><th style="text-align: center; width: 75px;">الحالة</th>
                    </tr>
                </thead>
                <tbody>
    `;

    // 🔌 ترتيب الأوردرات: الممسوحة (تم الشحن) أولاً، يتبعها الأوردرات قيد الانتظار (معلق) في الآخر 🔌
    const sortedPdfOrders = [...shippedOrders, ...pendingOrders];
    
    sortedPdfOrders.forEach((o, idx) => {
        let codText = (!o.cod || o.cod === 'N/A' || o.cod === 0 || String(o.cod) === 'undefined') ? 'N/A' : `${o.cod} ج`;
        let isShipped = o.status === 'Shipped';
        let rowBgStyle = isShipped ? '' : 'style="background-color: #fffbeb;"'; // تمييز المعلق بلون بيج خفيف جداً اختياري مريح للعين
        let badgeText = isShipped ? 'تم الشحن' : 'معلق';
        let colorText = isShipped ? '#047857' : '#d97706';

        page1Content += `<tr ${rowBgStyle}><td style="text-align: center;">${idx + 1}</td><td style="font-weight: bold; color:#0f172a;">${o.orderId}</td><td style="font-family: monospace;">${o.trackingNumber}</td><td style="text-align: center; font-weight: bold; color: #be123c;">${codText}</td><td>${o.notes || '-'}</td><td style="text-align: center; font-weight: bold; color: ${colorText};">${badgeText}</td></tr>`;
    });
    page1Content += `</tbody></table>`;

    // جدول المرتجعات الداخلية يتبعها مباشرة ورا بعضها
    page1Content += `
            <h3 style="font-size: 11px; font-weight: 900; color: #334155; margin-top: 20px; margin-bottom: 5px;">📋 جرد وتصنيف كافة المرتجعات (جرد داخلي)</h3>
            <table class="pdf-table-style">
                <thead>
                    <tr>
                        <th style="text-align: center; width: 35px;">#</th><th>رقم المرتجع</th><th>رقم التتبع</th><th>ملاحظة المرتجع</th><th style="text-align: center; width: 110px;">الحالة بالسيستم</th>
                    </tr>
                </thead>
                <tbody>
    `;
    if (returnsList.length === 0) { page1Content += `<tr><td colspan="5" style="padding: 10px; text-align: center; color: #64748b;">لا توجد مرتجعات مدرجة في الوردية.</td></tr>`; } 
    else { returnsList.forEach((r, i) => { page1Content += `<tr><td style="text-align: center;">${i + 1}</td><td style="font-weight: bold; color: #78350f;">${r.orderId}</td><td style="font-family: monospace;">${r.trackingNumber}</td><td>${r.notes || '-'}</td><td style="text-align: center; font-weight: bold; color: #6b21a8;">تم الاستلام بالمخزن</td></tr>`; }); }
    page1Content += `</tbody></table></div>`;
    page1.innerHTML = page1Content; renderContainer.appendChild(page1);

    // 📄 الصفحة الثانية: المانيفست الرسمي الموجه للمندوب والتوقيعات
    let pb_manifest = document.createElement('div'); pb_manifest.className = "html2pdf__page-break"; renderContainer.appendChild(pb_manifest);
    
    let page2 = document.createElement('div'); page2.className = "pdf-container-style";
    let page2Content = `
        <div style="width: 100%;">
            ${createHeaderHTML('الجزء الثاني: إيصال تسليم واستلام رسمي مشترك لمندوب الشحن (Manifest)')}
            <div style="background-color: #f8fafc; padding: 10px; border: 1px solid #e2e8f0; border-radius: 6px; margin-bottom: 10px; font-size: 10.5px; color: #334155; line-height: 1.5;">
                نقر نحن إدارة شحن ومستودعات <strong style="color: #be123c;">Korean Beautys</strong> بأنه قد تم تسليم المندوب الموضح تفاصيله أدناه طروضاً وأوردرات مغلفة ومغلقة بالكامل عددها الإجمالي 
                (<span style="font-weight: bold; color: #e11d48;">${shippedOrders.length}</span>) طرداً فقط لا غير، محصلة بإجمالي مبالغ قيمتها 
                (<strong>${totalCod.toLocaleString()} ج.م</strong>) عهدة الناقل للاعتماد المتبادل.
            </div>
            <div style="display: grid; grid-template-cols: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; padding: 8px; border: 1px solid #e2e8f0; border-radius: 6px; background-color: white; font-size: 9.5px;">
                <p style="margin: 0;"><strong>المندوب المستلم:</strong> <span>${cName}</span></p>
                <p style="margin: 0;"><strong>رقم الهوية:</strong> <span>${cId}</span></p>
                <p style="margin: 0;"><strong>رقم لوحة المركبة:</strong> <span>${cPlate}</span></p>
            </div>

            <h4 style="font-size: 11px; font-weight: bold; color: #047857; margin-bottom: 5px;">🚚 الطرود المسلمة عهدة للناقل (شُحنت)</h4>
            <table class="pdf-table-style" style="margin-bottom: 15px;">
                <thead>
                    <tr>
                        <th style="text-align: center; width: 35px;">#</th><th>رقم الأوردر</th><th>رقم التتبع (Tracking)</th><th style="text-align: center; width: 90px;">التحصيل (COD)</th><th>الملاحظات</th>
                    </tr>
                </thead>
                <tbody>
    `;
    if (shippedOrders.length === 0) { page2Content += `<tr><td colspan="5" style="padding: 10px; text-align: center; color: #64748b;">لا يوجد طرود مشحونة عهدة للمندوب حالياً.</td></tr>`; } 
    else { shippedOrders.forEach((o, i) => { let codText = (!o.cod || o.cod === 'N/A' || o.cod === 0) ? 'N/A' : `${o.cod} ج`; page2Content += `<tr><td style="text-align: center;">${i + 1}</td><td style="font-weight: bold; color:#0f172a;">${o.orderId}</td><td style="font-family: monospace;">${o.trackingNumber}</td><td style="text-align: center; font-weight: bold; color: #be123c;">${codText}</td><td>${o.notes || '-'}</td></tr>`; }); }
    page2Content += `</tbody><tfoot><tr style="background-color: #fff1f2; font-weight: bold; color: #9f1239;"><td colspan="3" style="padding: 6px; text-align: right; border: 1px solid #cbd5e1;">إجمالي عهدة الشحنات الموجهة للمندوب:</td><td style="padding: 6px; text-align: center; background-color: #ffe4e6; border: 1px solid #cbd5e1;">${totalCod.toLocaleString()} ج</td><td style="padding: 6px; text-align: center; background-color: #ffe4e6; border: 1px solid #cbd5e1;">${shippedOrders.length} طرد</td></tr></tfoot></table>`;

    // المرتجعات الرسمية للمندوب متصلة ورا بعضها
    page2Content += `
            <div style="background-color: #fffbeb; padding: 10px; border: 1px solid #fde68a; border-radius: 6px; margin: 15px 0 10px 0; font-size: 10.5px; color: #334155;">
                نقر نحن إدارة مستودع <strong>Korean Beautys</strong> بأنه قد تم استلام عدد (<span class="font-bold text-amber-700">${scannedReturns.length}</span>) من المرتجعات من المندوب الموضح بياناته، وبناءً عليه جرى الاعتماد.
            </div>
            <h4 style="font-size: 11px; font-weight: 900; color: #b45309; margin-bottom: 5px;">🔄 مرتجعات (الكرتونات المرتجعة المستلمة من الناقل)</h4>
            <table class="pdf-table-style" style="margin-bottom: 25px;">
                <thead>
                    <tr>
                        <th style="text-align: center; width: 35px;">#</th><th>رقم الأوردر المرتجع</th><th>رقم التتبع</th><th style="text-align: center; width: 140px;">حالة الاستلام بالسيستم</th><th>ملاحظة المرتجع</th>
                    </tr>
                </thead>
                <tbody>
    `;
    if (scannedReturns.length === 0) { page2Content += `<tr><td colspan="5" style="padding: 10px; text-align: center; color: #64748b;">لا توجد مرتجعات مستلمة من المندوب اليوم.</td></tr>`; } 
    else { scannedReturns.forEach((r, i) => { page2Content += `<tr><td style="text-align: center;">${i + 1}</td><td style="font-weight: bold; color: #9a3412;">${r.orderId}</td><td style="font-family: monospace;">${r.trackingNumber}</td><td style="text-align: center; font-weight: bold; color: #6b21a8;">تم الاستلام بالمخزن</td><td>${r.notes || '-'}</td></tr>`; }); }
    
    page2Content += `
                </tbody>
            </table>
            <div class="pdf-block-avoid" style="display: flex; justify-content: space-between; gap: 16px; margin-top: 20px; padding-top: 15px; border-top: 1px solid #e2e8f0;">
                <div style="width: 48%; text-align: center; padding: 12px; border: 1px dashed #cbd5e1; border-radius: 8px; background-color: #f8fafc;">
                    <p style="font-weight: bold; color: #1e293b; font-size: 11.5px; margin: 0;">مسؤول مستودع كوريان بيوتيز</p>
                    <div style="padding-top: 30px; color: #cbd5e1; font-size: 9px;">توقيع واعتماد المسؤول</div>
                </div>
                <div style="width: 48%; text-align: center; padding: 12px; border: 1px dashed #cbd5e1; border-radius: 8px; background-color: #f8fafc;">
                    <p style="font-weight: bold; color: #1e293b; font-size: 11.5px; margin: 0;">مندوب شركة الشحن المستلم</p>
                    <div style="padding-top: 30px; color: #cbd5e1; font-size: 9px;">توقيع وبصمة المندوب بالاستلام</div>
                </div>
            </div>
        </div>
    `;
    page2.innerHTML = page2Content; renderContainer.appendChild(page2);

    const element = document.getElementById('pdf-container-render');
    document.getElementById('pdf-template-wrapper').classList.remove('hidden');

    const opt = { 
        margin: 0.2, 
        filename: `Manifest_الشامل_المتسلسل_${cName}.pdf`, 
        image: { type: 'jpeg', quality: 0.98 }, 
        html2canvas: { scale: 2, useCORS: true, logging: false }, 
        jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' } 
    };

    setTimeout(() => {
        html2pdf().from(element).set(opt).save().then(() => {
            document.getElementById('pdf-template-wrapper').classList.add('hidden');
            renderContainer.innerHTML = ''; loader.remove();
            showNotification("✓ تم استخراج المانيفست المتسلسل الشامل بنجاح وبدون تقطيع!");
        }).catch(() => { document.getElementById('pdf-template-wrapper').classList.add('hidden'); loader.remove(); });
    }, 1000); 
}
