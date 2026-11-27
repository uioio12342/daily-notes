# 中國大陸實名寬帶/實名手機網絡下的數據採集與個人自保

> 聲明：本筆記僅為公開資料整理，防守與自保向，**不是法律意見**。法規條文以原文為準；標「未證實」者表示僅單一或二手來源、或無法交叉驗證。研究日期 2026-11-26。

## 1. 運營商與 GFW 各層能看到什麼／看不到什麼（含 ECH、TLS 1.3）

### Takeaway
法規要求運營商以實名帳號綁定並留存登入/登出時間、帳號、IP 等日誌（至少 60 天；《網絡安全法》另有「不少於六個月」網絡日誌要求）。GFW 層面已證實會做：DNS 投毒、SNI 過濾（TLS 與 QUIC）、對「全加密流量」做被動啟發式偵測、封鎖 ESNI（2020）；ECH 本身中國未直接封鎖，但通過封鎖加密 DNS（DoH/DoT）解析器間接阻止其取得 ECH 配置。內容本身若走 TLS 則不可見，但元數據（IP、時間、流量量、連線時長、SNI（無 ECH 時））可見。

### Cited Findings
**留存/實名的法律層**
- 公安部令第82號《互聯網安全保護技術措施規定》，2005-12-13 發布、2006-03-01 施行；第13條要求具備「至少保存60天記錄備份」的功能；第7條第3項要求記錄並留存用戶登入退出時間、主叫號碼、帳號、互聯網地址或域名、系統維護日誌；第8條（接入服務提供者）要求記錄用戶註冊信息、使用地址轉換時公網與內網地址的對應關係等；第9、10條對信息服務與數據中心另有記錄要求 — [gov.cn 公報原文](https://www.gov.cn/gongbao/content/2006/content_421771.htm)
- 《網絡安全法》第21條第3項：按規定留存相關網絡日誌「不少於六個月」；第24條：提供網絡接入、域名註冊、電話入網、信息發布/即時通信等服務須要求用戶提供真實身份信息，不提供則不得提供相關服務；第28條：網絡運營者應為公安、國安機關依法維護國家安全和偵查犯罪提供技術支持和協助 — [CAC 網絡安全法第三章](https://www.cac.gov.cn/2016-11/07/c_1119867116_2.htm)
- 《反電信網絡詐騙法》（2022-12-01 施行）第9條：電信業務經營者應依法全面落實電話用戶真實身份信息登記；第10條：辦理電話卡不得超出國家規定的數量限制（條文未寫具體數字），對異常辦卡可審核或拒辦；第11條：對異常卡可要求重新核驗，未通過可限制或暫停功能 — [新華網](https://www.news.cn/2022-09/02/c_1128972464.htm)
- 2025 年 5 月出臺的「國家網絡身份認證」措施：用戶以官方證件註冊，7 月生效；報告稱其向互聯網服務商遮蔽個人信息；維權人士批評其削弱匿名性（Freedom House 頁面僅述此點，細節不足）— [Freedom House FOTN 2025 China](https://freedomhouse.org/country/china/freedom-net/2025)；分析另見 [ARTICLE 19 對草案的分析（PDF）](https://article19.org/wp-content/uploads/2025/02/2025.02.04-Chinas-Draft-Internet-ID-Measure-Analysis.pdf)（未逐頁核對）

**GFW 技術層**
- ESNI：2020-07-29/30 起 GFW 丟棄含 ESNI 擴展（0xffce）的客戶端封包，所有端口 1–65535 均受影響，殘留封鎖 120 或 180 秒（依觀測點），不注入 RST；僅 TLS 1.3 本身不觸發，需含 ESNI 擴展；測試中 ECH 草案值（0xff02/03/04）當時未被封 — [Geneva/UMD ESNI 研究](https://geneva.cs.umd.edu/posts/china-censors-esni/esni/)
- ECH（FOCI 2025, Niere et al.）：中國與伊朗均未直接封鎖 ECH ClientHello，而是封鎖 ECH 依賴的加密 DNS 解析器；中國對 Cloudflare DoH/DoT（mozilla.cloudflare-dns.com）做 SNI 封鎖（TLS 殘留最長約 360 秒、QUIC 約 180 秒），NextDNS 的 IP 黑洞只中其中一個 IP；（Lantern corpus 頁面註明其摘要由 AI 產生，應對照原論文）— [FOCI 2025 論文頁](https://petsymposium.org/foci/2025/foci-2025-0016.php)、[Lantern 摘要](https://corpus.lantern.io/findings/2025-niere-encrypted__china-iran-ech-via-dns-censorship/)
- QUIC SNI：自 2024-04-07 起 GFW 對 QUIC 連線按域名封鎖；其大規模解密 QUIC Initial 封包、套用啟發式規則並用獨立黑名單；解密成本使其在中等流量負載下效果下降 — [USENIX Security 2025 Zohaib et al.](https://www.usenix.org/conference/usenixsecurity25/presentation/zohaib)
- 全加密流量（Shadowsocks、VMess、obfs4 等）：2021 年 11 月初起 GFW 被動即時偵測，做法是先以啟發式（協議指紋、置位比例、可印刷 ASCII 的數量/比例/位置）排除「不像全加密」的流量，其餘封鎖；模擬估計若全面套用會誤傷約 0.6% 的正常流量 — [USENIX Security 2023 Wu et al.](https://www.usenix.org/conference/usenixsecurity23/presentation/wu-mingshi)
- DNS：GFW 對 DNS 做投毒/注入的長期測量見 [Hoang et al. USENIX Sec 2021](https://www.usenix.org/conference/usenixsecurity21/presentation/hoang) 與 [Citizen Lab GFWatch](https://citizenlab.ca/2021/11/gfwatch-a-longitudinal-measurement-platform-built-to-monitor-chinas-dns-censorship-at-scale/)（本次僅確認標題與存在，未逐項核對細節）

### Inferences
- 運營商層：實名帳號（寬帶戶主身份證/手機號）+ 82號令日誌 = 可把「某時段某 IP/內網映射 → 某實名用戶」對應；加上 NAT 地址映射記錄（第8條），CGNAT 也不等於匿名。（推論，條文為「記錄/具備功能」，實際調取流程與範圍屬未證實）
- 有 ECH 且 ECH 配置能取得時，路徑上看不到內層 SNI（ECH 設計目的；本次未在來源逐字驗證，屬背景知識），但仍可見：目的 IP、時間、流量量、連線時長、外層 public_name（如 cloudflare-ech.com）。在中國，實務上 ECH 難以取得配置（加密 DNS 被封）。
- 無 ECH 的 TLS 1.3：SNI 為明文，可見；證書在 TLS 1.3 中加密（背景知識，未在本次來源驗證）；內容不可見。
- 看不到/不應假設可見：端到端加密 payload 內容；但「看不到內容」不等於「無可疑流量特徵」——全加密、無特徵的流量本身會被啟發式標記。

### Gaps
- 運營商實際保存的「流量元數據」（NetFlow、時長、位元組數）細節、是否留存 DNS 查詢日誌：未找到公開的運營商級原文，標未證實。
- 基站定位（運營商可得 cell-ID/LAC 位置記錄）：本次未取得可靠來源，法規依據與保留期限未證實。
- 82號令是否仍有最新修訂版及與《網絡安全法》日誌期間（60天 vs 6個月）如何銜接：未釐清。
- GFW 對 IPv6、WebRTC 的具體行為：未找到專門來源。

---

## 2. 法律依據與針對個人翻牆的執法案例／風險評估

### Takeaway
法規層面：1996/1997《計算機信息網絡國際聯網管理暫行規定》第6、14條是對個人使用非官方國際出入口信道最常被引用的依據（警告、可並處最高15000元罰款、沒收違法所得）。公開案例顯示多數針對個人使用者的是小額罰款/警告（200–1000元量級），但有罰沒大額「違法所得」（約105.8萬）的極端案例；另有以翻牆為線索而被約談、被查手機的情形，且與政治言論/推特使用高度相關。整體：普通非政治使用者被處罰的公開案例相對稀少但真實存在，且執法有地區性與運動式特徵。

### Cited Findings
**法規**
- 《國際聯網管理暫行規定》（國務院令第195號，1996-02-01；1997-05-20 修訂）：第6條「任何單位和個人不得自行建立或者使用其他信道進行國際聯網」；第14條：違反第6、8、10條由公安機關責令停止聯網、警告，可並處15000元以下罰款，有違法所得的沒收；第15條：同時觸犯其他法律者依其處罰，構成犯罪追究刑責 — [CAC 條文](https://www.cac.gov.cn/1996-02/06/c_126468621.htm)
- 2017-01 工信部《關於清理規範互聯網網絡接入服務市場的通知》（針對未經批准經營跨境線路/VPN 的業者；有報導解讀為「未經批准VPN違法」，企業可使用合規專線）— [China Law Translate 譯本](https://www.chinalawtranslate.com/miit-notice-on-cleaning-up-and-regulating-the-internet-access-service-market/)、[Global Voices 報導](https://globalvoices.org/2017/01/23/china-officially-outlaws-unauthorised-vpns/)、[Caixin：北京稱跨國公司無需擔心](https://www.caixinglobal.com/2017-01-25/beijing-says-multinationals-need-not-fear-vpn-crackdown-101048967.html)（本次僅讀搜尋摘要標題，未逐條核對通知原文）
- 《反間諜法》（2023 修訂）第25條：國安機關工作人員依法執行反間諜工作，經設區的市級以上國安機關負責人批准、出示證件，可查驗有關個人和組織的電子設備、設施及有關程序、工具；發現危害國家安全隱患的應責令整改，拒不整改或整改後仍存在的可封存、扣押；第66條：境外人員違法可限期出境並決定不準入境期限；第34條：對入境後可能危害國家安全的境外人員可通知不準入境 — [gov.cn 反間諜法](https://www.gov.cn/yaowen/2023-04/27/content_5753385.htm)

**案例（均為媒體轉述，少有原始處罰書）**
- 陝西安康（漢濱區警方）：楊姓男子被罰500元，2020-05-19 公告，後遭批評並刪帖；RFA 稱當局常以「非法途徑訪問國際互聯網」處理 — [RFA 2020](https://www.rfa.org/english/news/china/vpn-punishments-05212020103537.html)
- 廣東韶關：朱某（30歲）使用 Lantern Pro，罰1000元，引用1996年規定第6、14條（2018 年底，文章日期推斷）；重慶黃某因同類行為被傳喚（2019-01）；文章稱《網絡安全法》未明確將個人使用定為犯罪 — [Global Voices 2019](https://globalvoices.org/2019/01/11/chinese-authorities-go-after-citizens-for-using-vpns-skirting-online-censorship/)
- 河北承德雙橋分局：程序員為境外客戶遠程工作，2023-08 處罰決定：罰200元並沒收2019–2022 年收入1,058,000元（作為「違法所得」）；2022-09 曾扣押手機、電腦、硬碟約一個月；警方起初疑其與政治推特帳號有關，之後認定無關但仍處罰；複議維持原決定；報導未說明具體法條（原報導引述當事人 X 貼文，單一來源）— [China Digital Times 2023](https://chinadigitaltimes.net/2023/09/chengde-seizes-three-years-of-illegal-income-from-programmer-who-used-vpn-for-overseas-work/)
- 約談/拘留推特用戶（2018 年報導）：Pan Xidian 被問話20小時後被拘留約兩週；黃某被鎖於椅上審訊8小時；警方出示貼文列印件，多為批評政府內容；不明警方如何找到各人 — [SBS/AFP 轉載 2019](https://www.sbs.com.au/news/twitter-users-in-china-face-detention-and-threats-in-new-beijing-crackdown)
- 街頭/地鐵抽查手機：成都、上海、北京、吉林等地報導警方在街頭與公共交通抽查手機是否有翻牆 App；湖北警方短信引用「網絡安全法」警告偵測到翻牆軟件；四川學生因訪問境外網站/轉發被校紀處分；2023 年註銷超過1萬個網站許可 — [RFA 2024-03](https://www.rfa.org/english/news/china/phones-police-checks-03262024133232.html)
- 國家反詐中心 App（2021-03 推出，報導稱裝機超2億）：FT 報導稱其標記訪問境外網站（如彭博）的用戶並致警方聯絡；LA Times 稱其要求實名、身份證、人臉並索取通訊錄、短信、照片、位置、麥克風等權限；環球時報否認監控或「約談」之說；樣本少、分類機制不明，應視為未完全證實 — [China Digital Times 2021](https://chinadigitaltimes.net/2021/09/anti-fraud-app-tracks-access-to-foreign-websites-deepening-surveillance-concerns/)
- 西藏地區：HRW 統計自2021年起超過60宗與手機/網絡有關的政治性拘捕報導，包含大規模手動手機搜查，並要求居民安裝反詐 App（研究者稱可存取短信、通話記錄、瀏覽記錄）— [HRW 2025-04](https://www.hrw.org/news/2025/04/13/china-police-arrest-tibetans-internet-phone-use)
- 2026-06 微信文章經 CDT→大紀元→NTD 轉述：福建寧德居民2024年被罰（因2020年使用VPN），有法律人士質疑已過兩年追訴時效。**來源鏈長且立場鮮明，無原始文書，標未證實** — [NTD](https://www.ntd.com/chinese-article-warns-vpn-use-alone-can-trigger-punishment-under-expanding-censorship-regime_1150841.html)
- 其他：Freedom House FOTN 2025 中國頁（本次擷取內容）未提 VPN 處罰案例，僅提實名身份系統與政治案件 — [Freedom House](https://freedomhouse.org/country/china/freedom-net/2025)

### Inferences
- 處罰模式：個人使用 → 多為行政處罰（警告/罰款數百至千元、可沒收所得），而非刑事；風險升高因素：(a) 政治性內容/推特發言、(b) 以翻牆獲利（收入被認定為違法所得）、(c) 販售/經營VPN（本次來源未有細節，不作展開）、(d) 少數民族/敏感地區、(e) 被已知帳號牽連。
- 對新加坡籍短期出差者：本次未找到針對外國遊客單純使用VPN被處罰的公開案例（不等於沒有）。主要風險更可能是：連線異常被阻斷、設備被檢查、被認為從事敏感活動而被約談/限期出境（《反間諜法》第66條針對違反該法的境外人員，與單純VPN使用的關係未證實）。
- 風險客觀評估：低頻但嚴重度不對稱；大多數案例由「另有被關注的原因」觸發或在運動式整治期間出現。

### Gaps
- 沒有找到全國性處罰統計；公開案例是被曝光的子集（選擇偏誤）。
- 針對外國人使用VPN被處罰的案例：未找到。
- 運營商如何偵測個別使用者翻牆並通報警方的流程：僅有零星轉述，未證實。
- 《跨境數據規定》（個人信息出境、數據出境安全評估等）與個別旅客的相關性：本次未研究到原文，未證實；一般認為其主要約束數據處理者（企業），非個人旅客（推論，無來源）。
- 公安部/國安對 eSIM、漫遊使用者的日誌調取與處罰案例：未找到。

---

## 3. 技術與行為上的防守清單；新加坡籍出差者的 SIM/設備建議

### Takeaway
最重要的是「減少可被關聯的資料」：避免用中國實名卡/實名寬帶承載敏感活動、為中國行程使用乾淨旅行裝置、避免異常特徵流量，並預設設備可能被檢查。漫遊/境外 eSIM 的流量經外國運營商本地出口，一般報導可繞開 GFW，但有取捨。以下為防守性資訊，非法律意見。

### Cited Findings
**漫遊與 SIM**
- 論壇與旅遊業者普遍報告外國 SIM 漫遊時流量經「家鄉運營商」隧道出網，網站看到的是原國家 IP，因此不受 GFW 過濾；有人用泰國卡、中國聯通香港跨境卡驗證可用；也有速度限速（如 128 kbps）、手機相容性問題；作者承認其機制說明是猜測 — [FlyerTalk 討論串](https://www.flyertalk.com/forum/china/1871621-foreign-sims-great-firewall-post28960912.html)（論壇，證據等級低）；旅遊/eSIM 業者文章見 [Saily](https://saily.com/blog/internet-in-china/)、[Lonely Planet](https://www.lonelyplanet.com/articles/get-connected-china)（商業來源，僅供參考，標未驗證）
- 本地實名卡：依《網絡安全法》第24條與《反詐法》第9條需實名登記（外國人用護照）— 見第1節來源。

**設備檢查與資料保護**
- EFF 邊境檢查指引（美國情境，但原則通用）：用乾淨/臨時設備或重置設備；刪除敏感資料與「最近刪除」；開啟整機加密並用 4–5 個隨機單詞的強密碼；停用人臉/指紋解鎖；入境前關機；開飛行模式；出發前備份；臨時設備可能引來額外詢問 — [EFF 2025 borders handout](https://www.eff.org/files/2025/08/19/2025_borders_conference_handout_final.pdf)
- Mayer Brown 旅行建議：專用旅行設備、登出雲端服務、準備簡短行程說明、保留領事館聯絡方式（該文談香港2026-03 新修訂：可要求提供密碼，拒絕可判最高1年及HK$100,000；適用於訪客與過境者）— [Mayer Brown 2026-04](https://www.mayerbrown.com/zh-hans/insights/publications/2026/04/traveling-abroad-your-phone-may-be-the-first-checkpoint-the-expanding-reach-of-electronic-device-searches)
- 新疆邊境曾報導向遊客手機安裝監控 App（2019，媒體報導）— [SBS Dateline](https://www.sbs.com.au/news/dateline/article/china-snares-tourists-phones-in-surveillance-dragnet-by-adding-secret-app/f24eiv1hk)（僅限特定邊境口岸，不應外推到所有入境點）
- 反間諜法第25條允許國安機關批准後查驗電子設備（見第2節）。

**流量特徵（來自 GFW 研究）**
- 避免使用會被啟發式判為「全加密、無指紋」的裸協議（Shadowsocks/VMess/obfs4 在 2021 後被被動偵測；細節見 Wu et al. 2023）；使用可通過其排除規則或具真實 TLS/協議指紋的方案屬規避工具設計議題，由其他研究員處理，此處不展開。
- QUIC 在中國有按 SNI 封鎖（2024-04 起）；DoH/DoT 到 Cloudflare 等熱門解析器會被 SNI/IP 封鎖，故「ECH + 公共 DoH」在中國難以直接成立。

### Inferences（可執行清單，均為推論式建議，需自行判斷）
**A. 身份與裝置隔離**
1. 出差用專用「旅行手機＋旅行筆電」：乾淨系統、僅必需 App、不登錄個人主帳號，行程後重置。
2. 預設個人設備與帳號可能被檢查：設強密碼（非生物辨識）、全盤加密、入境前關機；敏感資料放在不攜帶的位置，而非靠「入境前臨時刪除」。
3. 工作敏感資料遵守公司政策；使用公司提供的合規專線/VPN（2017 通知與 Caixin 報導顯示企業合規專線被另行對待），並事先詢問公司 IT/法務。
4. 避免安裝反詐 App、或任何要求實名＋大量權限的 App 於個人手機；中國 App 要求位置/通訊錄/麥克風權限時逐項拒絕或在旅行機上使用。
5. 保存領事館/公司聯絡人，備一句簡短行程說明。

**B. 網絡與 SIM**
6. 優先考慮漫遊或境外 eSIM（家鄉運營商出口）以減少中國實名卡與 82 號令「用戶↔IP」記錄的關聯，並避免在中國網絡上作敏感連線；代價是漫遊費用/限速、被運營商（外國）記錄、基站層面仍可被中國運營商看到你的設備與位置（推論，基站定位來源未證實）。
7. 若使用本地實名卡：假設卡號、護照、IP、時間皆可關聯；不用它註冊敏感帳號；回國後停用。
8. 公共 Wi-Fi 常需手機號驗證（實名登記要求）——避免用個人號碼。（推論，具體資料未在來源中驗證）

**C. 流量與洩漏**
9. 避免長時間、高流量、固定時段、單一 IP 的異常連線型態；避免一次性大量下載（推論：被動偵測與運營商層異常告警的可能性，未見直接證據）。
10. DNS/IPv6/WebRTC 洩漏：確保所有 DNS 走隧道內（或使用 fake-ip + 遠端解析），關閉或封鎖 IPv6（若隧道不支援），瀏覽器停用 WebRTC 本地 IP 暴露（背景知識；本次未找到 GFW 專門來源）。GFW 對 DNS 投毒是已證實（Hoang 2021），因此本地 DNS 查詢既可見又可能被污染。
11. 不依賴 ECH 作為隱私保護：在中國，ECH 的配置需取得且加密 DNS 被封（FOCI 2025）；SNI/外層 SNI、IP 仍可見。
12. DoH 分流：不要把境內域名查詢送到境外解析器，反之亦然（分流避免暴露與延遲）；但境外解析器若直連受阻會失敗，需經隧道。（設計建議，無單一來源）

**D. 行為**
13. 避免在中國網絡時段登入與政治議題相關的帳號（推特、境外媒體），警方案例多與政治言論相關（見 SBS、RFA 來源）。
14. 回程後檢查設備、改密碼；舊旅行設備重置。

### Gaps
- 新加坡政府（MFA/SPF）針對赴中旅客的官方網絡/設備建議：本次未檢索，應補。
- 中國海關/移民對一般外國旅客入境手機檢查的頻率與實際做法：沒有找到可靠統計；mightytravels 等旅遊部落格內容品質低未採用。
- 漫遊流量實際是否被 GFW 完全不過濾、及 eSIM 業者「家鄉路由」差異（local breakout vs home routing）：僅有論壇與商業文章，未證實。
- net4people/bbs、EFF SSD、Amnesty 專題：本次僅經搜尋碰到 net4people issue #354（與反詐 App 相關，未讀內容，見 [issue 354](https://www.github.com/net4people/bbs/issues/354)），未深入。
- 基站定位、App 權限收集的量化資料、中國手機實名與 SIM 關聯的運營商端細節（如 2019 年人臉識別入網規定）：未檢索，列為待補。
