/**
 * 家庭共同基金 - LINE LIFF 驗證、環境鎖定與 GAS API 通訊模組
 */
window.LiffAuth = (function () {
  let state = {
    previewMode: false,
    idToken: '',
    userId: '',
    contextType: '',
    groupId: '',
    isInClient: false,
  };

  const AUTH_RETRY_KEY = 'ff_auth_retry_count';
  const MAX_AUTH_RETRIES = 1;
  const READ_ACTIONS = ['ping', 'whoami', 'getDashboard', 'getFundDetail'];

  function getAuthRetryCount() {
    try {
      return parseInt(sessionStorage.getItem(AUTH_RETRY_KEY) || '0', 10) || 0;
    } catch (e) {
      return 0;
    }
  }

  function incAuthRetryCount() {
    try {
      sessionStorage.setItem(AUTH_RETRY_KEY, String(getAuthRetryCount() + 1));
    } catch (e) {}
  }

  function resetAuthRetryCount() {
    try {
      sessionStorage.removeItem(AUTH_RETRY_KEY);
    } catch (e) {}
  }

  function decodeIdTokenPayload(idToken) {
    try {
      if (window.liff && window.liff.getDecodedIDToken) {
        const decoded = window.liff.getDecodedIDToken();
        if (decoded && (decoded.sub || decoded.exp)) return decoded;
      }
    } catch (e) {}
    try {
      const parts = String(idToken || '').split('.');
      if (parts.length < 2) return null;
      let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4 !== 0) b64 += '=';
      return JSON.parse(atob(b64));
    } catch (e) {
      return null;
    }
  }

  function extractSubFromToken(idToken) {
    const decoded = decodeIdTokenPayload(idToken);
    return decoded && decoded.sub ? String(decoded.sub) : '';
  }

  function isTokenExpired(idToken) {
    const decoded = decodeIdTokenPayload(idToken);
    if (!decoded || !decoded.exp) return false;
    return Number(decoded.exp) <= Math.floor(Date.now() / 1000) + 15;
  }

  function tryReloginOnUnauthorized() {
    if (state.previewMode) return { retried: false, exhausted: false };
    if (getAuthRetryCount() >= MAX_AUTH_RETRIES) {
      return { retried: false, exhausted: true };
    }
    incAuthRetryCount();
    try {
      if (window.liff && window.liff.isLoggedIn && window.liff.isLoggedIn() && window.liff.logout) {
        window.liff.logout();
      }
    } catch (e) {}
    if (window.liff && window.liff.login) {
      window.liff.login();
    } else {
      window.location.reload();
    }
    return { retried: true, exhausted: false };
  }

  /**
   * 僅限本機或區網私網 IP 且網址帶有 ?preview=1 時才允許預覽假資料模式。
   * 上線至 github.io 或任何公開網域一律回傳 false，絕不繞過 LINE App 檢查。
   */
  function isLocalPreviewMode() {
    const host = window.location.hostname;
    const isPrivateIp =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host);

    if (!isPrivateIp) {
      return false;
    }
    const params = new URLSearchParams(window.location.search);
    return params.get('preview') === '1';
  }

  async function initSession() {
    if (isLocalPreviewMode()) {
      state.previewMode = true;
      state.isInClient = true;
      state.userId = 'PREVIEW_USER';
      state.contextType = 'group';
      state.groupId = 'PREVIEW_GROUP';
      return { blocked: false, previewMode: true, userId: state.userId };
    }

    const cfg = window.APP_CONFIG || {};
    if (!cfg.LIFF_ID || cfg.LIFF_ID.indexOf('請填入') !== -1) {
      throw new Error('尚未於 js/config.js 設定有效的 LIFF_ID');
    }
    if (typeof window.liff === 'undefined') {
      throw new Error('LINE LIFF SDK 載入失敗，請檢查網路連線');
    }

    await window.liff.init({ liffId: cfg.LIFF_ID });

    // 強制環境鎖定：禁止在外部瀏覽器開啟
    state.isInClient = Boolean(window.liff.isInClient());
    if (!state.isInClient) {
      return { blocked: true, previewMode: false };
    }

    if (!window.liff.isLoggedIn()) {
      window.liff.login();
      return { blocked: false, redirecting: true, previewMode: false };
    }

    state.idToken = window.liff.getIDToken() || '';
    if (!state.idToken || isTokenExpired(state.idToken)) {
      const retry = tryReloginOnUnauthorized();
      if (retry.retried) {
        return { blocked: false, redirecting: true, previewMode: false };
      }
      throw new Error('LINE 登入憑證已過期，請關閉視窗並從 LINE 群組重新開啟');
    }
    state.userId = extractSubFromToken(state.idToken);
    const ctx = window.liff.getContext ? window.liff.getContext() : null;
    state.contextType = (ctx && ctx.type) ? String(ctx.type) : '';
    state.groupId = (ctx && ctx.groupId) ? String(ctx.groupId) : '';

    return {
      blocked: false,
      previewMode: false,
      idToken: state.idToken,
      userId: state.userId,
      groupId: state.groupId,
    };
  }

  /**
   * 以 text/plain POST 呼叫 GAS Web App（避開 CORS Preflight）。
   */
  async function callApi(action, payload) {
    const cfg = window.APP_CONFIG || {};
    if (!cfg.GAS_WEB_APP_URL || cfg.GAS_WEB_APP_URL.indexOf('請填入') !== -1) {
      throw new Error('尚未於 js/config.js 設定有效的 GAS_WEB_APP_URL');
    }

    // 若 token 接近過期可重新抓取最新 token
    if (!state.previewMode && window.liff && window.liff.getIDToken) {
      const freshToken = window.liff.getIDToken();
      if (freshToken) {
        state.idToken = freshToken;
      }
    }

    const isRead = READ_ACTIONS.indexOf(action) !== -1;
    const isParse = action === 'parseClaim';
    const fetchOpts = {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: action,
        idToken: state.idToken,
        payload: payload || {},
      }),
    };

    let res;
    if (isRead || isParse) {
      const timeoutMs = isParse ? 45000 : 25000;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      if (controller) {
        fetchOpts.signal = controller.signal;
      }
      let timerId = null;
      try {
        const fetchPromise = fetch(cfg.GAS_WEB_APP_URL, fetchOpts);
        const timeoutPromise = new Promise(function (_, reject) {
          timerId = setTimeout(function () {
            if (controller) controller.abort();
            const tErr = new Error(isParse ? 'AI 辨識逾時，請稍後重試或改用明細核對' : '連線逾時，請檢查網路後重試');
            tErr.code = 'TIMEOUT';
            reject(tErr);
          }, timeoutMs);
        });
        res = await Promise.race([fetchPromise, timeoutPromise]);
      } catch (fetchErr) {
        if (fetchErr && (fetchErr.name === 'AbortError' || fetchErr.code === 'TIMEOUT')) {
          const tErr = new Error(isParse ? 'AI 辨識逾時，請稍後重試或改用明細核對' : '連線逾時，請檢查網路後重試');
          tErr.code = 'TIMEOUT';
          throw tErr;
        }
        throw fetchErr;
      } finally {
        if (timerId) clearTimeout(timerId);
      }
    } else {
      // 寫入類 API 不可強制 abort 中斷底層連線，逾時時提示使用者先刷新確認結果避免重複寫入
      let timerId = null;
      try {
        const fetchPromise = fetch(cfg.GAS_WEB_APP_URL, fetchOpts);
        const timeoutPromise = new Promise(function (_, reject) {
          timerId = setTimeout(function () {
            const wErr = new Error('連線逾時，請先重新整理確認結果，勿直接重送');
            wErr.code = 'WRITE_TIMEOUT';
            reject(wErr);
          }, 45000);
        });
        res = await Promise.race([fetchPromise, timeoutPromise]);
      } finally {
        if (timerId) clearTimeout(timerId);
      }
    }

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      throw new Error('後端回傳非預期格式，請確認 GAS 部署權限設為「所有人」');
    }

    if (!json || json.ok === false) {
      const err = new Error((json && json.error) || '請求失敗');
      err.code = (json && json.code) || 'API_ERROR';
      throw err;
    }

    return json;
  }

  /**
   * 檢查目前是否可發送群組通知：FAMILY_GROUP_ID 為空時不硬擋，非空時比對 state.groupId。
   */
  function canSendGroupMessage() {
    if (state.previewMode) {
      return { allowed: true, preview: true };
    }
    if (!state.isInClient || !window.liff || !window.liff.isInClient()) {
      return { allowed: false, reason: 'not_in_client' };
    }
    if (state.contextType !== 'group') {
      return { allowed: false, reason: 'not_group_chat' };
    }
    const expectedGroupId = String((window.APP_CONFIG && window.APP_CONFIG.FAMILY_GROUP_ID) || '').trim();
    if (expectedGroupId && state.groupId && state.groupId !== expectedGroupId) {
      return { allowed: false, reason: 'wrong_group' };
    }
    return { allowed: true, preview: false };
  }

  /**
   * 於日期分隔符與長串數字間插入零寬空白，避免 LINE 自動轉為日期／電話藍字超連結。
   */
  function preventLineAutoLink(text) {
    return String(text || '')
      .replace(/(\d)([/\-.])(?=\d)/g, '$1$2\u200B')
      .replace(/\d{7,}/g, function (m) {
        return m.slice(0, 4) + '\u200B' + m.slice(4);
      });
  }

  /**
   * 僅透過 liff.sendMessages() 發送群組通知（僅限從群組聊天室 contextType === 'group' 開啟時發送）。
   */
  async function sendGroupMessage(text) {
    const raw = String(text || '').trim();
    if (!raw) return { sent: false, reason: 'empty' };

    const msg = preventLineAutoLink(raw);

    const check = canSendGroupMessage();
    if (!check.allowed) {
      return { sent: false, reason: check.reason };
    }
    if (check.preview) {
      return { sent: true, preview: true, text: msg };
    }

    await window.liff.sendMessages([{ type: 'text', text: msg }]);
    return { sent: true };
  }

  function getGroupId() {
    return state.groupId;
  }

  return {
    isLocalPreviewMode: isLocalPreviewMode,
    initSession: initSession,
    callApi: callApi,
    canSendGroupMessage: canSendGroupMessage,
    sendGroupMessage: sendGroupMessage,
    tryReloginOnUnauthorized: tryReloginOnUnauthorized,
    resetAuthRetryCount: resetAuthRetryCount,
    getGroupId: getGroupId,
  };
})();
