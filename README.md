# 校园语音导览 Demo（QR / NFC 双轨 + GPS 电子围栏）

面向校园开放日/家长参观场景的手机端语音导览原型，重点用于实地测试手机浏览器（iOS Safari、Android 浏览器、微信内置浏览器）的 **GPS 定位权限、精度与室内外漂移**。

## 在线演示（GitHub Pages HTTPS）

- **默认地址（含 GPS 定位测试实验室）**：  
  `https://18629469616.github.io/campus-audio-guide/`

### 手机实地测试步骤

1. 使用手机扫码或直接在 Safari / Chrome / 微信打开上方 HTTPS 链接。
2. 浏览器弹出“是否允许获取位置信息”时点击 **允许**。
3. 点击右下角 **「GPS 定位测试实验室」**，可以看到：
   - HTTPS 安全上下文与浏览器环境识别（是否微信内置浏览器）
   - 原始 GPS 坐标（`WGS-84`）与转换后的国测局坐标（`GCJ-02` / 高德腾讯地图标准）
   - 定位精度（`±XXm`）、单次定位耗时（`ms`）、距学校中心距离
4. 点击 **「一键设为当前位置为学校中心」**，系统会自动以你当前所在位置的 `WGS-84` 坐标作为围栏中心（默认半径 `500m`，可按 `50m` ~ `1000m` 自由切换）。
5. 开启 **「室内/室外漂移观测（持续定位）」**，拿着手机在体育馆室内外走动，观察实时精度与距离变化。
6. 在实验室底部 **「生成分享测试 / 演示链接」** 复制链接：
   - **测试链接**：保留调试面板，方便团队共同实测
   - **领导 / 家长演示链接（`&lock=1`）**：自动隐藏调试面板，呈现正式版界面
   - 可勾选 `?entry=nfc` 模拟 NFC 碰一碰进入的标识效果

> **默认演示参观口令**：`2026`（用于定位权限被拒绝或室内信号漂移时的兜底解锁）。

- **默认学校中心坐标**：西安铁一中国际课程中心（黄渠头三路369号）  
  `lat = 34.21518, lng = 109.0139`（`WGS-84`，默认半径 `500m`）
- **体育馆多音色试听**：播放器内提供 4 档音色切换（`晓晓 · 温柔女声` 默认、`云希 · 阳光男声`、`云扬 · 专业讲解`、`原版音频`），点击即可实时对比并同步字幕时间戳。

## 两种部署模式的区别

| 对比项 | GitHub Pages 静态演示版（当前在线） | 腾讯云香港 Node.js 后端版（`server/server.js`） |
| :--- | :--- | :--- |
| **定位校验位置** | 浏览器前端本地计算 | 服务端校验（校外无法绕过前端） |
| **音频保护** | 静态资源直链（适合内部 Demo 测试） | **拦截直链访问**，仅校内通过后签发 10 分钟有效的 HMAC 签名链接 |
| **iOS Safari 拖动进度** | GitHub Pages 原生支持 | 内置 HTTP `Range` (`206 Partial Content`) 流式响应 |
| **依赖与成本** | 免费、免部署 | **零第三方 npm 依赖**，仅需 Node.js 18+ |

## 腾讯云香港服务器生产部署示例

1. 将本仓库代码上传到服务器（如 `/opt/campus-audio-guide`）。
2. 启动后端服务（通过环境变量配置学校真实坐标与密钥）：

```bash
PORT=3000 \
SCHOOL_LAT=34.21518 \
SCHOOL_LNG=109.0139 \
SCHOOL_RADIUS_M=500 \
SCHOOL_COORD_SYSTEM=WGS84 \
FALLBACK_PASSCODE=2026 \
AUDIO_TTL_SECONDS=600 \
SIGNING_SECRET="请替换为随机长字符串" \
node server/server.js
```

3. 使用 Nginx 配置免费 SSL 证书（HTTPS）并反向代理到 `http://127.0.0.1:3000`：

```nginx
server {
    listen 443 ssl http2;
    server_name tour.your-school-domain.com;

    ssl_certificate     /etc/letsencrypt/live/tour.your-school-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tour.your-school-domain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

## 目录结构

```text
campus-audio-guide/
├── index.html          # 手机端导览主页面（零外部 CDN，全内联 SVG）
├── styles.css          # 移动端优先视觉样式
├── geo.js              # WGS-84 ↔ GCJ-02 转换与 Haversine 电子围栏（前后端共用）
├── data.js             # 校园点位配置（含体育馆完整文字稿）
├── app.js              # 定位校验、播放器、跟读字幕、集章打卡与 GPS 调试实验室
├── assets/audio/
│   ├── gym.mp3         # 体育馆讲解音频（默认：晓晓 · 温柔女声）
│   ├── gym_yunxi.mp3   # 备选：云希 · 阳光男声
│   ├── gym_yunyang.mp3 # 备选：云扬 · 专业讲解
│   └── gym_original.mp3# 同事提供的原版音频（对比用）
└── server/
    └── server.js       # 生产用零依赖 Node.js 后端（含 HMAC 签名与 Range 支持）
```
