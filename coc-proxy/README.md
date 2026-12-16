# COC API Proxy

Proxy tối giản (zero-dependency) để gọi `api.clashofclans.com` từ **VPS có IP tĩnh**,
tránh lỗi `403 accessDenied` do COC API key bị giới hạn theo IP.

```
Next.js (Vercel)  ──Bearer <PROXY_TOKEN>──▶  VPS: coc-proxy  ──Bearer <COC_API_KEY>──▶  api.clashofclans.com
```

---

## Bước 1 — Lấy IP tĩnh của VPS

Sau khi thuê VPS, chạy:

```bash
curl https://api.ipify.org
# ví dụ: 203.0.113.45
```

## Bước 2 — Whitelist IP trên developer.clashofclans.com

1. Vào https://developer.clashofclans.com → đăng nhập
2. **My account** → chọn API key (hoặc tạo key mới)
3. Mục **IP addresses** → nhập IP tĩnh của VPS ở bước 1 → Save

> ⚠️ Nhập IP **của VPS**, KHÔNG phải IP máy bạn.

## Bước 3 — Cài & chạy proxy trên VPS

Không cần `npm install` (chỉ dùng Node built-in, cần Node >= 14).

```bash
# copy thư mục coc-proxy lên VPS, ví dụ /opt/coc-proxy
cd /opt/coc-proxy

# set biến môi trường
export COC_API_KEY='<API_KEY_THẬT_CỦA_BẠN>'
export PROXY_TOKEN='<chuỗi_bí_mật_tự_đặt_vd_9f3k...>'   # client sẽ gửi chuỗi này
export PORT=8080

node server.js
# → COC proxy listening on :8080
```

Chạy nền bằng PM2 (khuyến nghị):

```bash
npm install -g pm2
COC_API_KEY='...' PROXY_TOKEN='...' PORT=8080 pm2 start server.js --name coc-proxy
pm2 save && pm2 startup
```

## Bước 4 — Mở firewall & (nên) bật HTTPS

```bash
sudo ufw allow 8080/tcp
```

Vì COC key đi qua header, nên đặt sau Nginx + HTTPS để token không bay qua HTTP trần:

```nginx
location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
}
```
→ rồi dùng `certbot` để có `https://proxy.yourdomain.com`.

## Bước 5 — Test proxy

```bash
curl -i -H 'Authorization: Bearer <PROXY_TOKEN>' \
  'http://<IP_VPS>:8080/v1/clans/%23PLUCPCYG/members' | head -c 300
```

- Trả JSON danh sách member → OK ✅
- `403 accessDenied` + `"Invalid authorization"` → IP VPS chưa whitelist (lặp lại bước 2)
- `401` + `"Invalid proxy token"` → PROXY_TOKEN gửi sai

## Bước 6 — Trỏ app Next.js sang proxy

Vào app → tab **Quản lý API** → thêm/sửa cấu hình:

| Field | Giá trị |
|---|---|
| name | `COC via Proxy` |
| base_url | `https://proxy.yourdomain.com` (hoặc `http://<IP_VPS>:8080`) |
| api_key | **`<PROXY_TOKEN>`** (chuỗi bí mật bạn tự đặt ở bước 3, KHÔNG phải COC_API_KEY) |
| enabled | ✅ bật |

Route `/api/admin/register-clan` sẽ gọi:
`{base_url}/v1/clans/%23PLUCPCYG/members` → proxy forward đúng path này sang COC. Không cần sửa code app.

---

## Bảo mật

- `COC_API_KEY` **chỉ nằm trên VPS**, không bao giờ gửi về Vercel/Supabase.
- `PROXY_TOKEN` đóng vai trì "mật khẩu" của proxy — đặt chuỗi ngẫu nhiên dài.
- Proxy chỉ cho `GET` và chỉ path `/v1/` nên không bị lạm dụng làm open relay.
- Nên bật HTTPS (bước 4) và chỉ mở đúng port cần thiết.
