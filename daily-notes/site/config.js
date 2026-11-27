// 站點設定（兩個網站共用同一份）
window.DN_CONFIG = {
  // ⚠ 部署 Worker 後，把這裡改成你實際的 Worker 網址（Cloudflare 後台 Workers → daily-notes-api 會顯示）
  API_BASE: "https://daily-notes-api.CHANGE-ME.workers.dev",
  // 進入情報站的密碼只存 SHA-256 雜湊（明文不在程式碼裡）
  ACCESS_HASH: "0f932e2cdbd12b7b171a4503cc73e4113566ae0be59305ff7555c5e00915d61b",
  VERSION: "1.0.0"
};
