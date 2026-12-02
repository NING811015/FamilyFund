/**
 * 家庭共同基金系統 - 前端公開設定（無任何私密金鑰）
 */
window.APP_CONFIG = {
  LIFF_ID: '2010297900-NEr6CO5H',
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbxsDyS9Rz4QXVgCOx8PdVZVMR7fDZFRNNYIfGUymLPbjnDWui6bOB7nzRAn1yoFpNU/exec',
  FAMILY_GROUP_ID: 'c1172323-635d-4d40-a49f-3c7f6300a9b0',
  MEMBERS: ['爸', '媽', '寗', '筑'],
  FUNDS: ['公基金', '鳥公款'],
  MONTHLY_QUOTA_PRESETS: {
    '公基金': [
      { payer: '爸', amount: 2500 },
      { payer: '媽', amount: 2500 },
      { payer: '寗', amount: 2500 },
      { payer: '筑', amount: 2500 },
    ],
    '鳥公款': [
      { payer: '爸', amount: 1000 },
      { payer: '媽', amount: 1000 },
      { payer: '寗', amount: 1000 },
      { payer: '筑', amount: 3000 },
    ],
  },
};
