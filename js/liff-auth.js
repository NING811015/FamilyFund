/**
 * 家庭共同基金 - LINE LIFF 驗證、環境鎖定與 GAS API 通訊模組
 */
window.LiffAuth = (function () {
  let state = {
    previewMode: false,
    idToken: '',
    userId: '',
    groupId: '',
    isInClient: false,
  };

  function extractSubFromToken(idToken) {
    try {
      if (window.liff && window.liff.getDecodedIDToken) {
        const decoded = window.liff.getDecodedIDToken();
        if (decoded && decoded.sub) return String(decoded.sub);
      }
    } catch (e) {}
    try {
      const parts = String(idToken || '').split('.');
      if (parts.length < 2) return '';
      let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4 !== 0) b64 += '=';
      const parsed = JSON.parse(atob(b64));
      return parsed && parsed.sub ? String(parsed.sub) : '';
    } catch (e) {
      return '';
    }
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
    state.userId = extractSubFromToken(state.idToken);
    const ctx = window.liff.getContext ? window.liff.getContext() : null;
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

    const res = await fetch(cfg.GAS_WEB_APP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: action,
        idToken: state.idToken,
        payload: payload || {},
      }),
    });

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
   * 僅透過 liff.sendMessages() 發送群組通知（強制核對 groupId === 家庭群組ID）。
   */
  async function sendGroupMessage(text) {
    const msg = String(text || '').trim();
    if (!msg) return { sent: false, reason: 'empty' };

    if (state.previewMode) {
      return { sent: true, preview: true, text: msg };
    }

    const cfg = window.APP_CONFIG || {};
    if (!state.isInClient || !window.liff || !window.liff.isInClient()) {
      return { sent: false, reason: 'not_in_client' };
    }
    if (!cfg.FAMILY_GROUP_ID || cfg.FAMILY_GROUP_ID.indexOf('請填入') !== -1) {
      return { sent: false, reason: 'missing_group_id' };
    }
    if (state.groupId !== cfg.FAMILY_GROUP_ID) {
      return { sent: false, reason: 'group_mismatch' };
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
    sendGroupMessage: sendGroupMessage,
    getGroupId: getGroupId,
  };
})();
