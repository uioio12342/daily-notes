// 站點設定（兩個網站共用同一份）
window.DN_CONFIG = {
  // ⚠ 部署 Worker 後，把這裡改成你實際的 Worker 網址（Cloudflare 後台 Workers → daily-notes-api 會顯示）
  API_BASE: "https://daily-notes-api.luo78897.workers.dev",
  // 進入情報站的密碼只存 SHA-256 雜湊（明文不在程式碼裡）
  ACCESS_HASH: "84881018092d072186abe0b57e03d5322c6dc7a097b2d0d8b95be7347c6e7ae4",
  VERSION: "1.0.0"
};
