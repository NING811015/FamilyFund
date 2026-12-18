/**
 * 家庭共同基金 - 主應用邏輯（精簡雙欄首頁、獨立請款頁、公式總覽、管理頁面與自製彈窗）
 */
(function () {
  const appRoot = document.getElementById('app-root');
  const blockerEl = document.getElementById('external-blocker');
  const unboundEl = document.getElementById('unbound-view');
  const loadingEl = document.getElementById('loading-overlay');
  const loadingPetImgEl = document.getElementById('loading-pet-img');
  const loadingTextEl = document.getElementById('loading-text');
  const HOME_PET_ROSTER = [
    { src: 'assets/pet-kaikai.png', name: '凱凱', side: 'left' },
    { src: 'assets/pet-aguai.png', name: '阿乖', side: 'right' },
    { src: 'assets/pet-haohao.png', name: '浩浩', side: 'left' },
    { src: 'assets/pet-yaya.png', name: '丫丫', side: 'right' },
  ];
  let loadingPetIndex = Math.floor(Math.random() * HOME_PET_ROSTER.length);
  const previewBannerEl = document.getElementById('preview-banner');
  const modalRoot = document.getElementById('modal-root');

  function getTodayTaiwan() {
    try {
      const formatted = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
        return formatted;
      }
    } catch (e) {}
    const d = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function getPrevIsoDate(isoDate) {
    const parts = String(isoDate).split('-');
    const d = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10) - 1));
    return (
      d.getUTCFullYear() + '-' +
      String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(d.getUTCDate()).padStart(2, '0')
    );
  }

  function formatMoney(num) {
    const n = Number(num) || 0;
    return '$' + n.toLocaleString('zh-TW');
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function makeRequestId(prefix) {
    return (prefix || 'REQ') + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  }

  function setLoading(show, text) {
    if (show && loadingEl.classList.contains('hidden')) {
      loadingPetIndex = (loadingPetIndex + 1) % HOME_PET_ROSTER.length;
      if (loadingPetImgEl) {
        loadingPetImgEl.src = HOME_PET_ROSTER[loadingPetIndex].src;
      }
    }
    loadingTextEl.textContent = text || '處理中，請稍候...';
    loadingEl.classList.toggle('hidden', !show);
  }

  // ==================== 自製 Modal 彈窗系統 ====================
  function closeModal() {
    modalRoot.classList.add('hidden');
    modalRoot.innerHTML = '';
  }

  function openCustomModal(innerHtml, onMount, dialogClass) {
    modalRoot.innerHTML = '<div class="modal-dialog' + (dialogClass ? ' ' + dialogClass : '') + '">' + innerHtml + '</div>';
    modalRoot.classList.remove('hidden');
    modalRoot.onclick = function (e) {
      if (e.target === modalRoot) {
        closeModal();
      }
    };
    if (onMount) {
      onMount(modalRoot.querySelector('.modal-dialog'));
    }
  }

  function openConfirmModal(opts) {
    const confirmCls = opts.danger ? 'btn-danger' : 'btn-primary';
    const html =
      '<h3 class="modal-title">' + escapeHtml(opts.title || '請確認') + '</h3>' +
      '<p class="sub-text" style="color:var(--text);font-size:0.98rem;">' + escapeHtml(opts.message || '') + '</p>' +
      '<div class="btn-grid-2">' +
      '<button type="button" class="btn btn-outline" id="mdl-cancel">' + escapeHtml(opts.cancelText || '取消') + '</button>' +
      '<button type="button" class="btn ' + confirmCls + '" id="mdl-confirm">' + escapeHtml(opts.confirmText || '確認') + '</button>' +
      '</div>';

    openCustomModal(html, function (dlg) {
      dlg.querySelector('#mdl-cancel').onclick = closeModal;
      dlg.querySelector('#mdl-confirm').onclick = async function () {
        closeModal();
        if (opts.onConfirm) {
          await opts.onConfirm();
        }
      };
    });
  }

  function openExternalReceiptUrl(url) {
    if (!url) return;
    if (
      !store.previewMode &&
      window.liff &&
      window.liff.isInClient &&
      window.liff.isInClient() &&
      window.liff.openWindow
    ) {
      window.liff.openWindow({ url: url, external: true });
      return;
    }
    window.open(url, '_blank', 'noopener');
  }

  function openReceiptsModal(urls) {
    if (!urls || !urls.length) return;
    if (urls.length === 1) {
      openExternalReceiptUrl(urls[0]);
      return;
    }
    const linksHtml = urls.map(function (u, idx) {
      return '<a class="receipt-link" href="' + escapeHtml(u) + '" data-ext-rec="' + idx + '" target="_blank" rel="noopener">開啟單據圖片 ' + (idx + 1) + '</a>';
    }).join('');
    openCustomModal(
      '<h3 class="modal-title">單據圖片（' + urls.length + ' 張）</h3>' +
      linksHtml +
      '<button type="button" class="btn btn-outline" id="mdl-close-rec">關閉</button>',
      function (dlg) {
        dlg.querySelectorAll('[data-ext-rec]').forEach(function (linkEl) {
          linkEl.onclick = function (e) {
            e.preventDefault();
            const idx = parseInt(this.getAttribute('data-ext-rec'), 10);
            openExternalReceiptUrl(urls[idx]);
          };
        });
        dlg.querySelector('#mdl-close-rec').onclick = closeModal;
      }
    );
  }

  function promptSendGroupMessage(notifyText, baseMessage, flashType) {
    const msg = String(notifyText || '').trim();
    if (!msg) return;
    const check = window.LiffAuth.canSendGroupMessage ? window.LiffAuth.canSendGroupMessage() : { allowed: false };
    if (!check.allowed) {
      if (check.reason === 'wrong_group') {
        store.flash = { type: flashType || 'warning', message: baseMessage + '（非設定之家庭群組，已略過發送通知）' };
        render();
      }
      return;
    }
    if (check.preview) {
      window.LiffAuth.sendGroupMessage(msg).catch(function () {});
      return;
    }
    openConfirmModal({
      title: '群組通知',
      message: '帳務已寫入完成，是否將明細發送至目前 LINE 群組？',
      cancelText: '略過',
      confirmText: '發送',
      onConfirm: async function () {
        try {
          const sent = await window.LiffAuth.sendGroupMessage(msg);
          if (sent && sent.sent) {
            store.flash = { type: flashType || 'success', message: baseMessage + '，並已發送群組通知。' };
          }
        } catch (msgErr) {
          store.flash = { type: 'warning', message: baseMessage + '（群組通知略過：' + msgErr.message + '）' };
        }
        render();
      },
    });
  }

  // ==================== 全域狀態 ====================
  const store = {
    previewMode: false,
    view: 'home', // home | claim | preview | fundDetail | admin
    homePetIndex: Math.floor(Math.random() * HOME_PET_ROSTER.length),
    user: { member: '寗', isManager: true, userId: 'PREVIEW_USER' },
    summary: {},
    categoriesByFund: {},
    flash: null,
    claimForm: {
      fund_type: '公基金',
      requester: '寗',
      expense_date: getTodayTaiwan(),
      text: '',
      images: [],
      arithmeticError: '',
      isSubmitting: false,
    },
    previewData: {
      fund_type: '公基金',
      requester: '寗',
      engine: '',
      degraded: false,
      warning: '',
      items: [],
      availableImages: [],
      isSubmitting: false,
    },
    fundDetail: {
      fund_type: '公基金',
      filter: 'all', // all | expense | income
      categories: [],
      query: '',
      data: null,
    },
    fundCache: {},
    fundCacheVersion: {},
    prefetchPromises: {},
    admin: {
      initializedFund: false,
      tab: 'pending', // pending | income | rules
      fund_type: '公基金',
      paid_date: getTodayTaiwan(),
      selectedExpIds: {},
      syncTransferIncome: true,
      detailCache: {},
      billingMonth: getTodayTaiwan().slice(0, 7),
      incomeRows: [], // { payer, checked, amount }
      isSubmitting: false,
    },
  };

  // ==================== 本機預覽假資料引擎 ====================
  const mockDb = {
    summary: {
      '公基金': {
        fund_type: '公基金',
        current_balance: 61927,
        total_income: 324000,
        total_paid_expense: 262073,
        pending_count: 3,
        pending_amount: 1920,
      },
      '鳥公款': {
        fund_type: '鳥公款',
        current_balance: 46853,
        total_income: 180810,
        total_paid_expense: 133957,
        pending_count: 1,
        pending_amount: 1500,
      },
    },
    categories_by_fund: {
      '公基金': [
        '日常雜支', '家電用品', '清潔用品', '洗衣用品', '廚房用品',
        '清淨機耗材', '掃拖機器人耗材', '管理費', '電費', '水費',
        '瓦斯費', '電話費', '房屋稅', '燃料稅', '人情送禮',
      ],
      '鳥公款': [
        '居家清潔', '鳥食物', '鳥玩具', '鳥醫療', '鳥住宿',
        '人情送禮', '節日餐', '宗教迷信', '公款互轉',
      ],
    },
    pending: [
      {
        exp_id: 'EXP-20261128-001',
        fund_type: '公基金',
        expense_date: '2026-11-28',
        requester: '爸',
        item_name: '電話費',
        category: '電話費',
        amount: 70,
        original_amount: null,
        billing_cycle: '2026/10/16-2026/11/15',
        note: '座機帳單',
        receipt_urls: ['https://drive.google.com/'],
        status: '待核銷',
        payout_id: '',
        paid_date: '',
      },
      {
        exp_id: 'EXP-20261201-001',
        fund_type: '公基金',
        expense_date: '2026-12-01',
        requester: '爸',
        item_name: '電費',
        category: '電費',
        amount: 1200,
        original_amount: null,
        billing_cycle: '2026/10/12-2026/12/10',
        note: '台電帳單',
        receipt_urls: ['https://drive.google.com/', 'https://drive.google.com/'],
        status: '待核銷',
        payout_id: '',
        paid_date: '',
      },
      {
        exp_id: 'EXP-20261202-001',
        fund_type: '公基金',
        expense_date: '2026-12-02',
        requester: '媽',
        item_name: '過碳酸鈉',
        category: '清潔用品',
        amount: 650,
        original_amount: null,
        billing_cycle: '',
        note: '',
        receipt_urls: [],
        status: '待核銷',
        payout_id: '',
        paid_date: '',
      },
      {
        exp_id: 'EXP-20261201-002',
        fund_type: '鳥公款',
        expense_date: '2026-12-01',
        requester: '媽',
        item_name: '清潔費',
        category: '居家清潔',
        amount: 1500,
        original_amount: null,
        billing_cycle: '2026/12',
        note: '375元*4小時',
        receipt_urls: [],
        status: '待核銷',
        payout_id: '',
        paid_date: '',
      },
    ],
    paid: [
      {
        exp_id: 'EXP-20261126-002',
        fund_type: '公基金',
        expense_date: '2026-11-26',
        requester: '媽',
        item_name: '通水管',
        category: '日常雜支',
        amount: 2000,
        original_amount: null,
        billing_cycle: '',
        note: '廚房排水管',
        receipt_urls: ['https://drive.google.com/'],
        status: '已撥款',
        payout_id: 'LEGACY-NOTION',
        paid_date: '2026-11-26',
      },
      {
        exp_id: 'EXP-20261121-001',
        fund_type: '鳥公款',
        expense_date: '2026-11-21',
        requester: '筑',
        item_name: '鳥澡盆',
        category: '鳥玩具',
        amount: 90,
        original_amount: null,
        billing_cycle: '',
        note: '旋轉花市20.5吋',
        receipt_urls: [],
        status: '已撥款',
        payout_id: 'LEGACY-NOTION',
        paid_date: '2026-11-21',
      },
    ],
    incomes: [
      {
        inc_id: 'INC-20261101-001',
        fund_type: '公基金',
        income_date: '2026-11-01',
        billing_month: '2026-11',
        payer: '爸',
        income_type: '每月固定',
        amount: 2500,
        status: '有效',
        note: '',
      },
      {
        inc_id: 'INC-20261115-001',
        fund_type: '鳥公款',
        income_date: '2026-11-15',
        billing_month: '2026-11',
        payer: '筑',
        income_type: '每月固定',
        amount: 3000,
        status: '有效',
        note: '',
      },
    ],
    payouts: [],
    rules: [
      {
        rule_id: 'RUL-001',
        fund_type: '公基金',
        rule_category: '月繳金額',
        target_member: '全員',
        numeric_value: 3000,
        rule_content: '爸、媽、寗、筑每人每月繳納 $3,000（月收合計 $12,000）',
        effective_date: '2024-09-01',
        end_date: '2026-06-30',
        status: '已廢止',
        meeting_ref: '2024.09.03討論',
      },
      {
        rule_id: 'RUL-002',
        fund_type: '公基金',
        rule_category: '月繳金額',
        target_member: '全員',
        numeric_value: 2500,
        rule_content: '爸、媽、寗、筑每人每月繳納 $2,500（月收合計 $10,000）',
        effective_date: '2026-07-01',
        end_date: '',
        status: '現行有效',
        meeting_ref: '2026.07.03討論',
      },
      {
        rule_id: 'RUL-003',
        fund_type: '公基金',
        rule_category: '支用範圍',
        target_member: '全員',
        numeric_value: null,
        rule_content: '水費、電費、瓦斯費、管理費、房屋稅、燃料稅及日用消耗品等家用雜支',
        effective_date: '2024-09-01',
        end_date: '',
        status: '現行有效',
        meeting_ref: '2024.09.03討論',
      },
      {
        rule_id: 'RUL-005',
        fund_type: '鳥公款',
        rule_category: '月繳金額',
        target_member: '全員',
        numeric_value: 6000,
        rule_content: '爸 $1,000、媽 $1,000、寗 $1,000、筑 $3,000（月收合計 $6,000）',
        effective_date: '2024-12-01',
        end_date: '',
        status: '現行有效',
        meeting_ref: '2024.12.10討論',
      },
      {
        rule_id: 'RUL-006',
        fund_type: '鳥公款',
        rule_category: '支用範圍',
        target_member: '全員',
        numeric_value: null,
        rule_content: '居家清潔、鳥食醫療玩具、慶生餐、人情請客、宗教行為',
        effective_date: '2025-08-01',
        end_date: '',
        status: '現行有效',
        meeting_ref: '2025.08.11討論',
      },
    ],
  };

  function recomputeMockSummary() {
    ['公基金', '鳥公款'].forEach(function (ft) {
      const pend = mockDb.pending.filter(function (x) { return x.fund_type === ft && x.status === '待核銷'; });
      mockDb.summary[ft].pending_count = pend.length;
      mockDb.summary[ft].pending_amount = pend.reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);
    });
  }

  async function apiCall(action, payload) {
    if (!store.previewMode) {
      return window.LiffAuth.callApi(action, payload);
    }

    await new Promise(function (r) { setTimeout(r, 120); });
    recomputeMockSummary();

    if (action === 'getDashboard') {
      return {
        ok: true,
        user: store.user,
        summary: JSON.parse(JSON.stringify(mockDb.summary)),
        categories_by_fund: mockDb.categories_by_fund,
      };
    }

    if (action === 'getFundDetail') {
      const ft = payload.fund_type;
      return {
        ok: true,
        user: store.user,
        fund_type: ft,
        summary: JSON.parse(JSON.stringify(mockDb.summary[ft])),
        pending_expenses: mockDb.pending.filter(function (x) { return x.fund_type === ft && x.status === '待核銷'; }),
        paid_expenses: mockDb.paid.filter(function (x) { return x.fund_type === ft && x.status === '已撥款'; }),
        incomes: mockDb.incomes.filter(function (x) { return x.fund_type === ft && x.status === '有效'; }),
        payouts: mockDb.payouts.filter(function (x) { return x.fund_type === ft; }),
        rules: mockDb.rules.filter(function (x) { return x.fund_type === ft || x.fund_type === '共同'; }),
        categories: mockDb.categories_by_fund[ft],
      };
    }

    if (action === 'uploadClaimImages') {
      const imgs = Array.isArray(payload.images) ? payload.images : [];
      return {
        ok: true,
        uploaded_images: imgs.map(function (im, i) {
          return {
            fileId: 'PREVIEW-FILE-' + (i + 1),
            url: 'https://drive.google.com/file/d/PREVIEW-FILE-' + (i + 1) + '/view',
            mimeType: (im && im.mimeType) || 'image/jpeg',
          };
        }),
      };
    }

    if (action === 'parseClaim') {
      const preUp = Array.isArray(payload.uploaded_images) ? payload.uploaded_images : [];
      const hasImg = (payload.images && payload.images.length > 0) || preUp.length > 0;
      const allUrls = preUp.length
        ? preUp.map(function (u) { return u.url; })
        : (hasImg ? ['https://drive.google.com/'] : []);
      const items = parseLocalTextPreview(payload.text, payload.fund_type, payload.expense_date);
      if (items && items.length && (!hasImg || payload.skip_ai)) {
        const mapped = items.map(function (it, idx) {
          it.receipt_urls = idx === 0 ? allUrls.slice() : [];
          return it;
        });
        return {
          ok: true,
          fund_type: payload.fund_type,
          requester: payload.requester,
          engine: 'local_zero_token',
          degraded: false,
          warning: '',
          items: mapped,
        };
      }
      return {
        ok: true,
        fund_type: payload.fund_type,
        requester: payload.requester,
        engine: 'gemini_flash',
        degraded: false,
        warning: '',
        items: [{
          item_name: payload.text ? payload.text.slice(0, 12) : '預覽單據品項',
          category: mockDb.categories_by_fund[payload.fund_type][0],
          amount: 350,
          expense_date: payload.expense_date,
          billing_cycle: '',
          note: payload.text || '',
          receipt_urls: allUrls,
        }],
      };
    }

    if (action === 'submitClaims') {
      const created = payload.items.map(function (it, idx) {
        const rec = {
          exp_id: 'EXP-PREVIEW-' + Date.now() + '-' + idx,
          fund_type: it.fund_type,
          expense_date: it.expense_date,
          requester: it.requester,
          item_name: it.item_name,
          category: it.category,
          amount: Number(it.amount),
          original_amount: null,
          billing_cycle: it.billing_cycle || '',
          note: it.note || '',
          receipt_urls: it.receipt_urls || [],
          status: '待核銷',
          payout_id: '',
          paid_date: '',
        };
        mockDb.pending.push(rec);
        return rec;
      });
      recomputeMockSummary();
      return {
        ok: true,
        created: created,
        notify_text: '📝 【預覽】請款登記成功（' + created.length + ' 筆）',
        summary: JSON.parse(JSON.stringify(mockDb.summary)),
      };
    }

    if (action === 'updateExpenseAdmin') {
      const idx = mockDb.pending.findIndex(function (x) { return x.exp_id === payload.exp_id; });
      if (idx >= 0) {
        const cur = mockDb.pending[idx];
        if (payload.void_single) {
          cur.status = '已作廢';
        } else {
          if (payload.new_fund_type && payload.new_fund_type !== cur.fund_type) {
            cur.fund_type = payload.new_fund_type;
            const allowed = mockDb.categories_by_fund[cur.fund_type] || [];
            if (allowed.indexOf(cur.category) === -1) cur.category = allowed[0];
          }
          if (payload.new_item_name) cur.item_name = payload.new_item_name;
          if (payload.new_category) cur.category = payload.new_category;
          if (payload.new_amount !== undefined && Number(payload.new_amount) !== cur.amount) {
            if (cur.original_amount === null) cur.original_amount = cur.amount;
            cur.amount = Number(payload.new_amount);
          }
          if (payload.new_billing_cycle !== undefined) cur.billing_cycle = payload.new_billing_cycle;
          if (payload.new_note !== undefined) cur.note = payload.new_note;
        }
      }
      recomputeMockSummary();
      return { ok: true, summary: JSON.parse(JSON.stringify(mockDb.summary)) };
    }

    if (action === 'batchPayout') {
      let total = 0;
      payload.exp_ids.forEach(function (id) {
        const item = mockDb.pending.find(function (x) { return x.exp_id === id; });
        if (item) {
          item.status = '已撥款';
          item.payout_id = 'PAY-PREVIEW-' + payload.payee;
          item.paid_date = payload.paid_date;
          total += item.amount;
          mockDb.paid.unshift(item);
        }
      });
      mockDb.summary[payload.fund_type].total_paid_expense += total;
      mockDb.summary[payload.fund_type].current_balance -= total;
      mockDb.payouts.unshift({
        payout_id: 'PAY-PREVIEW-' + payload.payee,
        fund_type: payload.fund_type,
        paid_date: payload.paid_date,
        payer_manager: store.user.member,
        payee: payload.payee,
        payout_type: payload.payout_type,
        total_amount: total,
        item_count: payload.exp_ids.length,
        summary_text: '預覽核銷 ' + payload.exp_ids.length + ' 筆',
        status: '有效',
      });
      recomputeMockSummary();
      return {
        ok: true,
        payout_id: 'PAY-PREVIEW-' + payload.payee,
        notify_text: '💸 【預覽】核銷撥款 ' + payload.payee + ' $' + total,
        summary: JSON.parse(JSON.stringify(mockDb.summary)),
      };
    }

    if (action === 'voidPayout') {
      const p = mockDb.payouts.find(function (x) { return x.payout_id === payload.payout_id; });
      if (p) p.status = '已沖銷作廢';
      mockDb.pending.forEach(function (x) {
        if (x.payout_id === payload.payout_id) {
          x.status = '待核銷';
          x.payout_id = '';
          mockDb.summary[x.fund_type].total_paid_expense -= x.amount;
          mockDb.summary[x.fund_type].current_balance += x.amount;
        }
      });
      recomputeMockSummary();
      return { ok: true, summary: JSON.parse(JSON.stringify(mockDb.summary)) };
    }

    if (action === 'addIncome') {
      const items = payload.items || [payload];
      let sum = 0;
      items.forEach(function (it) {
        const amt = Number(it.amount);
        sum += amt;
        mockDb.incomes.unshift({
          inc_id: 'INC-PREVIEW-' + Date.now(),
          fund_type: it.fund_type,
          income_date: it.income_date,
          billing_month: it.billing_month,
          payer: it.payer,
          income_type: it.income_type,
          amount: amt,
          status: '有效',
          note: it.note || '',
        });
        mockDb.summary[it.fund_type].total_income += amt;
        mockDb.summary[it.fund_type].current_balance += amt;
      });
      return {
        ok: true,
        total_amount: sum,
        notify_text: '💰 【預覽】入帳 $' + sum,
        summary: JSON.parse(JSON.stringify(mockDb.summary)),
      };
    }

    if (action === 'publishRuleRevision') {
      const today = getTodayTaiwan();
      const eff = payload.effective_date || today;
      const prevDay = getPrevIsoDate(eff);
      const isImm = eff <= today;
      const entries = [
        { rule_category: '月繳金額', content: (payload.amount_content || '').trim() },
        { rule_category: '支用範圍', content: (payload.usage_content || '').trim() },
        { rule_category: '其他', content: (payload.other_content || '').trim() },
      ].filter(function (e) { return Boolean(e.content); });

      entries.forEach(function (entry) {
        if (entry.rule_category === '月繳金額') {
          mockDb.rules.forEach(function (r) {
            if (r.fund_type === payload.fund_type && r.rule_category === '月繳金額' && r.status === '現行有效') {
              r.end_date = prevDay;
              if (isImm) r.status = '已廢止';
            }
          });
        }
        mockDb.rules.unshift({
          rule_id: 'RUL-PREVIEW-' + (mockDb.rules.length + 1),
          fund_type: payload.fund_type,
          rule_category: entry.rule_category,
          target_member: '全員',
          numeric_value: null,
          rule_content: entry.content,
          effective_date: eff,
          end_date: '',
          status: isImm ? '現行有效' : '已排程生效',
          meeting_ref: payload.meeting_ref || '',
        });
      });
      return { ok: true };
    }

    if (action === 'deprecateRule') {
      const target = mockDb.rules.find(function (r) { return r.rule_id === payload.rule_id; });
      if (target) {
        const oldStatus = target.status;
        const prevDay = target.effective_date ? getPrevIsoDate(target.effective_date) : '';
        target.end_date = getTodayTaiwan();
        target.status = '已廢止';
        if (oldStatus === '已排程生效' && target.rule_category === '月繳金額') {
          mockDb.rules.forEach(function (r) {
            if (
              r.rule_id !== target.rule_id &&
              r.fund_type === target.fund_type &&
              r.rule_category === '月繳金額' &&
              r.status === '現行有效' &&
              r.end_date &&
              (!prevDay || r.end_date === prevDay)
            ) {
              r.end_date = '';
            }
          });
        }
      }
      return { ok: true };
    }

    return { ok: true };
  }

  // ==================== 純文字算式前端即時驗算 ====================
  function parseLocalTextPreview(rawText, fundType, defaultDate) {
    let text = String(rawText || '').trim().replace(/＋/g, '+').replace(/＝/g, '=').replace(/：/g, ':');
    text = text.replace(/(\d),(?=\d{3}(?:\D|$))/g, '$1');
    if (!text) return null;

    let declaredTotal = null;
    const lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) return null;

    const lastLine = lines[lines.length - 1];
    const standalone = /^(?:=|合計|總計|共)\s*(?:NT\$|\$)?\s*(\d+)\s*(?:元)?$/i.exec(lastLine);
    if (standalone) {
      declaredTotal = parseInt(standalone[1], 10);
      lines.pop();
    } else {
      const inline = /^(.*?)=\s*(?:NT\$|\$)?\s*(\d+)\s*(?:元)?$/i.exec(lastLine);
      if (inline) {
        declaredTotal = parseInt(inline[2], 10);
        lines[lines.length - 1] = inline[1].trim();
      }
    }

    const entries = [];
    function splitItemAndQty(rawItemName, rawNote) {
      let item = String(rawItemName || '').trim();
      let note = String(rawNote || '').trim();
      const qm = /^(.+?)\s*(?:[*x×])?\s*(\d+\s*(?:個|包|入|盒|瓶|罐|組|袋|捲|卷|抽|支|條|片|張|箱|打|串|桶|顆|粒|雙|對|本|台|隻|套|份|件|次|小時|分鐘|天|月))$/i.exec(item);
      if (qm) {
        const cleanItem = qm[1].replace(/[*x×:\s]+$/, '').trim();
        const qty = qm[2].replace(/\s+/g, '');
        if (cleanItem && !/^\d+$/.test(cleanItem)) {
          item = cleanItem;
          note = note ? (qty + ' ' + note) : qty;
        }
      }
      return { item_name: item, note: note };
    }

    function parseSeg(seg) {
      let m = /^(.+?)\s+(?:(NT\$|\$)\s*)?(\d+)\s*(元)?(?:\s+(.*))?$/i.exec(seg);
      if (m && !/[*+\-/=]/.test(m[1].slice(-1))) {
        const itemRaw = m[1].replace(/[:]+$/, '').trim();
        const hasCurrencyMark = Boolean(m[2] || m[4]);
        const noteRaw = (m[5] || '').trim();
        const looksLikeInlineAmount = !hasCurrencyMark && !noteRaw && /[\u4e00-\u9fff]\d+$/.test(itemRaw);
        const amt = parseInt(m[3], 10);
        if (!looksLikeInlineAmount && itemRaw && !/^\d+$/.test(itemRaw) && !isNaN(amt) && amt > 0) {
          const sp1 = splitItemAndQty(itemRaw, noteRaw);
          return { item_name: sp1.item_name, amount: amt, note: sp1.note };
        }
      }
      m = /^([^\s]*[^\d\s$=+:]+)\s*[:]?\s*(?:NT\$|\$)?\s*(\d+)\s*(?:元)?(?:\s+(.*))?$/i.exec(seg);
      if (m) {
        const item2Raw = m[1].replace(/[:]+$/, '').trim();
        const amt2 = parseInt(m[2], 10);
        const note2Raw = (m[3] || '').trim();
        if (item2Raw && !/^\d+$/.test(item2Raw) && !isNaN(amt2) && amt2 > 0) {
          const sp2 = splitItemAndQty(item2Raw, note2Raw);
          return { item_name: sp2.item_name, amount: amt2, note: sp2.note };
        }
      }
      return null;
    }

    let hasUnparsed = false;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l) continue;
      if (l.indexOf('+') !== -1) {
        const parts = l.split('+').map(function (p) { return p.trim(); }).filter(Boolean).map(parseSeg);
        if (parts.length >= 2 && parts.every(Boolean)) {
          parts.forEach(function (p) { entries.push(p); });
          continue;
        }
      }
      const single = parseSeg(l);
      if (!single) {
        hasUnparsed = true;
        break;
      }
      entries.push(single);
    }

    if (hasUnparsed || !entries.length) {
      if (declaredTotal !== null) {
        const err = new Error('算式驗算失敗：\n已輸入總額 $' + declaredTotal + '，部分明細無法解析金額，請檢查。');
        err.isArithmeticMismatch = true;
        throw err;
      }
      return null;
    }

    if (declaredTotal !== null && entries.length) {
      const sum = entries.reduce(function (acc, e) { return acc + e.amount; }, 0);
      if (sum !== declaredTotal) {
        const err = new Error('算式驗算不符：明細加總為 $' + sum + '，但輸入總額為 $' + declaredTotal);
        err.isArithmeticMismatch = true;
        throw err;
      }
    }

    const defaultCat = (store.categoriesByFund[fundType] || ['日常雜支'])[0];
    return entries.map(function (e) {
      return {
        item_name: e.item_name,
        category: defaultCat,
        amount: e.amount,
        expense_date: defaultDate,
        billing_cycle: '',
        note: e.note,
        receipt_urls: [],
      };
    });
  }

  function validateClaimArithmetic() {
    store.claimForm.arithmeticError = '';
    if (!store.claimForm.text.trim()) return true;
    try {
      parseLocalTextPreview(store.claimForm.text, store.claimForm.fund_type, store.claimForm.expense_date);
      return true;
    } catch (e) {
      if (e.isArithmeticMismatch) {
        store.claimForm.arithmeticError = e.message;
        return false;
      }
      return true;
    }
  }

  // ==================== 共用元素輔助 ====================
  function renderFabBack() {
    const cls = store.view === 'admin' ? 'fab-back above-tabs' : 'fab-back';
    return '<button type="button" class="' + cls + '" id="btn-fab-home" aria-label="返回">←</button>';
  }

  function advanceHomePet() {
    store.homePetIndex = (store.homePetIndex + 1) % HOME_PET_ROSTER.length;
  }

  let flashTimerId = null;
  let lastTimedFlashRef = null;

  function clearFlash(skipRender) {
    if (flashTimerId) {
      clearTimeout(flashTimerId);
      flashTimerId = null;
    }
    lastTimedFlashRef = null;
    store.flash = null;
    const flashEl = document.getElementById('flash-alert');
    if (flashEl && flashEl.parentNode) {
      flashEl.parentNode.removeChild(flashEl);
    }
    if (!skipRender) {
      const active = document.activeElement;
      const isEditing = active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
      if (!isEditing) {
        render();
      }
    }
  }

  function bindFlashBehavior() {
    const flashEl = document.getElementById('flash-alert');
    if (!flashEl || !store.flash) {
      if (flashTimerId) {
        clearTimeout(flashTimerId);
        flashTimerId = null;
      }
      lastTimedFlashRef = null;
      return;
    }
    flashEl.onclick = function () {
      clearFlash(false);
    };
    if (store.flash.type === 'success') {
      if (store.flash !== lastTimedFlashRef) {
        if (flashTimerId) {
          clearTimeout(flashTimerId);
        }
        lastTimedFlashRef = store.flash;
        flashTimerId = setTimeout(function () {
          clearFlash(false);
        }, 4000);
      }
    } else {
      if (flashTimerId) {
        clearTimeout(flashTimerId);
        flashTimerId = null;
      }
      lastTimedFlashRef = null;
    }
  }

  function resetClaimForm() {
    store.claimForm.fund_type = '公基金';
    store.claimForm.requester = (store.user && store.user.member) || '爸';
    store.claimForm.expense_date = getTodayTaiwan();
    store.claimForm.text = '';
    store.claimForm.images = [];
    store.claimForm.arithmeticError = '';
    store.claimForm.isSubmitting = false;
    store.previewData.items = [];
    store.previewData.availableImages = [];
    store.previewData.warning = '';
  }

  function bindFabBack() {
    const btn = document.getElementById('btn-fab-home');
    if (btn) {
      btn.onclick = function () {
        clearFlash(true);
        if (store.view === 'claim' || store.view === 'preview') {
          resetClaimForm();
        }
        advanceHomePet();
        store.view = 'home';
        render();
      };
    }
  }

  function getPetSrcForAlertType(type) {
    if (type === 'error' || type === 'warning') return 'assets/pet-yaya.png';
    if (type === 'success') return 'assets/pet-aguai.png';
    if (type === 'info') return 'assets/pet-kaikai.png';
    return '';
  }

  function renderAlertBox(type, message, opts) {
    const o = opts || {};
    const cls = type === 'error'
      ? 'alert-error'
      : (type === 'warning' ? 'alert-warning' : (type === 'info' ? 'alert-info' : 'alert-success'));
    const petSrc = getPetSrcForAlertType(type);
    const petHtml = petSrc ? '<img src="' + petSrc + '" alt="" class="alert-pet" />' : '';
    const idAttr = o.id ? ' id="' + escapeHtml(o.id) + '"' : '';
    const dismCls = o.dismissible ? ' alert-dismissible' : '';
    const roleAttr = o.dismissible ? ' role="button" title="點擊關閉"' : '';
    const closeHtml = o.dismissible ? '<span class="alert-close" aria-hidden="true">×</span>' : '';
    return (
      '<div' + idAttr + ' class="alert ' + cls + ' alert-with-pet' + dismCls + '"' + roleAttr + '>' +
      petHtml +
      '<div class="alert-msg">' + escapeHtml(message) + '</div>' +
      closeHtml +
      '</div>'
    );
  }

  function renderFlash() {
    if (!store.flash) return '';
    return renderAlertBox(store.flash.type, store.flash.message, { id: 'flash-alert', dismissible: true });
  }

  function renderEmptyState(message) {
    return (
      '<div class="empty-state">' +
      '<img src="assets/pet-kaikai.png" alt="" class="alert-pet" />' +
      '<div class="empty-state-msg">' + escapeHtml(message) + '</div>' +
      '</div>'
    );
  }

  function renderUnboundView(whoamiData) {
    appRoot.classList.add('hidden');
    unboundEl.classList.remove('hidden');
    unboundEl.innerHTML =
      '<h1 class="page-title">首次使用設定提示</h1>' +
      '<p class="sub-text">請將 ID 交給管理員以設定白名單。</p>' +
      '<div class="field-group">' +
      '<label class="field-label">您的 LINE userId</label>' +
      '<div class="mono-box">' + escapeHtml(whoamiData.userId) + '</div>' +
      '<button type="button" class="btn btn-outline" id="btn-copy-uid">複製 userId</button>' +
      '</div>';

    document.getElementById('btn-copy-uid').onclick = function () {
      navigator.clipboard && navigator.clipboard.writeText(whoamiData.userId);
      this.textContent = '已複製 userId';
    };
  }

  // ==================== 畫面 1：首頁 ====================
  function renderHome() {
    const pub = store.summary['公基金'] || {};
    const bird = store.summary['鳥公款'] || {};
    const totalPending = (Number(pub.pending_count) || 0) + (Number(bird.pending_count) || 0);

    function balanceCard(name, s) {
      return (
        '<button type="button" class="balance-card" data-open-fund="' + name + '">' +
        '<span class="balance-name">' + name + '</span>' +
        '<span class="balance-amount">' + formatMoney(s.current_balance) + '</span>' +
        '<span class="balance-sub">總收入 ' + formatMoney(s.total_income) + '<br>總支出 ' + formatMoney(s.total_paid_expense) + '</span>' +
        '</button>'
      );
    }

    const adminHtml = store.user.isManager
      ? '<div class="circle-wrap">' +
        '<button type="button" class="circle-secondary" id="btn-go-admin">管理頁面</button>' +
        (totalPending > 0 ? '<span class="circle-badge">!</span>' : '') +
        '</div>'
      : '';

    const pet = HOME_PET_ROSTER[store.homePetIndex % HOME_PET_ROSTER.length];
    const petStageHtml =
      '<div class="home-pet-stage is-' + pet.side + '">' +
      '<button type="button" class="home-pet-btn" id="btn-home-pet" aria-label="站崗小鳥：' + pet.name + '（點擊切換）">' +
      '<img src="' + pet.src + '" alt="' + pet.name + '" class="home-pet-img" />' +
      '</button>' +
      '</div>';

    appRoot.innerHTML =
      '<div class="home-screen">' +
      renderFlash() +
      '<section class="home-balance-grid">' +
      balanceCard('公基金', pub) +
      balanceCard('鳥公款', bird) +
      '</section>' +
      '<div class="home-center">' +
      '<button type="button" class="circle-hero" id="btn-go-claim">請款單</button>' +
      adminHtml +
      '</div>' +
      petStageHtml +
      '</div>';

    const petBtn = document.getElementById('btn-home-pet');
    if (petBtn) {
      petBtn.onclick = function () {
        advanceHomePet();
        render();
      };
    }

    appRoot.querySelectorAll('[data-open-fund]').forEach(function (btn) {
      btn.onclick = function () {
        openFundDetail(this.getAttribute('data-open-fund'));
      };
    });

    document.getElementById('btn-go-claim').onclick = function () {
      store.flash = null;
      store.view = 'claim';
      render();
    };

    const adminBtn = document.getElementById('btn-go-admin');
    if (adminBtn) {
      adminBtn.onclick = openAdminPage;
    }
  }

  // ==================== 畫面 2：請款單 ====================
  function renderClaim() {
    const f = store.claimForm;

    const fundButtons = ['公基金', '鳥公款'].map(function (ft) {
      return '<button type="button" class="fund-toggle-btn ' + (f.fund_type === ft ? 'active' : '') + '" data-claim-fund="' + ft + '">' + ft + '</button>';
    }).join('');

    const memberButtons = window.APP_CONFIG.MEMBERS.map(function (m) {
      return '<button type="button" class="choice-btn ' + (f.requester === m ? 'active' : '') + '" data-claim-req="' + m + '">' + m + '</button>';
    }).join('');

    const thumbsHtml = f.images.length
      ? '<div class="thumb-strip">' +
        f.images.map(function (img, idx) {
          return (
            '<div class="thumb-chip">' +
            '<img src="' + img.dataUrl + '" alt="單據" class="thumb-img" />' +
            '<button type="button" class="link-btn" data-del-img="' + idx + '">刪除</button>' +
            '</div>'
          );
        }).join('') +
        '</div>'
      : '';

    const errBanner = f.arithmeticError
      ? renderAlertBox('error', f.arithmeticError)
      : '';

    const canAi = !f.arithmeticError && !f.isSubmitting && f.images.length > 0;
    const canDirect = !f.arithmeticError && !f.isSubmitting && f.text.trim().length > 0;

    appRoot.innerHTML =
      renderFabBack() +
      renderFlash() +
      '<h1 class="page-title">請款單</h1>' +
      '<div class="form-stack big">' +

      '<div class="date-fund-row">' +
      '<div class="field-group">' +
      '<label class="field-label" for="claim-date">消費日*</label>' +
      '<input type="date" id="claim-date" class="input-control" value="' + escapeHtml(f.expense_date) + '" />' +
      '</div>' +
      '<div class="field-group">' +
      '<label class="field-label">基金別*</label>' +
      '<div class="fund-toggle">' + fundButtons + '</div>' +
      '</div>' +
      '</div>' +

      '<div class="field-group">' +
      '<label class="field-label">請款人*</label>' +
      '<div class="choice-grid-4">' + memberButtons + '</div>' +
      '</div>' +

      '<div class="field-group">' +
      '<label class="field-label" for="claim-text">簡單打字</label>' +
      '<textarea id="claim-text" class="textarea-control ' + (f.arithmeticError ? 'input-error' : '') + '" placeholder="水費250&#10;舒潔衛生紙6包300">' + escapeHtml(f.text) + '</textarea>' +
      errBanner +
      '</div>' +

      '<div class="field-group">' +
      '<span class="field-label">附加單據</span>' +
      (f.images.length < 5 ? '<label for="claim-images" class="file-link">＋ 選擇照片</label>' : '') +
      '<input type="file" id="claim-images" class="hidden" accept="image/*" multiple />' +
      thumbsHtml +
      '</div>' +

      '<div class="btn-grid-2">' +
      '<button type="button" class="btn btn-outline" id="btn-ai-parse" ' + (canAi ? '' : 'disabled') + '>AI 辨識圖片</button>' +
      '<button type="button" class="btn btn-primary" id="btn-direct-claim" ' + (canDirect ? '' : 'disabled') + '>明細核對</button>' +
      '</div>' +
      '</div>';

    bindFabBack();

    appRoot.querySelectorAll('[data-claim-fund]').forEach(function (btn) {
      btn.onclick = function () {
        store.claimForm.fund_type = this.getAttribute('data-claim-fund');
        render();
      };
    });

    appRoot.querySelectorAll('[data-claim-req]').forEach(function (btn) {
      btn.onclick = function () {
        store.claimForm.requester = this.getAttribute('data-claim-req');
        render();
      };
    });

    document.getElementById('claim-date').onchange = function () {
      store.claimForm.expense_date = this.value || getTodayTaiwan();
    };

    document.getElementById('claim-images').onchange = async function (e) {
      const files = e.target.files;
      if (!files || !files.length) return;
      try {
        setLoading(true, '讀取圖片中...');
        const res = await window.ImageCompressor.compressFiles(files, store.claimForm.images.length);
        store.claimForm.images = store.claimForm.images.concat(res.compressed);
        if (res.truncated) {
          store.flash = { type: 'warning', message: '最多上傳 5 張單據。' };
        }
      } catch (err) {
        store.flash = { type: 'error', message: err.message };
      } finally {
        setLoading(false);
        render();
      }
    };

    appRoot.querySelectorAll('[data-del-img]').forEach(function (btn) {
      btn.onclick = function () {
        const idx = parseInt(this.getAttribute('data-del-img'), 10);
        store.claimForm.images.splice(idx, 1);
        render();
      };
    });

    const textEl = document.getElementById('claim-text');
    textEl.oninput = function () {
      const prevErr = store.claimForm.arithmeticError;
      store.claimForm.text = this.value;
      validateClaimArithmetic();
      const aiBtn = document.getElementById('btn-ai-parse');
      const dirBtn = document.getElementById('btn-direct-claim');
      if (aiBtn) aiBtn.disabled = Boolean(store.claimForm.arithmeticError) || !store.claimForm.images.length;
      if (dirBtn) dirBtn.disabled = Boolean(store.claimForm.arithmeticError) || !store.claimForm.text.trim();
      if (prevErr !== store.claimForm.arithmeticError) {
        const pos = this.selectionStart;
        render();
        const newEl = document.getElementById('claim-text');
        if (newEl) {
          newEl.focus();
          newEl.setSelectionRange(pos, pos);
        }
      }
    };

    function buildDegradedPreviewData(uploadedImages, availableImages, reason) {
      const fundType = store.claimForm.fund_type;
      const defaultDate = store.claimForm.expense_date;
      const defaultCat = (store.categoriesByFund[fundType] || ['日常雜支'])[0];
      const urls = (uploadedImages || []).map(function (u) { return u.url; }).filter(Boolean);
      const rawText = store.claimForm.text.trim();
      let items = null;
      if (rawText) {
        try {
          const localItems = parseLocalTextPreview(rawText, fundType, defaultDate);
          if (localItems && localItems.length) {
            items = localItems.map(function (it, idx) {
              it.receipt_urls = idx === 0 ? urls.slice() : [];
              return it;
            });
          }
        } catch (ignoreErr) {}
      }
      if (!items) {
        items = [{
          item_name: '',
          category: defaultCat,
          amount: '',
          expense_date: defaultDate,
          billing_cycle: '',
          note: rawText,
          receipt_urls: urls,
        }];
      }
      return {
        fund_type: fundType,
        requester: store.claimForm.requester,
        engine: 'degraded_manual',
        degraded: true,
        warning: reason || 'AI 辨識超過 25 秒或暫時忙碌，單據已安全存檔，請手動填入品項與金額',
        items: items,
        availableImages: availableImages || [],
        isSubmitting: false,
      };
    }

    async function runParseClaim(skipAi) {
      if (store.claimForm.isSubmitting) return;
      if (!validateClaimArithmetic()) {
        render();
        return;
      }
      store.claimForm.isSubmitting = true;
      const aiBtnEl = document.getElementById('btn-ai-parse');
      const dirBtnEl = document.getElementById('btn-direct-claim');
      if (aiBtnEl) aiBtnEl.disabled = true;
      if (dirBtnEl) dirBtnEl.disabled = true;
      let uploadedImages = [];
      let availableImages = [];
      try {
        store.flash = null;
        if (store.claimForm.images.length) {
          setLoading(true, '正在上傳單據圖片...');
          const upRes = await apiCall('uploadClaimImages', {
            requester: store.claimForm.requester,
            expense_date: store.claimForm.expense_date,
            images: store.claimForm.images.map(function (img) {
              return { mimeType: img.mimeType, dataUrl: img.dataUrl };
            }),
          });
          uploadedImages = (upRes && upRes.uploaded_images) || [];
          availableImages = uploadedImages.map(function (u, i) {
            const localImg = store.claimForm.images[i];
            return {
              url: u.url,
              thumb: (localImg && localImg.dataUrl) || '',
            };
          });
        }

        const msg = skipAi
          ? '整理明細中...'
          : 'AI 辨識中...';
        setLoading(true, msg);
        const res = await apiCall('parseClaim', {
          fund_type: store.claimForm.fund_type,
          requester: store.claimForm.requester,
          expense_date: store.claimForm.expense_date,
          text: store.claimForm.text,
          skip_ai: skipAi,
          uploaded_images: uploadedImages,
        });
        store.previewData = {
          fund_type: res.fund_type,
          requester: res.requester,
          engine: res.engine,
          degraded: Boolean(res.degraded),
          warning: res.warning || '',
          items: res.items || [],
          availableImages: availableImages,
          isSubmitting: false,
        };
        store.view = 'preview';
      } catch (err) {
        if (err && err.code === 'UNAUTHORIZED') {
          clearDashCache(store.user && store.user.userId);
          store.flash = { type: 'error', message: 'LINE 登入憑證已過期，請關閉並從 LINE 群組重新開啟' };
        } else if (uploadedImages.length && !skipAi) {
          const reason = (err && err.code === 'TIMEOUT')
            ? 'AI 辨識超過 25 秒，單據圖片已安全存檔，請手動填入品項與金額'
            : 'AI 服務暫時異常，單據圖片已安全存檔，請手動填入品項與金額';
          store.previewData = buildDegradedPreviewData(uploadedImages, availableImages, reason);
          store.view = 'preview';
        } else {
          store.flash = { type: 'error', message: err.message };
        }
      } finally {
        store.claimForm.isSubmitting = false;
        setLoading(false);
        render();
      }
    }

    document.getElementById('btn-ai-parse').onclick = function () { runParseClaim(false); };
    document.getElementById('btn-direct-claim').onclick = function () { runParseClaim(true); };
  }

  // ==================== 畫面 3：請款確認 ====================
  function renderPreview() {
    const p = store.previewData;
    const engineLabel = p.engine === 'local_zero_token'
      ? '本地解析'
      : (p.engine === 'degraded_manual' ? '手動輸入' : 'AI 辨識');

    const warnHtml = p.warning
      ? renderAlertBox('warning', p.warning)
      : '';

    const availImgs = Array.isArray(p.availableImages) ? p.availableImages : [];
    const blocksHtml = p.items.map(function (it, idx) {
      const mergeBtn = idx > 0
        ? '<button type="button" class="link-btn" data-merge-prev="' + idx + '">與上筆合併</button>'
        : '';
      const delBtn = p.items.length > 1
        ? '<button type="button" class="link-btn link-danger" data-del-preview="' + idx + '">刪除</button>'
        : '';
      const curUrls = Array.isArray(it.receipt_urls) ? it.receipt_urls : [];
      const imgCount = curUrls.length;

      let receiptSectionHtml = '';
      if (availImgs.length > 0) {
        const pickBtnsHtml = availImgs.map(function (imgObj, imgIdx) {
          const isSelected = curUrls.indexOf(imgObj.url) !== -1;
          const thumbHtml = imgObj.thumb
            ? '<img class="receipt-pick-thumb" src="' + imgObj.thumb + '" alt="圖 ' + (imgIdx + 1) + '" />'
            : '';
          return (
            '<button type="button" class="receipt-pick-btn ' + (isSelected ? 'active' : '') + '" ' +
            'data-toggle-rec-item="' + idx + '" data-toggle-rec-img="' + imgIdx + '" aria-pressed="' + (isSelected ? 'true' : 'false') + '">' +
            thumbHtml +
            '<span class="receipt-pick-label">' + (isSelected ? '✓ ' : '') + '圖 ' + (imgIdx + 1) + '</span>' +
            '</button>'
          );
        }).join('');
        receiptSectionHtml =
          '<div class="field-group">' +
          '<span class="field-label">對應單據（已選 ' + imgCount + ' 張）</span>' +
          '<div class="receipt-picker">' + pickBtnsHtml + '</div>' +
          '</div>';
      } else if (imgCount > 0) {
        receiptSectionHtml = '<div class="sub-text">已附單據：' + imgCount + ' 張</div>';
      }

      return (
        '<div class="block">' +
        '<div class="block-header">' +
        '<span class="badge badge-accent">第 ' + (idx + 1) + ' 筆</span>' +
        '<div class="action-row">' +
        '<button type="button" class="link-btn" data-split-item="' + idx + '">拆成兩筆</button>' +
        mergeBtn +
        delBtn +
        '</div>' +
        '</div>' +
        '<div class="field-group"><label class="field-label">品項*</label>' +
        '<input type="text" class="input-control" data-pv-field="item_name" data-pv-idx="' + idx + '" value="' + escapeHtml(it.item_name) + '" /></div>' +
        '<div class="field-group"><label class="field-label">金額*</label>' +
        '<input type="number" inputmode="numeric" class="input-control" data-pv-field="amount" data-pv-idx="' + idx + '" value="' + escapeHtml(it.amount) + '" /></div>' +
        '<div class="field-group"><label class="field-label">消費日*</label>' +
        '<input type="date" class="input-control" data-pv-field="expense_date" data-pv-idx="' + idx + '" value="' + escapeHtml(it.expense_date) + '" /></div>' +
        '<div class="field-group"><label class="field-label">計費週期</label>' +
        '<input type="text" class="input-control" data-pv-field="billing_cycle" data-pv-idx="' + idx + '" value="' + escapeHtml(it.billing_cycle || '') + '" placeholder="例：2026/11" /></div>' +
        '<div class="field-group"><label class="field-label">備註</label>' +
        '<input type="text" class="input-control" data-pv-field="note" data-pv-idx="' + idx + '" value="' + escapeHtml(it.note || '') + '" /></div>' +
        receiptSectionHtml +
        '</div>'
      );
    }).join('');

    let unassignedHtml = '';
    if (availImgs.length > 0) {
      const assignedSet = {};
      p.items.forEach(function (it) {
        (it.receipt_urls || []).forEach(function (u) { assignedSet[u] = true; });
      });
      const missingLabels = [];
      availImgs.forEach(function (imgObj, imgIdx) {
        if (!assignedSet[imgObj.url]) {
          missingLabels.push('圖 ' + (imgIdx + 1));
        }
      });
      if (missingLabels.length) {
        unassignedHtml = '<div class="sub-text receipt-unassigned-hint">提醒：' + escapeHtml(missingLabels.join('、')) + ' 尚未指定給任何品項</div>';
      }
    }

    const totalSum = p.items.reduce(function (acc, it) { return acc + (Number(it.amount) || 0); }, 0);

    appRoot.innerHTML =
      renderFabBack() +
      renderFlash() +
      '<h1 class="page-title">請款確認 <span class="badge">' + engineLabel + '</span></h1>' +
      '<p class="sub-text">' + escapeHtml(p.fund_type) + '｜請款人：' + escapeHtml(p.requester) + '</p>' +
      warnHtml +
      blocksHtml +
      unassignedHtml +
      '<div class="sum-line"><span>合計金額</span><span id="preview-total">' + formatMoney(totalSum) + '</span></div>' +
      '<div class="btn-grid-2">' +
      '<button type="button" class="btn btn-outline" id="btn-back-claim">返回修改</button>' +
      '<button type="button" class="btn btn-success" id="btn-submit-claims" ' + (p.isSubmitting ? 'disabled' : '') + '>確認送出</button>' +
      '</div>';

    bindFabBack();

    appRoot.querySelectorAll('[data-toggle-rec-item]').forEach(function (btn) {
      btn.onclick = function () {
        const itemIdx = parseInt(this.getAttribute('data-toggle-rec-item'), 10);
        const imgIdx = parseInt(this.getAttribute('data-toggle-rec-img'), 10);
        const targetItem = store.previewData.items[itemIdx];
        const targetImg = (store.previewData.availableImages || [])[imgIdx];
        if (!targetItem || !targetImg || !targetImg.url) return;
        const list = Array.isArray(targetItem.receipt_urls) ? targetItem.receipt_urls.slice() : [];
        const pos = list.indexOf(targetImg.url);
        if (pos >= 0) {
          list.splice(pos, 1);
        } else {
          list.push(targetImg.url);
        }
        // 依上傳順序排列已選圖片連結
        const ordered = [];
        (store.previewData.availableImages || []).forEach(function (imgObj) {
          if (list.indexOf(imgObj.url) !== -1 && ordered.indexOf(imgObj.url) === -1) {
            ordered.push(imgObj.url);
          }
        });
        list.forEach(function (u) {
          if (ordered.indexOf(u) === -1) ordered.push(u);
        });
        targetItem.receipt_urls = ordered;
        render();
      };
    });

    appRoot.querySelectorAll('[data-pv-field]').forEach(function (el) {
      el.oninput = function () {
        const idx = parseInt(this.getAttribute('data-pv-idx'), 10);
        const field = this.getAttribute('data-pv-field');
        store.previewData.items[idx][field] = this.value;
        if (field === 'amount') {
          const sum = store.previewData.items.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);
          const totalEl = document.getElementById('preview-total');
          if (totalEl) totalEl.textContent = formatMoney(sum);
        }
      };
    });

    appRoot.querySelectorAll('[data-split-item]').forEach(function (btn) {
      btn.onclick = function () {
        const idx = parseInt(this.getAttribute('data-split-item'), 10);
        const orig = store.previewData.items[idx];
        const copy = JSON.parse(JSON.stringify(orig));
        const rawName = String(orig.item_name || '').trim();
        const parts = rawName.split(/(?:\s*[、,，+]+\s*|[\s\u3000]+)/).filter(Boolean);
        if (parts.length >= 2) {
          orig.item_name = parts[0];
          copy.item_name = parts.slice(1).join(' ');
        }
        copy.amount = '';
        store.previewData.items.splice(idx + 1, 0, copy);
        render();
      };
    });

    appRoot.querySelectorAll('[data-merge-prev]').forEach(function (btn) {
      btn.onclick = function () {
        const idx = parseInt(this.getAttribute('data-merge-prev'), 10);
        if (idx <= 0) return;
        const prev = store.previewData.items[idx - 1];
        const cur = store.previewData.items[idx];
        prev.item_name = [prev.item_name, cur.item_name].filter(Boolean).join(' + ');
        prev.amount = (Number(prev.amount) || 0) + (Number(cur.amount) || 0);
        if (!prev.billing_cycle && cur.billing_cycle) {
          prev.billing_cycle = cur.billing_cycle;
        }
        prev.note = [prev.note, cur.note].filter(Boolean).join('；');
        const urls = (prev.receipt_urls || []).concat(cur.receipt_urls || []);
        prev.receipt_urls = urls.filter(function (u, i) { return urls.indexOf(u) === i; });
        store.previewData.items.splice(idx, 1);
        render();
      };
    });

    appRoot.querySelectorAll('[data-del-preview]').forEach(function (btn) {
      btn.onclick = function () {
        const idx = parseInt(this.getAttribute('data-del-preview'), 10);
        store.previewData.items.splice(idx, 1);
        render();
      };
    });

    document.getElementById('btn-back-claim').onclick = function () {
      clearFlash(true);
      store.view = 'claim';
      render();
    };

    document.getElementById('btn-submit-claims').onclick = async function () {
      const items = store.previewData.items;
      for (let i = 0; i < items.length; i++) {
        if (!String(items[i].item_name || '').trim()) {
          store.flash = { type: 'error', message: '第 ' + (i + 1) + ' 筆名稱空白請修正' };
          render();
          return;
        }
        const amt = Number(items[i].amount);
        if (items[i].amount === '' || isNaN(amt) || Math.round(amt) <= 0) {
          store.flash = { type: 'error', message: '第 ' + (i + 1) + ' 筆金額必須大於 0' };
          render();
          return;
        }
      }

      store.previewData.isSubmitting = true;
      this.disabled = true;
      let pendingNotifyText = '';
      let successFlashMsg = '';
      try {
        setLoading(true, '正在送出...');
        const payloadItems = items.map(function (it) {
          return {
            fund_type: p.fund_type,
            requester: p.requester,
            expense_date: it.expense_date,
            item_name: String(it.item_name).trim(),
            category: it.category,
            amount: Math.round(Number(it.amount)),
            billing_cycle: String(it.billing_cycle || '').trim(),
            note: String(it.note || '').trim(),
            receipt_urls: it.receipt_urls || [],
          };
        });
        const res = await apiCall('submitClaims', {
          request_id: makeRequestId('CLAIM'),
          fund_type: p.fund_type,
          requester: p.requester,
          items: payloadItems,
        });
        if (res.summary) {
          store.summary = res.summary;
          syncDashCacheSummary();
        }
        invalidateFundCache(p.fund_type);
        prefetchAllFunds();
        pendingNotifyText = res.notify_text || '';
        successFlashMsg = '請款登記完成（共 ' + res.created.length + ' 筆）';
        resetClaimForm();
        store.flash = { type: 'success', message: successFlashMsg };
        advanceHomePet();
        store.view = 'home';
      } catch (err) {
        if (err && err.code === 'UNAUTHORIZED') {
          clearDashCache(store.user && store.user.userId);
          store.flash = { type: 'error', message: 'LINE 登入憑證已過期，請關閉並從 LINE 群組重新開啟' };
        } else {
          store.flash = { type: 'error', message: err.message };
        }
      } finally {
        store.previewData.isSubmitting = false;
        setLoading(false);
        render();
      }
      if (pendingNotifyText) {
        promptSendGroupMessage(pendingNotifyText, successFlashMsg, 'success');
      }
    };
  }

  // ==================== 背景預載與畫面 4：基金收支明細 ====================
  async function fetchFundDetailCached(fundType, forceRefresh) {
    if (!forceRefresh && store.fundCache[fundType]) {
      return store.fundCache[fundType];
    }
    if (!forceRefresh && store.prefetchPromises[fundType]) {
      return await store.prefetchPromises[fundType];
    }
    const reqVersion = store.fundCacheVersion[fundType] || 0;
    const p = apiCall('getFundDetail', { fund_type: fundType, limit: 500 }).then(function (res) {
      if ((store.fundCacheVersion[fundType] || 0) === reqVersion) {
        store.fundCache[fundType] = res;
        delete store.prefetchPromises[fundType];
      }
      return res;
    }).catch(function (err) {
      if ((store.fundCacheVersion[fundType] || 0) === reqVersion) {
        delete store.prefetchPromises[fundType];
      }
      throw err;
    });
    store.prefetchPromises[fundType] = p;
    return await p;
  }

  function invalidateFundCache(fundType) {
    if (fundType) {
      store.fundCacheVersion[fundType] = (store.fundCacheVersion[fundType] || 0) + 1;
      delete store.fundCache[fundType];
      delete store.admin.detailCache[fundType];
      delete store.prefetchPromises[fundType];
    } else {
      ['公基金', '鳥公款'].forEach(function (ft) {
        store.fundCacheVersion[ft] = (store.fundCacheVersion[ft] || 0) + 1;
      });
      store.fundCache = {};
      store.admin.detailCache = {};
      store.prefetchPromises = {};
    }
  }

  function prefetchAllFunds() {
    ['公基金', '鳥公款'].forEach(function (ft) {
      if (!store.fundCache[ft] && !store.prefetchPromises[ft]) {
        fetchFundDetailCached(ft, false).catch(function () {});
      }
    });
  }

  async function openFundDetail(fundType) {
    try {
      store.flash = null;
      if (!store.fundCache[fundType]) {
        setLoading(true, '正在載入' + fundType + '...');
      }
      const res = await fetchFundDetailCached(fundType, false);
      store.fundDetail = {
        fund_type: fundType,
        filter: 'all',
        categories: [],
        query: '',
        data: res,
      };
      store.view = 'fundDetail';
    } catch (err) {
      store.flash = { type: 'error', message: err.message };
    } finally {
      setLoading(false);
      render();
    }
  }

  let detailStickyScrollCleanup = null;

  function unbindDetailStickyScroll() {
    if (detailStickyScrollCleanup) {
      detailStickyScrollCleanup();
      detailStickyScrollCleanup = null;
    }
  }

  function bindDetailStickyScroll() {
    unbindDetailStickyScroll();
    const headerEl = document.getElementById('sticky-detail-header');
    if (!headerEl) return;

    let isCompact = (window.scrollY || window.pageYOffset || 0) > 56;
    headerEl.classList.toggle('is-compact', isCompact);
    let ticking = false;

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        const y = window.scrollY || window.pageYOffset || 0;
        if (!isCompact && y > 56) {
          isCompact = true;
          headerEl.classList.add('is-compact');
        } else if (isCompact && y <= 12) {
          isCompact = false;
          headerEl.classList.remove('is-compact');
        }
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    detailStickyScrollCleanup = function () {
      window.removeEventListener('scroll', onScroll);
    };
  }

  /**
   * 將搜尋關鍵字安全高亮標記於純文字（先切分再跳脫 HTML，避免破壞實體編碼）。
   */
  function highlightMatchedText(text, tokens) {
    const raw = String(text === null || text === undefined ? '' : text);
    if (!tokens || !tokens.length || !raw) return escapeHtml(raw);
    const escapedTokens = tokens
      .filter(Boolean)
      .slice()
      .sort(function (a, b) { return b.length - a.length; })
      .map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    if (!escapedTokens.length) return escapeHtml(raw);

    const re = new RegExp('(' + escapedTokens.join('|') + ')', 'gi');
    let out = '';
    let lastIdx = 0;
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (m.index > lastIdx) {
        out += escapeHtml(raw.slice(lastIdx, m.index));
      }
      out += '<mark class="tx-highlight">' + escapeHtml(m[0]) + '</mark>';
      lastIdx = m.index + m[0].length;
    }
    if (lastIdx < raw.length) {
      out += escapeHtml(raw.slice(lastIdx));
    }
    return out;
  }

  /**
   * 取得目前基金的支出類別清單（含明細中既有但未列於設定的類別）。
   */
  function getFundExpenseCategories(fd) {
    const d = fd.data || {};
    const baseExpCats = (d.categories && d.categories.length)
      ? d.categories
      : (store.categoriesByFund[fd.fund_type] || []);
    const seen = {};
    const list = [];
    baseExpCats.forEach(function (c) {
      if (c && !seen[c]) {
        seen[c] = true;
        list.push(c);
      }
    });
    (d.paid_expenses || []).forEach(function (e) {
      if (e.category && !seen[e.category]) {
        seen[e.category] = true;
        list.push(e.category);
      }
    });
    return list;
  }

  /**
   * 取得目前基金的收入類型清單（含明細中既有但未列於預設的類型）。
   */
  function getFundIncomeTypes(fd) {
    const d = fd.data || {};
    const seen = {};
    const list = [];
    ['每月固定', '公款互轉', '其他'].forEach(function (t) {
      seen[t] = true;
      list.push(t);
    });
    (d.incomes || []).forEach(function (inc) {
      if (inc.income_type && !seen[inc.income_type]) {
        seen[inc.income_type] = true;
        list.push(inc.income_type);
      }
    });
    return list;
  }

  /**
   * 開啟共用自製類別選擇彈窗（獨立高層覆層，支援單選與複選模式）。
   */
  function openCategoryPicker(opts) {
    const prev = document.getElementById('cat-picker-backdrop');
    if (prev && prev.parentNode) {
      prev.parentNode.removeChild(prev);
    }

    const categories = opts.categories || [];
    const isMultiple = Boolean(opts.multiple);
    const draftSelected = isMultiple
      ? (Array.isArray(opts.selected) ? opts.selected.slice() : [])
      : [];
    const singleSelected = isMultiple ? '' : String(opts.selected || '');

    const chipsHtml = categories.map(function (c) {
      const isActive = isMultiple ? (draftSelected.indexOf(c) !== -1) : (singleSelected === c);
      return '<button type="button" class="cat-pick-chip ' + (isActive ? 'active' : '') + '" data-pick-cat="' + escapeHtml(c) + '">' + escapeHtml(c) + '</button>';
    }).join('');

    const footHtml = isMultiple
      ? '<div class="cat-picker-foot">' +
        '<button type="button" class="cat-picker-confirm-btn" id="cat-picker-confirm">確認</button>' +
        '</div>'
      : '';

    const backdrop = document.createElement('div');
    backdrop.id = 'cat-picker-backdrop';
    backdrop.className = 'cat-picker-backdrop';
    backdrop.innerHTML =
      '<div class="cat-picker-dialog" role="dialog" aria-modal="true">' +
      '<div class="cat-picker-head">' +
      '<h3 class="modal-title">' + escapeHtml(opts.title || '選擇類別') + '</h3>' +
      '<button type="button" class="cat-picker-close" id="cat-picker-close" aria-label="關閉">✕</button>' +
      '</div>' +
      '<div class="cat-picker-body">' +
      '<div class="cat-pick-grid">' + chipsHtml + '</div>' +
      '</div>' +
      footHtml +
      '</div>';

    function closePicker() {
      if (backdrop.parentNode) {
        backdrop.parentNode.removeChild(backdrop);
      }
    }

    backdrop.onclick = function (e) {
      if (e.target === backdrop) {
        closePicker();
      }
    };
    backdrop.querySelector('#cat-picker-close').onclick = closePicker;

    backdrop.querySelectorAll('[data-pick-cat]').forEach(function (btn) {
      btn.onclick = function () {
        const val = this.getAttribute('data-pick-cat');
        if (!isMultiple) {
          closePicker();
          if (opts.onSelect) {
            opts.onSelect(val);
          }
          return;
        }
        const idx = draftSelected.indexOf(val);
        if (idx === -1) {
          draftSelected.push(val);
          this.classList.add('active');
        } else {
          draftSelected.splice(idx, 1);
          this.classList.remove('active');
        }
      };
    });

    const confirmBtn = backdrop.querySelector('#cat-picker-confirm');
    if (confirmBtn) {
      confirmBtn.onclick = function () {
        closePicker();
        if (opts.onSelect) {
          opts.onSelect(draftSelected.slice());
        }
      };
    }

    document.body.appendChild(backdrop);
  }

  /**
   * 依類型、類別與關鍵字篩選收支明細，並排序回傳。
   */
  function getFilteredFundTransactions(fd) {
    const d = fd.data || {};
    const combined = [];
    if (fd.filter === 'all' || fd.filter === 'expense') {
      (d.paid_expenses || []).forEach(function (e) {
        combined.push({ kind: 'expense', date: e.expense_date || '', data: e });
      });
    }
    if (fd.filter === 'all' || fd.filter === 'income') {
      (d.incomes || []).forEach(function (inc) {
        combined.push({ kind: 'income', date: inc.income_date || '', data: inc });
      });
    }
    combined.sort(function (a, b) { return b.date.localeCompare(a.date); });

    const tokens = String(fd.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const selectedCats = Array.isArray(fd.categories) ? fd.categories : [];
    const isSearching = selectedCats.length > 0 || tokens.length > 0;

    const items = combined.filter(function (row) {
      if (selectedCats.length > 0) {
        if (fd.filter === 'income') {
          if (row.kind !== 'income' || selectedCats.indexOf(row.data.income_type) === -1) return false;
        } else {
          if (row.kind !== 'expense' || selectedCats.indexOf(row.data.category) === -1) return false;
        }
      }

      if (tokens.length > 0) {
        let haystack = '';
        if (row.kind === 'income') {
          const inc = row.data;
          haystack = [
            inc.billing_month,
            inc.income_type,
            inc.payer,
            inc.note,
            inc.income_date,
            inc.amount,
            inc.inc_id,
          ].join(' ').toLowerCase();
        } else {
          const e = row.data;
          haystack = [
            e.item_name,
            e.category,
            e.requester,
            e.billing_cycle,
            e.note,
            e.expense_date,
            e.paid_date,
            e.amount,
            e.original_amount !== null ? e.original_amount : '',
            e.exp_id,
            e.payout_id,
          ].join(' ').toLowerCase();
        }
        for (let i = 0; i < tokens.length; i++) {
          if (haystack.indexOf(tokens[i]) === -1) return false;
        }
      }
      return true;
    });

    return { items: items, isSearching: isSearching, tokens: tokens };
  }

  function getDetailCategoryButtonLabel(categories, filter) {
    if (!categories || !categories.length) {
      return filter === 'income' ? '全部類型' : '全部類別';
    }
    if (categories.length === 1) return categories[0];
    return '已選 ' + categories.length + (filter === 'income' ? ' 項' : ' 類');
  }

  function formatMatchedAmountSummary(items) {
    if (!items || !items.length) return '';
    let incTotal = 0;
    let expTotal = 0;
    let hasInc = false;
    let hasExp = false;
    items.forEach(function (row) {
      const amt = Number(row.data && row.data.amount) || 0;
      if (row.kind === 'income') {
        hasInc = true;
        incTotal += amt;
      } else {
        hasExp = true;
        expTotal += amt;
      }
    });
    if (hasInc && hasExp) {
      return ' (收' + formatMoney(incTotal) + '／支' + formatMoney(expTotal) + ')';
    }
    return ' (共' + formatMoney(hasInc ? incTotal : expTotal) + ')';
  }

  function updateDetailCategoryButtonLabel() {
    const btnEl = document.getElementById('detail-cat-btn');
    if (!btnEl) return;
    const cats = Array.isArray(store.fundDetail.categories) ? store.fundDetail.categories : [];
    const textEl = btnEl.querySelector('.cat-btn-text');
    if (textEl) {
      textEl.textContent = getDetailCategoryButtonLabel(cats, store.fundDetail.filter);
    }
    btnEl.classList.toggle('is-filtered', cats.length > 0);
  }

  /**
   * 僅局部重繪明細列表與狀態列，避免輸入法組字或聚焦中斷。
   */
  function renderFundDetailList() {
    const fd = store.fundDetail;
    const listEl = document.getElementById('detail-tx-list');
    const statusBarEl = document.getElementById('detail-status-bar');
    const clearBtnEl = document.getElementById('detail-clear-query');
    if (!listEl) return;

    updateDetailCategoryButtonLabel();

    if (clearBtnEl) {
      clearBtnEl.classList.toggle('hidden', !fd.query);
    }

    const result = getFilteredFundTransactions(fd);
    const items = result.items;
    const isSearching = result.isSearching;
    const tokens = result.tokens;

    if (statusBarEl) {
      statusBarEl.classList.toggle('hidden', !isSearching);
      if (isSearching) {
        statusBarEl.innerHTML =
          '<span>符合 ' + items.length + ' 筆' + escapeHtml(formatMatchedAmountSummary(items)) + '</span>' +
          '<button type="button" class="detail-reset-btn" id="btn-detail-reset">清除篩選</button>';
        const resetBtn = document.getElementById('btn-detail-reset');
        if (resetBtn) {
          resetBtn.onclick = function () {
            fd.categories = [];
            fd.query = '';
            const inputEl = document.getElementById('detail-search-input');
            if (inputEl) inputEl.value = '';
            renderFundDetailList();
          };
        }
      } else {
        statusBarEl.innerHTML = '';
      }
    }

    const visible = isSearching ? items : items.slice(0, 120);
    const rowsHtml = visible.map(function (row, idx) {
      if (row.kind === 'income') {
        const inc = row.data;
        const sub = inc.income_date + '｜' + inc.income_type + '｜繳款人：' + inc.payer;
        return (
          '<div class="tx-row">' +
          '<div class="tx-top">' +
          '<span class="tx-title">' + highlightMatchedText((inc.billing_month || '入帳') + ' 入帳', tokens) + '</span>' +
          '<span class="tx-amount income">+' + highlightMatchedText(formatMoney(inc.amount), tokens) + '</span>' +
          '</div>' +
          '<div class="tx-bottom"><div class="tx-sub">' +
          highlightMatchedText(sub + (inc.note ? '｜' + inc.note : ''), tokens) +
          '</div></div>' +
          '</div>'
        );
      }

      const e = row.data;
      const origPart = (e.original_amount !== null && e.original_amount !== e.amount)
        ? '（原 ' + formatMoney(e.original_amount) + '）'
        : '';
      const sub = e.expense_date + '｜' + e.category + '｜請款人：' + e.requester;
      const extra = [e.billing_cycle, e.note].filter(Boolean).join('｜');
      const hasRec = e.receipt_urls && e.receipt_urls.length > 0;
      const recIcon = hasRec
        ? '<button type="button" class="emoji-btn" data-open-rec-tx="' + idx + '" aria-label="檢視單據">🧾</button>'
        : '';

      return (
        '<div class="tx-row">' +
        '<div class="tx-top">' +
        '<span class="tx-title">' + highlightMatchedText(e.item_name + origPart, tokens) + '</span>' +
        '<span class="tx-amount">-' + highlightMatchedText(formatMoney(e.amount), tokens) + '</span>' +
        '</div>' +
        '<div class="tx-bottom">' +
        '<div class="tx-sub">' +
        highlightMatchedText(sub, tokens) +
        (extra ? '<br>' + highlightMatchedText(extra, tokens) : '') +
        '</div>' +
        recIcon +
        '</div>' +
        '</div>'
      );
    }).join('');

    listEl.innerHTML = rowsHtml || renderEmptyState(isSearching ? '找不到符合條件的收支明細' : '目前沒有收支紀錄');

    listEl.querySelectorAll('[data-open-rec-tx]').forEach(function (btn) {
      btn.onclick = function () {
        const idx = parseInt(this.getAttribute('data-open-rec-tx'), 10);
        const item = visible[idx];
        if (item && item.data && item.data.receipt_urls) {
          openReceiptsModal(item.data.receipt_urls);
        }
      };
    });
  }

  function renderFundDetail() {
    const fd = store.fundDetail;
    const d = fd.data;
    const s = d.summary || {};

    const isIncomeTab = fd.filter === 'income';
    const pickerCats = isIncomeTab ? getFundIncomeTypes(fd) : getFundExpenseCategories(fd);
    fd.categories = (Array.isArray(fd.categories) ? fd.categories : []).filter(function (c) {
      return pickerCats.indexOf(c) !== -1;
    });
    const catLabel = getDetailCategoryButtonLabel(fd.categories, fd.filter);

    const filterBtns = [
      { key: 'all', label: '全部' },
      { key: 'expense', label: '支出' },
      { key: 'income', label: '收入' },
    ].map(function (t) {
      return '<button type="button" class="filter-btn ' + (fd.filter === t.key ? 'active' : '') + '" data-tx-filter="' + t.key + '">' + t.label + '</button>';
    }).join('');

    const catBtnHtml =
      '<button type="button" id="detail-cat-btn" class="detail-cat-btn' + (fd.categories.length > 0 ? ' is-filtered' : '') + '" aria-label="' + (isIncomeTab ? '收入類型篩選' : '類別篩選') + '">' +
      '<span class="cat-btn-text">' + escapeHtml(catLabel) + '</span>' +
      '<span class="cat-btn-arrow" aria-hidden="true">▾</span>' +
      '</button>';

    appRoot.innerHTML =
      renderFlash() +
      '<div class="sticky-detail-header" id="sticky-detail-header">' +
      '<div class="detail-head-top">' +
      '<div class="detail-head-titles">' +
      '<h1 class="page-title">' + escapeHtml(fd.fund_type) + '收支明細</h1>' +
      '<p class="pending-line">尚待核銷' + (Number(s.pending_count) || 0) + '筆/' + formatMoney(s.pending_amount) + '</p>' +
      '</div>' +
      '<button type="button" class="detail-back-btn" id="btn-fab-home" aria-label="返回">←</button>' +
      '</div>' +
      '<div class="filter-row">' + filterBtns + '</div>' +
      '<div class="detail-search-row">' +
      catBtnHtml +
      '<div class="detail-search-wrap">' +
      '<span class="detail-search-icon" aria-hidden="true">🔍</span>' +
      '<input id="detail-search-input" type="search" class="detail-search-input" placeholder="搜尋" autocomplete="off" />' +
      '<button type="button" id="detail-clear-query" class="detail-clear-btn hidden" aria-label="清除搜尋">✕</button>' +
      '</div>' +
      '</div>' +
      '<div id="detail-status-bar" class="detail-status-bar hidden"></div>' +
      '</div>' +
      '<div class="tx-list" id="detail-tx-list"></div>';

    const catBtnEl = document.getElementById('detail-cat-btn');
    const searchInputEl = document.getElementById('detail-search-input');
    const clearBtnEl = document.getElementById('detail-clear-query');

    if (catBtnEl) {
      catBtnEl.onclick = function () {
        if (searchInputEl && document.activeElement === searchInputEl) {
          searchInputEl.blur();
        }
        openCategoryPicker({
          title: isIncomeTab ? '選擇收入類型' : '選擇支出類別',
          categories: pickerCats,
          selected: fd.categories,
          multiple: true,
          onSelect: function (vals) {
            fd.categories = vals;
            renderFundDetailList();
          },
        });
      };
    }

    if (searchInputEl) {
      searchInputEl.value = fd.query || '';
      searchInputEl.oninput = function () {
        fd.query = this.value;
        renderFundDetailList();
      };
    }

    if (clearBtnEl) {
      clearBtnEl.onclick = function () {
        fd.query = '';
        if (searchInputEl) {
          searchInputEl.value = '';
          searchInputEl.focus();
        }
        renderFundDetailList();
      };
    }

    renderFundDetailList();
    bindFabBack();
    bindDetailStickyScroll();

    appRoot.querySelectorAll('[data-tx-filter]').forEach(function (btn) {
      btn.onclick = function () {
        const prevFilter = store.fundDetail.filter;
        const nextFilter = this.getAttribute('data-tx-filter');
        if ((prevFilter === 'income') !== (nextFilter === 'income')) {
          store.fundDetail.categories = [];
        }
        store.fundDetail.filter = nextFilter;
        render();
      };
    });
  }

  // ==================== 畫面 5：管理頁面 ====================
  function resetAdminIncomeRows() {
    const preset = window.APP_CONFIG.MONTHLY_QUOTA_PRESETS[store.admin.fund_type] || [];
    store.admin.incomeRows = preset.map(function (p) {
      return { payer: p.payer, checked: true, amount: String(p.amount) };
    });
  }

  async function loadAdminFundData(fundType, forceRefresh) {
    if (forceRefresh) {
      invalidateFundCache(fundType);
    }
    if (!store.fundCache[fundType]) {
      setLoading(true, '載入' + fundType + '資料...');
    }
    try {
      const res = await fetchFundDetailCached(fundType, Boolean(forceRefresh));
      store.admin.detailCache[fundType] = res;
      store.admin.selectedExpIds = {};
      resetAdminIncomeRows();
    } finally {
      setLoading(false);
    }
  }

  async function openAdminPage() {
    if (!store.user.isManager) {
      store.flash = { type: 'error', message: '此功能僅限管理人使用' };
      render();
      return;
    }
    try {
      store.flash = null;
      if (!store.admin.initializedFund) {
        store.admin.fund_type = store.user.member === '筑' ? '鳥公款' : '公基金';
        store.admin.initializedFund = true;
      }
      store.admin.tab = 'pending';
      await loadAdminFundData(store.admin.fund_type);
      store.view = 'admin';
    } catch (err) {
      store.flash = { type: 'error', message: err.message };
    }
    render();
  }

  function openEditExpenseModal(item) {
    const ad = store.admin;
    const cats = (store.categoriesByFund[ad.fund_type] || []).slice();
    if (item.category && cats.indexOf(item.category) === -1) {
      cats.push(item.category);
    }
    let selectedCategory = item.category || cats[0] || '';
    const otherFund = ad.fund_type === '公基金' ? '鳥公款' : '公基金';

    const html =
      '<div class="modal-fixed-header">' +
      '<h3 class="modal-title">調整明細</h3>' +
      '<p class="sub-text">請款人：' + escapeHtml(item.requester) + '</p>' +
      '</div>' +
      '<div class="modal-scroll-body">' +
      '<div class="form-stack">' +
      '<div class="field-group"><label class="field-label">品項*</label>' +
      '<input type="text" class="input-control" id="mdl-exp-name" value="' + escapeHtml(item.item_name) + '" /></div>' +
      '<div class="field-group"><label class="field-label">類別</label>' +
      '<button type="button" class="cat-picker-field-btn" id="mdl-exp-cat-btn">' +
      '<span class="cat-btn-text">' + escapeHtml(selectedCategory) + '</span>' +
      '<span class="cat-btn-arrow" aria-hidden="true">▾</span>' +
      '</button></div>' +
      '<div class="field-group"><label class="field-label">實撥金額</label>' +
      '<input type="number" inputmode="numeric" class="input-control" id="mdl-exp-amt" value="' + escapeHtml(item.amount) + '" /></div>' +
      '<div class="field-group"><label class="field-label">計費週期</label>' +
      '<input type="text" class="input-control" id="mdl-exp-cyc" value="' + escapeHtml(item.billing_cycle || '') + '" /></div>' +
      '<div class="field-group"><label class="field-label">備註</label>' +
      '<input type="text" class="input-control" id="mdl-exp-note" value="' + escapeHtml(item.note || '') + '" /></div>' +
      '</div>' +
      '</div>' +
      '<div class="modal-fixed-footer">' +
      '<div class="btn-grid-2">' +
      '<button type="button" class="btn btn-outline" id="mdl-exp-move">轉移至' + otherFund + '</button>' +
      '<button type="button" class="btn btn-danger" id="mdl-exp-void">作廢此筆</button>' +
      '</div>' +
      '<div class="btn-grid-2">' +
      '<button type="button" class="btn btn-outline" id="mdl-exp-cancel">取消</button>' +
      '<button type="button" class="btn btn-primary" id="mdl-exp-save">儲存調整</button>' +
      '</div>' +
      '</div>';

    openCustomModal(html, function (dlg) {
      const catBtn = dlg.querySelector('#mdl-exp-cat-btn');
      if (catBtn) {
        catBtn.onclick = function () {
          openCategoryPicker({
            title: '選擇類別',
            categories: cats,
            selected: selectedCategory,
            multiple: false,
            onSelect: function (val) {
              selectedCategory = val;
              const textEl = catBtn.querySelector('.cat-btn-text');
              if (textEl) {
                textEl.textContent = val;
              }
            },
          });
        };
      }

      dlg.querySelector('#mdl-exp-cancel').onclick = closeModal;

      dlg.querySelector('#mdl-exp-save').onclick = async function () {
        const newItemName = String(dlg.querySelector('#mdl-exp-name').value || '').trim();
        if (!newItemName) {
          closeModal();
          store.flash = { type: 'error', message: '品項名稱不可空白' };
          render();
          return;
        }
        const rawAmt = String(dlg.querySelector('#mdl-exp-amt').value || '').trim();
        const numAmt = Number(rawAmt);
        if (rawAmt === '' || isNaN(numAmt) || numAmt < 0) {
          closeModal();
          store.flash = { type: 'error', message: '金額不可空白，且不得為負數' };
          render();
          return;
        }
        const payload = {
          exp_id: item.exp_id,
          new_item_name: newItemName,
          new_category: selectedCategory,
          new_amount: Math.round(numAmt),
          new_billing_cycle: dlg.querySelector('#mdl-exp-cyc').value,
          new_note: dlg.querySelector('#mdl-exp-note').value,
        };
        closeModal();
        try {
          setLoading(true, '正在儲存調整...');
          const res = await apiCall('updateExpenseAdmin', payload);
          if (res.summary) {
            store.summary = res.summary;
            syncDashCacheSummary();
          }
          await loadAdminFundData(ad.fund_type, true);
          store.flash = { type: 'success', message: '已儲存明細調整' };
        } catch (err) {
          store.flash = { type: 'error', message: err.message };
        } finally {
          setLoading(false);
          render();
        }
      };

      dlg.querySelector('#mdl-exp-void').onclick = function () {
        openConfirmModal({
          title: '作廢此筆請款',
          message: '確定作廢「' + item.item_name + ' ' + formatMoney(item.amount) + '」？作廢後無法復原。',
          confirmText: '確定作廢',
          danger: true,
          onConfirm: async function () {
            try {
              setLoading(true, '正在作廢...');
              const res = await apiCall('updateExpenseAdmin', { exp_id: item.exp_id, void_single: true });
              if (res.summary) {
  store.summary = res.summary;
  syncDashCacheSummary();
}
              await loadAdminFundData(ad.fund_type, true);
              store.flash = { type: 'success', message: '已作廢該筆明細' };
            } catch (err) {
              store.flash = { type: 'error', message: err.message };
            } finally {
              setLoading(false);
              render();
            }
          },
        });
      };

      dlg.querySelector('#mdl-exp-move').onclick = function () {
        openConfirmModal({
          title: '跨基金轉移',
          message: '確定將「' + item.item_name + '」轉移至「' + otherFund + '」待核銷清單？',
          confirmText: '確定轉移',
          onConfirm: async function () {
            try {
              setLoading(true, '正在轉移...');
              const res = await apiCall('updateExpenseAdmin', { exp_id: item.exp_id, new_fund_type: otherFund });
              if (res.summary) {
  store.summary = res.summary;
  syncDashCacheSummary();
}
              invalidateFundCache(otherFund);
              await loadAdminFundData(ad.fund_type, true);
              prefetchAllFunds();
              store.flash = { type: 'success', message: '已轉移至' + otherFund };
            } catch (err) {
              store.flash = { type: 'error', message: err.message };
            } finally {
              setLoading(false);
              render();
            }
          },
        });
      };
    }, 'modal-dialog-edit-expense');
  }

  function mapRuleDisplayGroup(ruleCategory) {
    if (ruleCategory === '月繳金額') return '金額';
    if (ruleCategory === '支用範圍') return '用法';
    return '其他';
  }

  function openPublishRuleModal(activeRulesByGroup) {
    const ad = store.admin;

    function fieldBlock(group, textareaId, placeholder) {
      return (
        '<div class="field-group">' +
        '<div class="label-row">' +
        '<label class="field-label" for="' + textareaId + '">' + group + '</label>' +
        (activeRulesByGroup[group]
          ? '<button type="button" class="link-btn" data-fill-cur="' + group + '">帶入現行</button>'
          : '') +
        '</div>' +
        '<textarea id="' + textareaId + '" class="textarea-control" placeholder="' + placeholder + '"></textarea>' +
        '</div>'
      );
    }

    const html =
      '<h3 class="modal-title">新增規章（' + escapeHtml(ad.fund_type) + '）</h3>' +
      '<div class="form-stack">' +
      '<div class="field-group">' +
      '<label class="field-label" for="mdl-rul-ref">會議依據</label>' +
      '<input type="text" id="mdl-rul-ref" class="input-control" placeholder="討論日期" />' +
      '</div>' +
      fieldBlock('金額', 'mdl-rul-amt', '金額有變動時填寫') +
      fieldBlock('用法', 'mdl-rul-use', '調整支用範圍填寫') +
      fieldBlock('其他', 'mdl-rul-oth', '其他約定') +
      '<div class="inline-row">' +
      '<label class="field-label" for="mdl-rul-eff">生效日</label>' +
      '<input type="date" id="mdl-rul-eff" class="input-control" value="' + escapeHtml(getTodayTaiwan()) + '" />' +
      '</div>' +
      '</div>' +
      '<div class="btn-grid-2">' +
      '<button type="button" class="btn btn-outline" id="mdl-rul-cancel">取消</button>' +
      '<button type="button" class="btn btn-primary" id="mdl-rul-submit">更新規章</button>' +
      '</div>';

    openCustomModal(html, function (dlg) {
      dlg.querySelector('#mdl-rul-cancel').onclick = closeModal;

      dlg.querySelectorAll('[data-fill-cur]').forEach(function (btn) {
        btn.onclick = function () {
          const g = this.getAttribute('data-fill-cur');
          const txt = activeRulesByGroup[g] ? activeRulesByGroup[g].rule_content : '';
          if (g === '金額') dlg.querySelector('#mdl-rul-amt').value = txt;
          else if (g === '用法') dlg.querySelector('#mdl-rul-use').value = txt;
          else dlg.querySelector('#mdl-rul-oth').value = txt;
        };
      });

      dlg.querySelector('#mdl-rul-submit').onclick = async function () {
        const amtVal = dlg.querySelector('#mdl-rul-amt').value.trim();
        const useVal = dlg.querySelector('#mdl-rul-use').value.trim();
        const othVal = dlg.querySelector('#mdl-rul-oth').value.trim();
        const effVal = dlg.querySelector('#mdl-rul-eff').value || getTodayTaiwan();
        const refVal = dlg.querySelector('#mdl-rul-ref').value.trim();

        if (!amtVal && !useVal && !othVal) {
          store.flash = { type: 'error', message: '請至少填寫一項規章內容' };
          closeModal();
          render();
          return;
        }

        closeModal();
        try {
          setLoading(true, '正在更新規章...');
          await apiCall('publishRuleRevision', {
            fund_type: ad.fund_type,
            effective_date: effVal,
            meeting_ref: refVal,
            amount_content: amtVal,
            usage_content: useVal,
            other_content: othVal,
          });
          await loadAdminFundData(ad.fund_type, true);
          store.flash = { type: 'success', message: '規章已更新完成' };
        } catch (err) {
          store.flash = { type: 'error', message: err.message };
        } finally {
          setLoading(false);
          render();
        }
      };
    });
  }

  function renderAdmin() {
    const ad = store.admin;
    const detail = ad.detailCache[ad.fund_type] || { pending_expenses: [], payouts: [], rules: [] };
    const pendingList = detail.pending_expenses || [];

    const topTabs = [
      { key: 'pending', label: '待核銷 ' + pendingList.length },
      { key: 'income', label: '入帳記錄' },
      { key: 'rules', label: '規章維護' },
    ].map(function (t) {
      return '<button type="button" class="top-tab ' + (ad.tab === t.key ? 'active' : '') + '" data-ad-tab="' + t.key + '">' + t.label + '</button>';
    }).join('');

    let bodyHtml = '';
    let checkedItems = [];
    let checkedSum = 0;

    // ---------- 分頁：待核銷 ----------
    if (ad.tab === 'pending') {
      const groupsMap = {};
      pendingList.forEach(function (it) {
        if (!groupsMap[it.requester]) groupsMap[it.requester] = [];
        groupsMap[it.requester].push(it);
      });

      const groups = Object.keys(groupsMap).map(function (req) {
        const items = groupsMap[req].slice().sort(function (a, b) {
          return a.expense_date.localeCompare(b.expense_date) || a.exp_id.localeCompare(b.exp_id);
        });
        const total = items.reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);
        return { requester: req, earliestDate: items[0].expense_date, total: total, items: items };
      }).sort(function (a, b) {
        return a.earliestDate.localeCompare(b.earliestDate) || a.requester.localeCompare(b.requester);
      });

      checkedItems = pendingList.filter(function (x) { return ad.selectedExpIds[x.exp_id]; });
      checkedSum = checkedItems.reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);
      const hasTransferItem = checkedItems.some(function (x) { return x.category === '公款互轉'; });

      const groupsHtml = groups.map(function (g) {
        const allGroupChecked = g.items.every(function (x) { return ad.selectedExpIds[x.exp_id]; });
        const itemsHtml = g.items.map(function (it) {
          const isChecked = Boolean(ad.selectedExpIds[it.exp_id]);
          const hasRec = it.receipt_urls && it.receipt_urls.length > 0;
          const sub = [it.expense_date, it.category, it.billing_cycle, it.note].filter(Boolean).join('｜');
          return (
            '<div class="admin-row ' + (isChecked ? 'checked' : '') + '">' +
            '<div class="admin-row-top">' +
            '<label class="admin-row-label">' +
            '<input type="checkbox" class="chk-small" data-pay-chk="' + escapeHtml(it.exp_id) + '" ' + (isChecked ? 'checked' : '') + ' />' +
            '<span>' + escapeHtml(it.item_name) + ' ' + formatMoney(it.amount) + '</span>' +
            '</label>' +
            '<button type="button" class="emoji-btn" data-edit-exp="' + escapeHtml(it.exp_id) + '" aria-label="調整明細">✏️</button>' +
            '</div>' +
            '<div class="tx-bottom">' +
            '<div class="tx-sub">' + escapeHtml(sub) + '</div>' +
            (hasRec ? '<button type="button" class="emoji-btn" data-ad-rec="' + escapeHtml(it.exp_id) + '" aria-label="檢視單據">🧾</button>' : '') +
            '</div>' +
            '</div>'
          );
        }).join('');

        return (
          '<div class="admin-group">' +
          '<label class="admin-group-header">' +
          '<input type="checkbox" class="chk-group" data-grp-chk="' + escapeHtml(g.requester) + '" ' + (allGroupChecked ? 'checked' : '') + ' />' +
          '<span>' + escapeHtml(g.requester) + ' (' + g.items.length + '筆/' + formatMoney(g.total) + ')</span>' +
          '</label>' +
          itemsHtml +
          '</div>'
        );
      }).join('');

      const transferBox = hasTransferItem
        ? '<div class="alert alert-warning">' +
          '<label class="admin-row-label">' +
          '<input type="checkbox" class="chk-small" id="chk-sync-transfer" ' + (ad.syncTransferIncome ? 'checked' : '') + ' />' +
          '<span>含「公款互轉」：同步於另一基金新增等額收入</span>' +
          '</label>' +
          '</div>'
        : '';

      const payoutControlsHtml = groups.length
        ? transferBox +
          '<div class="inline-row">' +
          '<label class="field-label" for="ad-paid-date">撥款日</label>' +
          '<input type="date" class="input-control" id="ad-paid-date" value="' + escapeHtml(ad.paid_date) + '" />' +
          '</div>' +
          '<button type="button" class="btn btn-success" id="btn-batch-payout" ' + (checkedItems.length && !ad.isSubmitting ? '' : 'disabled') + '>' +
          (checkedItems.length ? '確認撥款' + formatMoney(checkedSum) : '確認撥款') +
          '</button>'
        : '';

      bodyHtml =
        (groups.length ? groupsHtml : renderEmptyState('目前沒有待核銷明細')) +
        payoutControlsHtml;
    }

    // ---------- 分頁：入帳記錄 ----------
    else if (ad.tab === 'income') {
      const rowsHtml = ad.incomeRows.map(function (r, idx) {
        return (
          '<div class="income-row">' +
          '<label class="income-payer-label">' +
          '<input type="checkbox" class="chk-small" data-inc-chk="' + idx + '" ' + (r.checked ? 'checked' : '') + ' />' +
          '<span>' + escapeHtml(r.payer) + '</span>' +
          '</label>' +
          '<input type="number" inputmode="numeric" class="input-control" data-inc-amt="' + idx + '" value="' + escapeHtml(r.amount) + '" ' + (r.checked ? '' : 'disabled') + ' />' +
          '</div>'
        );
      }).join('');

      const selectedInc = ad.incomeRows.filter(function (r) { return r.checked && Number(r.amount) > 0; });
      const incSum = selectedInc.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);

      bodyHtml =
        '<div class="form-stack">' +
        '<div class="inline-row">' +
        '<label class="field-label" for="inc-month">入帳月份</label>' +
        '<input type="month" class="input-control" id="inc-month" value="' + escapeHtml(ad.billingMonth) + '" />' +
        '</div>' +
        rowsHtml +
        '<div class="sum-line"><span>合計（' + selectedInc.length + ' 人）</span><span id="inc-total">' + formatMoney(incSum) + '</span></div>' +
        '<button type="button" class="btn btn-success" id="btn-submit-income" ' + (selectedInc.length && !ad.isSubmitting ? '' : 'disabled') + '>確認入帳</button>' +
        '</div>';
    }

    // ---------- 分頁：規章維護 ----------
    else {
      const rules = detail.rules || [];
      const activeRules = rules.filter(function (r) { return r.status === '現行有效'; });
      const scheduledRules = rules.filter(function (r) { return r.status === '已排程生效'; });
      const deprecatedRules = rules.filter(function (r) {
        return r.status !== '現行有效' && r.status !== '已排程生效';
      });

      const activeByGroup = { '金額': null, '用法': null, '其他': null };
      activeRules.forEach(function (r) {
        const grp = mapRuleDisplayGroup(r.rule_category);
        if (!activeByGroup[grp]) activeByGroup[grp] = r;
      });

      const activeHtml = ['金額', '用法', '其他'].map(function (grp) {
        const list = activeRules.filter(function (r) { return mapRuleDisplayGroup(r.rule_category) === grp; });
        const inner = list.length
          ? list.map(function (r, idx) {
              return (
                '<div class="rule-item ' + (idx === 0 ? 'first' : '') + '">' +
                '<div class="rule-item-text">' + escapeHtml(r.rule_content) + '</div>' +
                '<button type="button" class="rule-deprecate-btn" data-dep-rule="' + escapeHtml(r.rule_id) + '">失效</button>' +
                '</div>'
              );
            }).join('')
          : '<div class="sub-text">尚無現行約定</div>';
        return (
          '<div class="rule-card">' +
          '<h3 class="rule-card-title">' + grp + '</h3>' +
          inner +
          '</div>'
        );
      }).join('');

      const scheduledHtml = scheduledRules.length
        ? '<div class="rule-card">' +
          '<h3 class="rule-card-title">已排程規章</h3>' +
          scheduledRules.map(function (r, idx) {
            const grp = mapRuleDisplayGroup(r.rule_category);
            return (
              '<div class="rule-item ' + (idx === 0 ? 'first' : '') + '">' +
              '<div class="rule-item-text">' +
              '<div class="rule-tag">' + grp + '｜預計生效：' + escapeHtml(r.effective_date) + '</div>' +
              '<div>' + escapeHtml(r.rule_content) + '</div>' +
              '</div>' +
              '<button type="button" class="rule-deprecate-btn" data-dep-rule="' + escapeHtml(r.rule_id) + '">廢止</button>' +
              '</div>'
            );
          }).join('') +
          '</div>'
        : '';

      const historyHtml = deprecatedRules.map(function (r) {
        const grp = mapRuleDisplayGroup(r.rule_category);
        return (
          '<div class="rule-block">' +
          '<span class="rule-tag">' + grp + '｜' + escapeHtml(r.status) + '｜' + escapeHtml(r.effective_date) + (r.end_date ? ' ~ ' + escapeHtml(r.end_date) : '') + '</span>' +
          '<span class="sub-text" style="color:var(--text);">' + escapeHtml(r.rule_content) + '</span>' +
          '</div>'
        );
      }).join('');

      bodyHtml =
        '<div class="rule-cards-wrap">' + activeHtml + '</div>' +
        '<button type="button" class="btn btn-primary" id="btn-open-new-rule">新增規章</button>' +
        scheduledHtml +
        '<details><summary>歷史規章（已失效 ' + deprecatedRules.length + '）</summary>' +
        (historyHtml || '<div class="sub-text">尚無歷史規章</div>') +
        '</details>';

      ad._activeRulesByGroup = activeByGroup;
    }

    const bottomTabsHtml =
      '<nav class="bottom-tabs">' +
      ['公基金', '鳥公款'].map(function (ft) {
        return '<button type="button" class="bottom-tab ' + (ad.fund_type === ft ? 'active' : '') + '" data-ad-fund="' + ft + '">' + ft + '</button>';
      }).join('') +
      '</nav>';

    appRoot.innerHTML =
      renderFabBack() +
      renderFlash() +
      '<h1 class="page-title">' + escapeHtml(ad.fund_type) + '管理頁面</h1>' +
      '<div class="top-tabs">' + topTabs + '</div>' +
      bodyHtml +
      bottomTabsHtml;

    bindFabBack();

    appRoot.querySelectorAll('[data-ad-fund]').forEach(function (btn) {
      btn.onclick = async function () {
        const ft = this.getAttribute('data-ad-fund');
        if (ft === store.admin.fund_type) return;
        clearFlash(true);
        store.admin.fund_type = ft;
        await loadAdminFundData(ft);
        render();
      };
    });

    appRoot.querySelectorAll('[data-ad-tab]').forEach(function (btn) {
      btn.onclick = function () {
        clearFlash(true);
        store.admin.tab = this.getAttribute('data-ad-tab');
        render();
      };
    });

    if (ad.tab === 'pending') {
      appRoot.querySelectorAll('[data-grp-chk]').forEach(function (chk) {
        chk.onchange = function () {
          const req = this.getAttribute('data-grp-chk');
          const checked = this.checked;
          pendingList.forEach(function (it) {
            if (it.requester === req) {
              if (checked) store.admin.selectedExpIds[it.exp_id] = true;
              else delete store.admin.selectedExpIds[it.exp_id];
            }
          });
          render();
        };
      });

      appRoot.querySelectorAll('[data-pay-chk]').forEach(function (chk) {
        chk.onchange = function () {
          const id = this.getAttribute('data-pay-chk');
          if (this.checked) store.admin.selectedExpIds[id] = true;
          else delete store.admin.selectedExpIds[id];
          render();
        };
      });

      appRoot.querySelectorAll('[data-edit-exp]').forEach(function (btn) {
        btn.onclick = function () {
          const id = this.getAttribute('data-edit-exp');
          const item = pendingList.find(function (x) { return x.exp_id === id; });
          if (item) openEditExpenseModal(item);
        };
      });

      appRoot.querySelectorAll('[data-ad-rec]').forEach(function (btn) {
        btn.onclick = function () {
          const id = this.getAttribute('data-ad-rec');
          const item = pendingList.find(function (x) { return x.exp_id === id; });
          if (item && item.receipt_urls) openReceiptsModal(item.receipt_urls);
        };
      });

      const syncChk = document.getElementById('chk-sync-transfer');
      if (syncChk) {
        syncChk.onchange = function () { store.admin.syncTransferIncome = this.checked; };
      }

      const paidDateEl = document.getElementById('ad-paid-date');
      if (paidDateEl) {
        paidDateEl.onchange = function () {
          store.admin.paid_date = this.value || getTodayTaiwan();
        };
      }

      const payoutBtn = document.getElementById('btn-batch-payout');
      if (payoutBtn) {
        payoutBtn.onclick = function () {
          const selected = pendingList.filter(function (x) { return ad.selectedExpIds[x.exp_id]; });
          if (!selected.length) return;

          const byPayee = {};
          selected.forEach(function (it) {
            if (!byPayee[it.requester]) byPayee[it.requester] = [];
            byPayee[it.requester].push(it.exp_id);
          });
          const payees = Object.keys(byPayee);
          const totalAmt = selected.reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);

          openConfirmModal({
            title: '確認核銷撥款',
            message: '即將撥款給 ' + payees.join('、') + '，共 ' + selected.length + ' 筆合計 ' + formatMoney(totalAmt) + '。',
            confirmText: '確認撥款',
            onConfirm: async function () {
              store.admin.isSubmitting = true;
              const notifyLines = [];
              const succeededPayees = [];
              const failedPayees = [];
              let succeededCount = 0;
              let succeededAmt = 0;
              let flashType = 'success';
              let flashMessage = '';

              try {
                for (let i = 0; i < payees.length; i++) {
                  const payee = payees[i];
                  const payeeExpIds = byPayee[payee];
                  const payeeAmt = selected
                    .filter(function (x) { return x.requester === payee; })
                    .reduce(function (a, b) { return a + Number(b.amount || 0); }, 0);
                  const payoutType = payee === store.user.member ? '管理人自墊沖銷' : '轉帳撥款';
                  setLoading(true, '正在寫入撥款紀錄（' + (i + 1) + '/' + payees.length + '：' + payee + '）...');
                  try {
                    const res = await apiCall('batchPayout', {
                      request_id: makeRequestId('PAY'),
                      fund_type: ad.fund_type,
                      payee: payee,
                      payout_type: payoutType,
                      paid_date: ad.paid_date,
                      exp_ids: payeeExpIds,
                      sync_transfer_income: ad.syncTransferIncome,
                    });
                    if (res.summary) {
                      store.summary = res.summary;
                      syncDashCacheSummary();
                    }
                    payeeExpIds.forEach(function (eid) {
                      delete store.admin.selectedExpIds[eid];
                    });
                    if (res.notify_text) notifyLines.push(res.notify_text);
                    if (res.synced_income && res.synced_income.fund_type) {
                      invalidateFundCache(res.synced_income.fund_type);
                    }
                    succeededPayees.push(payee);
                    succeededCount += payeeExpIds.length;
                    succeededAmt += payeeAmt;
                  } catch (payeeErr) {
                    if (payeeErr && payeeErr.code === 'UNAUTHORIZED') {
                      clearDashCache(store.user && store.user.userId);
                      failedPayees.push(payee + '（LINE 登入憑證已過期）');
                      break;
                    }
                    failedPayees.push(payee + '（' + payeeErr.message + '）');
                  }
                }

                try {
                  await loadAdminFundData(ad.fund_type, true);
                } catch (refreshErr) {
                  invalidateFundCache(ad.fund_type);
                }
                prefetchAllFunds();

                if (succeededPayees.length && !failedPayees.length) {
                  flashType = 'success';
                  flashMessage = '撥款完成（共 ' + succeededCount + ' 筆 ' + formatMoney(succeededAmt) + '）';
                } else if (succeededPayees.length && failedPayees.length) {
                  flashType = 'warning';
                  flashMessage =
                    '部分撥款完成：成功 ' + succeededPayees.join('、') + '（' + succeededCount + ' 筆 ' + formatMoney(succeededAmt) + '）；' +
                    '失敗 ' + failedPayees.join('、') + '，清單已重新同步';
                } else {
                  flashType = 'error';
                  flashMessage = '撥款失敗：' + failedPayees.join('、');
                }
                store.flash = { type: flashType, message: flashMessage };
              } finally {
                store.admin.isSubmitting = false;
                setLoading(false);
                render();
              }

              if (notifyLines.length) {
                promptSendGroupMessage(notifyLines.join('\n\n'), flashMessage, flashType);
              }
            },
          });
        };
      }
    } else if (ad.tab === 'income') {
      document.getElementById('inc-month').onchange = function () { store.admin.billingMonth = this.value; };

      appRoot.querySelectorAll('[data-inc-chk]').forEach(function (chk) {
        chk.onchange = function () {
          const idx = parseInt(this.getAttribute('data-inc-chk'), 10);
          store.admin.incomeRows[idx].checked = this.checked;
          render();
        };
      });

      appRoot.querySelectorAll('[data-inc-amt]').forEach(function (inp) {
        inp.oninput = function () {
          const idx = parseInt(this.getAttribute('data-inc-amt'), 10);
          store.admin.incomeRows[idx].amount = this.value;
          const selected = store.admin.incomeRows.filter(function (r) { return r.checked && Number(r.amount) > 0; });
          const sum = selected.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);
          const totalEl = document.getElementById('inc-total');
          if (totalEl) totalEl.textContent = formatMoney(sum);
          const subBtn = document.getElementById('btn-submit-income');
          if (subBtn) subBtn.disabled = selected.length === 0 || store.admin.isSubmitting;
        };
      });

      document.getElementById('btn-submit-income').onclick = function () {
        if (store.admin.isSubmitting) return;
        const selected = store.admin.incomeRows.filter(function (r) { return r.checked && Number(r.amount) > 0; });
        if (!selected.length) return;
        const submitBtn = this;
        const today = getTodayTaiwan();
        const targetMonth = String(ad.billingMonth || '').trim() || today.slice(0, 7);

        async function executeAddIncome() {
          const items = selected.map(function (r) {
            return {
              fund_type: ad.fund_type,
              income_date: today,
              billing_month: targetMonth,
              payer: r.payer,
              income_type: '每月固定',
              amount: Math.round(Number(r.amount)),
              note: '',
            };
          });

          store.admin.isSubmitting = true;
          submitBtn.disabled = true;
          try {
            setLoading(true, '正在寫入...');
            const res = await apiCall('addIncome', {
              request_id: makeRequestId('INC'),
              items: items,
            });
            if (res.summary) {
              store.summary = res.summary;
              syncDashCacheSummary();
            }
            await loadAdminFundData(ad.fund_type, true);
            store.flash = { type: 'success', message: '入帳完成，合計 ' + formatMoney(res.total_amount) };
          } catch (err) {
            if (err && err.code === 'UNAUTHORIZED') {
              clearDashCache(store.user && store.user.userId);
              store.flash = { type: 'error', message: 'LINE 登入憑證已過期，請關閉並從 LINE 群組重新開啟' };
            } else {
              store.flash = { type: 'error', message: err.message };
            }
          } finally {
            store.admin.isSubmitting = false;
            setLoading(false);
            render();
          }
        }

        const existingIncomes = detail.incomes || [];
        const dupPayers = [];
        selected.forEach(function (r) {
          const exists = existingIncomes.some(function (inc) {
            return (
              inc.fund_type === ad.fund_type &&
              inc.billing_month === targetMonth &&
              inc.payer === r.payer &&
              inc.income_type === '每月固定' &&
              inc.status === '有效'
            );
          });
          if (exists && dupPayers.indexOf(r.payer) === -1) {
            dupPayers.push(r.payer);
          }
        });

        if (dupPayers.length) {
          openConfirmModal({
            title: '重複入帳提醒',
            message: ad.fund_type + ' ' + targetMonth + ' 已有「' + dupPayers.join('、') + '」的每月固定入帳紀錄，確定要重複入帳嗎？',
            cancelText: '取消',
            confirmText: '仍要入帳',
            danger: true,
            onConfirm: executeAddIncome,
          });
          return;
        }

        executeAddIncome();
      };
    } else {
      document.getElementById('btn-open-new-rule').onclick = function () {
        openPublishRuleModal(ad._activeRulesByGroup || {});
      };

      appRoot.querySelectorAll('[data-dep-rule]').forEach(function (btn) {
        btn.onclick = function () {
          const rid = this.getAttribute('data-dep-rule');
          const found = (detail.rules || []).find(function (r) { return r.rule_id === rid; });
          const snippet = found ? found.rule_content.slice(0, 30) : rid;
          const isScheduled = found && found.status === '已排程生效';
          openConfirmModal({
            title: isScheduled ? '廢止已排程規章' : '設為失效',
            message: isScheduled
              ? '確定廢止已排程規章「' + snippet + '」並移入歷史規章？'
              : '確定將規章「' + snippet + '」標記為已失效並移入歷史規章？',
            confirmText: isScheduled ? '確定廢止' : '確定失效',
            danger: true,
            onConfirm: async function () {
              try {
                setLoading(true, '正在更新規章狀態...');
                await apiCall('deprecateRule', { rule_id: rid });
                await loadAdminFundData(ad.fund_type, true);
                store.flash = { type: 'success', message: isScheduled ? '已廢止該條排程規章' : '已將該條規章設為失效' };
              } catch (err) {
                store.flash = { type: 'error', message: err.message };
              } finally {
                setLoading(false);
                render();
              }
            },
          });
        };
      });
    }
  }

  function render() {
    unbindDetailStickyScroll();
    appRoot.classList.toggle('has-fab', store.view !== 'home' && store.view !== 'admin');
    appRoot.classList.toggle('has-bottom-nav', store.view === 'admin');
    if (store.view === 'home') renderHome();
    else if (store.view === 'claim') renderClaim();
    else if (store.view === 'preview') renderPreview();
    else if (store.view === 'fundDetail') renderFundDetail();
    else if (store.view === 'admin') renderAdmin();
    bindFlashBehavior();
  }

  // ==================== 首頁本機快取與應用初始化 ====================
  const DASH_CACHE_PREFIX = 'ff_dash_v1_';
  const DASH_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

  function readDashCache(userId) {
    if (store.previewMode || !userId) return null;
    try {
      const raw = localStorage.getItem(DASH_CACHE_PREFIX + userId);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.savedAt || Date.now() - parsed.savedAt >= DASH_CACHE_MAX_AGE_MS) {
        return null;
      }
      if (!parsed.user || !parsed.user.member || !parsed.summary || !parsed.categories_by_fund) {
        return null;
      }
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeDashCache(userId, dash) {
    if (store.previewMode || !userId || !dash || !dash.user) return;
    try {
      localStorage.setItem(DASH_CACHE_PREFIX + userId, JSON.stringify({
        savedAt: Date.now(),
        user: dash.user,
        summary: dash.summary || {},
        categories_by_fund: dash.categories_by_fund || {},
      }));
    } catch (e) {}
  }

  function clearDashCache(userId) {
    if (!userId) return;
    try {
      localStorage.removeItem(DASH_CACHE_PREFIX + userId);
    } catch (e) {}
  }

  function syncDashCacheSummary() {
    if (!store.previewMode && store.user && store.user.userId) {
      writeDashCache(store.user.userId, {
        user: store.user,
        summary: store.summary,
        categories_by_fund: store.categoriesByFund,
      });
    }
  }

  async function bootstrap() {
    try {
      setLoading(true, '正在驗證 LINE 身分...');
      const session = await window.LiffAuth.initSession();
      if (session.blocked) {
        setLoading(false);
        blockerEl.classList.remove('hidden');
        return;
      }
      if (session.redirecting) {
        return;
      }

      store.previewMode = Boolean(session.previewMode);
      if (store.previewMode) {
        previewBannerEl.textContent = '本機畫面預覽模式（假資料，未連線試算表）';
        previewBannerEl.classList.remove('hidden');
      }

      const cachedDash = (!store.previewMode && session.userId) ? readDashCache(session.userId) : null;
      if (cachedDash) {
        store.user = cachedDash.user;
        store.summary = cachedDash.summary || {};
        store.categoriesByFund = cachedDash.categories_by_fund || {};
        store.claimForm.requester = cachedDash.user.member || '爸';
        setLoading(false);
        appRoot.classList.remove('hidden');
        render();

        apiCall('getDashboard', {}).then(function (dash) {
          if (window.LiffAuth.resetAuthRetryCount) {
            window.LiffAuth.resetAuthRetryCount();
          }
          store.user = dash.user;
          store.summary = dash.summary || {};
          store.categoriesByFund = dash.categories_by_fund || {};
          writeDashCache(session.userId, dash);
          if (store.view === 'home') {
            render();
          }
          prefetchAllFunds();
        }).catch(async function (err) {
          if (err && err.code === 'FORBIDDEN') {
            clearDashCache(session.userId);
            try {
              const who = await apiCall('whoami', {});
              renderUnboundView(who);
            } catch (whoErr) {}
          } else if (err && err.code === 'UNAUTHORIZED') {
            clearDashCache(session.userId);
            const retry = window.LiffAuth.tryReloginOnUnauthorized
              ? window.LiffAuth.tryReloginOnUnauthorized()
              : { retried: false };
            if (!retry.retried) {
              store.flash = { type: 'error', message: 'LINE 登入憑證已過期，請關閉此視窗並從 LINE 群組重新開啟' };
              render();
            }
          }
        });
        return;
      }

      setLoading(true, '正在載入帳務資料...');
      try {
        const dash = await apiCall('getDashboard', {});
        if (window.LiffAuth.resetAuthRetryCount) {
          window.LiffAuth.resetAuthRetryCount();
        }
        store.user = dash.user;
        store.summary = dash.summary || {};
        store.categoriesByFund = dash.categories_by_fund || {};
        store.claimForm.requester = dash.user.member || '爸';
        if (!store.previewMode && session.userId) {
          writeDashCache(session.userId, dash);
        }
        appRoot.classList.remove('hidden');
        render();
        prefetchAllFunds();
      } catch (err) {
        if (err && err.code === 'FORBIDDEN') {
          const who = await apiCall('whoami', {});
          renderUnboundView(who);
          return;
        }
        if (err && err.code === 'UNAUTHORIZED') {
          clearDashCache(session.userId);
          const retry = window.LiffAuth.tryReloginOnUnauthorized
            ? window.LiffAuth.tryReloginOnUnauthorized()
            : { retried: false };
          if (retry.retried) {
            return;
          }
          throw new Error('LINE 登入憑證已過期，請關閉此視窗並從 LINE 群組重新開啟');
        }
        throw err;
      }
    } catch (fatalErr) {
      appRoot.classList.remove('hidden');
      appRoot.innerHTML =
        '<div class="alert alert-error">系統初始化失敗：' + escapeHtml(fatalErr.message) + '</div>';
    } finally {
      setLoading(false);
    }
  }

  bootstrap();
})();
