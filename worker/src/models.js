// 模型清單（以各家官方文件 2026-11-26 查證的 ID 為準；日後有變只需改這裡）
// free：Gemini 免費額度 / Workers AI / OpenRouter :free；pro：Claude（需另付 API 費用）
export const MODELS = [
  // Gemini（pricing 頁標示 Free Tier 的：3.5 Flash、3.1 Flash-Lite、3 Flash Preview；2.5 系列仍可用但限舊用戶，免費額度未逐字核對）
  { id: 'gemini:gemini-3.5-flash', label: 'Gemini 3.5 Flash（免費額度）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite（免費額度）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-3-flash-preview', label: 'Gemini 3 Flash Preview（免費額度）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-2.5-pro', label: 'Gemini 2.5 Pro（舊版，限額）', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-2.5-flash', label: 'Gemini 2.5 Flash', group: 'free', provider: 'gemini' },
  { id: 'gemini:gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite', group: 'free', provider: 'gemini' },
  // Workers AI（官方目錄為 slug；@cf/ 前綴為慣例，未逐一證實，失敗時改這裡）
  { id: 'cf:@cf/openai/gpt-oss-120b', label: 'Workers AI · gpt-oss-120b', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/openai/gpt-oss-20b', label: 'Workers AI · gpt-oss-20b', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/meta/llama-3.3-70b-instruct-fp8-fast', label: 'Workers AI · Llama 3.3 70B', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/meta/llama-4-scout-17b-16e-instruct', label: 'Workers AI · Llama 4 Scout', group: 'free', provider: 'cf' },
  { id: 'cf:@cf/mistralai/mistral-small-3.1-24b-instruct', label: 'Workers AI · Mistral Small 3.1', group: 'free', provider: 'cf' },
  // OpenRouter 免費/進階模型：執行時從 /api/v1/models 動態抓取（只收西方廠商，已排除中國廠商）
  // Claude（官方 models overview 的 API ID）
  { id: 'claude:claude-fable-5-2', label: 'Claude Fable 5.2（付費 API）', group: 'pro', provider: 'claude' },
  { id: 'claude:claude-opus-5-5', label: 'Claude Opus 5.5（付費 API）', group: 'pro', provider: 'claude' },
  { id: 'claude:claude-sonnet-5-5', label: 'Claude Sonnet 5.5（付費 API）', group: 'pro', provider: 'claude' },
  { id: 'claude:claude-haiku-5-5', label: 'Claude Haiku 5.5（付費 API）', group: 'pro', provider: 'claude' }
];
export const GEMINI_FALLBACK = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3-flash-preview', 'gemini-2.5-flash'];
// 供模型建議「跳到一鍵部署面板」用
export const PROTO_IDS = ['reality-vision','xhttp-reality','vless-encryption','hysteria2-salamander','ss2022-shadowtls','anytls','naiveproxy','mieru','sudoku','trusttunnel','tuic-v5','juicity','brook','amneziawg','shadowquic','reality-grpc','trojan-reality','httpupgrade-tls','xhttp-cdn','ss2022'];
