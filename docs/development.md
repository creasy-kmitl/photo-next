# คู่มือนักพัฒนา

สำหรับคนที่จะเขียนโค้ดหรือดูแลเว็บ ถ้าอยากรู้ว่าเว็บนี้คืออะไร อ่าน [README](../README.md) ที่อยู่ของไฟล์ในหน้านี้นับจากโฟลเดอร์หลักของโปรเจกต์

ตอนนี้มีหน้าแรกที่รวมอัลบั้ม หน้าอัลบั้ม ระบบ login และสตูดิโอของทีมงาน พัฒนาในเครื่องได้โดยไม่ต้องมีบัญชี Cloudflare ส่วน `main` ขึ้นเว็บทดลอง (staging) ที่ https://next.stg-photo.creasy.club เอง

## เริ่มใช้งาน

ต้องมี [Bun](https://bun.sh) และ Node.js 22 ขึ้นไป

```sh
bun install
bun run setup   # สร้าง .env หรือเติมค่าที่ขาด พร้อม secret แบบสุ่ม (ไม่แสดงค่า และไม่เข้า git)
bun run dev     # http://localhost:5173 พร้อม D1 และ R2 จำลองในเครื่อง
bun run samples # ใส่อัลบั้มตัวอย่าง ให้รันในอีกหน้าต่างหลังเปิด dev แล้ว
```

| คำสั่ง                  | ทำอะไร                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `bun run check`       | ตรวจ type                                                                                       |
| `bun run lint`        | Prettier, Oxlint และ ESLint                                                                     |
| `bun run test:unit`   | Vitest                                                                                          |
| `bun run test:e2e`    | Playwright กับ production build บน workerd (runtime ของ Cloudflare)                              |
| `bun run build`       | production build                                                                                |
| `bun run preview`     | เปิด build ล่าสุดบน workerd ที่ http://localhost:4173 พร้อมอัลบั้มตัวอย่าง เติม `--empty` เพื่อดูเว็บที่ยังไม่มีอัลบั้ม |
| `bun run samples`     | ใส่อัลบั้มตัวอย่างในฐานข้อมูลของ `bun run dev` เติม `--remove` เพื่อเอาออก                                 |
| `bun run db:generate` | สร้าง migration จาก `src/lib/server/db/schema.ts`                                                |

ก่อนรัน `test:e2e` ครั้งแรก ให้ลงเบราว์เซอร์ด้วย `PLAYWRIGHT_SKIP_BROWSER_GC=1 bunx playwright install chromium --only-shell` ตัวแปรข้างหน้ากันไม่ให้ Playwright ลบเบราว์เซอร์ของโปรเจกต์อื่นในเครื่อง

`bun run dev` ใช้พอร์ต 5173 เสมอ ถ้าไม่ว่างจะบอกแล้วหยุด ไม่ย้ายไปพอร์ตอื่น ถ้าอยากเปิดอีกตัวพร้อมกันใช้ `DEV_PORT=5181 bun run dev` แต่ตัวนั้น login ด้วย Google และ Creasy ไม่ได้ เพราะลงทะเบียนไว้แค่ 5173

## เปิดใช้ login

ปุ่ม Google และ Creasy จะขึ้นเมื่อใส่ client ID และ secret ใน `.env` แล้วเปิด `bun run dev` ใหม่

| วิธี     | สร้าง client ที่                                     | Redirect URI ในเครื่อง                             | ใส่ใน `.env`                                |
| ------ | ------------------------------------------------- | ------------------------------------------------ | ------------------------------------------ |
| Google | Google Cloud Console, แบบ Web application         | `http://localhost:5173/api/auth/callback/google` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Creasy | Developer Dashboard ของ creasy.club, แยกจากแอปเดิม | `http://localhost:5173/api/auth/callback/creasy` | `CREASY_CLIENT_ID`, `CREASY_CLIENT_SECRET` |

- `SUPER_ADMIN_EMAIL`: คนที่ login ด้วยอีเมลนี้และยืนยันอีเมลแล้วจะเป็น super admin ใช้ได้เฉพาะตอนที่ยังไม่มี super admin
- Passkey เพิ่มได้ที่ `/account/sign-in` หลัง login ด้วยวิธีอื่นแล้ว และผูกกับโดเมน ถ้าเปลี่ยนโดเมนต้องเพิ่มใหม่
- ก่อน login ต้องติ๊กรับทราบนโยบายความเป็นส่วนตัวและข้อกำหนด ระบบจำไว้ในเครื่องนั้น 1 ปี ด้วยคุกกี้ `accepted_terms`
- ถ้าเปิดจากในแอป เช่น Facebook หรือ LINE หน้า login จะให้เปิดในเบราว์เซอร์แทน รายชื่อแอปอยู่ใน `src/lib/in-app-browser.ts`
- หน้าที่ต้อง login ให้เรียก `requireUser(event)` ใน `load` แล้วจะพากลับหน้านั้นเอง

## ที่เก็บรูป (Creasy File)

ใช้ client ตัวเดียวกับ login ของ Creasy และ Redirect URI เดิม client ต้องขอ scope `files.read`, `files.write` และ `offline_access` ได้ด้วย

- คนที่สร้างอัลบั้มได้เชื่อมบัญชีที่ `/account/storage` หรือตอนกดสร้างอัลบั้ม ถ้า login ด้วย Creasy อยู่แล้ว ต้องเป็นบัญชีเดียวกัน
- ต้องเลือกที่เก็บก่อนอัลบั้มจะถูกสร้าง และเปลี่ยนทีหลังไม่ได้ รูปอยู่ในโฟลเดอร์ที่ชื่อเป็น ID ของอัลบั้ม
- ถ้า `.env` ไม่มีค่าของ Creasy หน้าสร้างอัลบั้มจะให้ใช้ที่เก็บจำลองในเครื่องแทน
- Creasy File ส่งไฟล์ช้าเฉพาะครั้งแรก (10 ถึง 40 วินาที) หลังอัปโหลดเสร็จเว็บจึงเปิดไฟล์ให้หนึ่งรอบ ถ้าปิดแท็บก่อน รูปที่เหลือจะช้าในการดาวน์โหลดครั้งแรก
- token เก็บแบบเข้ารหัสด้วย `BETTER_AUTH_SECRET` ถ้าเปลี่ยน secret ทุกคนต้องเชื่อมใหม่
- refresh token ใช้ได้ครั้งเดียว ใช้ซ้ำแล้ว Creasy จะตัดการเชื่อมต่อ ให้ขอ token ผ่าน `accessToken()` เสมอ เพราะกันไม่ให้ต่ออายุพร้อมกัน

### รูปจากเว็บ Creasy Photo เดิม

- ต้นฉบับยังอยู่ที่เดิมใน Creasy File ของคนที่อัปโหลด เว็บนี้อ่านผ่านลิงก์สาธารณะ (`storage/creasy-photo.ts`) และไม่เคยลบ แม้จะลบรูปในเว็บนี้ ถ้าลบรูปในเว็บเดิม ต้นฉบับที่นี่จะหายไปด้วย
- `scripts/import-creasy-photo.ts` แปลงสำเนาข้อมูลเดิมใน `.alchemy/backups/` เป็นข้อมูลของเว็บนี้ รันซ้ำได้ สำเนามีข้อมูลของคนจริง ห้ามเอาเข้า git
- รูปใหม่ในอัลบั้มที่ย้ายมา เก็บใน Creasy File ของเจ้าของอัลบั้ม ซึ่งต้องเชื่อมบัญชีที่ `/account/storage` ก่อน

## อะไรอยู่ที่ไหน

- `alchemy.run.ts`: D1, R2, Cloudflare Images และ Worker ทั้งหมด
- `src/lib/server/api/`: Elysia ที่ `/api` เรียกแบบมี type ผ่าน `createApi()` ใน `src/lib/api.ts`
- `src/lib/server/api/v1/`: API เวอร์ชัน 1 ที่ `/api/v1` วิธีเพิ่มเวอร์ชันอยู่ในหัวข้อ API versions ของ `.claude/rules/api.md`
- `/api/openapi`: เอกสาร API ที่สร้างจากโค้ด แยกตามเวอร์ชัน เปิดได้เฉพาะตอน `bun run dev`
- `src/lib/server/auth.ts`: Better Auth ที่ `/api/auth`
- `src/lib/server/email/`: อีเมลที่เขียนด้วย Svelte
- `src/lib/components/page-head.svelte`: ชื่อหน้า คำอธิบาย และแท็กที่แอปอื่นใช้แสดงตัวอย่างลิงก์ ชื่อเว็บอยู่ใน `src/lib/site-name.ts`
- `src/lib/server/link-card/`: วาดรูปตัวอย่างลิงก์ของอัลบั้ม ที่ `/album/<slug>/card.jpg` ถ้าเปลี่ยนหน้าตาให้เพิ่มเลข `look` แอปอื่นจะได้โหลดรูปใหม่ ส่วนรูปของทั้งเว็บวาดด้วย `scripts/draw-link-card.mjs`
- `/robots.txt` และ `/sitemap.xml`: เปิดให้เครื่องมือค้นหาเฉพาะเมื่อ `SEARCHABLE` ใน `alchemy.run.ts` เป็น `yes` ซึ่งมีแค่ production ที่อื่นทุกหน้าบอกว่าไม่ให้เก็บ
- `src/lib/server/albums.ts`: ดึงและค้นหาอัลบั้มสำหรับหน้ารวม ซึ่งมีเฉพาะอัลบั้มที่ publish
- `src/lib/server/album.ts`: อัลบั้มเดียว ช่วงงาน และรูปในอัลบั้ม
- `src/lib/server/storage/`: ที่เก็บต้นฉบับ มี Creasy File ของคนสร้างอัลบั้ม กับที่เก็บจำลองและตัวอย่างซึ่งใช้ได้เฉพาะบน localhost เพิ่มเจ้าใหม่ที่นี่
- `src/routes/account/[[section]]/`: หน้าบัญชี หัวข้อในเมนูอยู่ใน `src/lib/components/account/sections.ts`
- `src/lib/username.ts`: กฎชื่อผู้ใช้ และชื่อที่สงวนไว้
- `src/lib/server/public-files.ts`: ไฟล์ใน R2 ที่ใครก็เปิดได้ที่ `/files/...` มีเฉพาะที่อยู่ใต้ `public/` ตอนนี้คือรูปโปรไฟล์
- `src/routes/studio/albums/`: สตูดิโอ สำหรับ staff ขึ้นไป ส่วนประกอบอยู่ใน `src/lib/components/studio/`
- `src/lib/uploads.svelte.ts`: คิวส่งรูปในเบราว์เซอร์ รูปย่อทำใน `src/lib/prepare-photo.ts` พร้อมภาพเบลอขนาด 10 พิกเซล (`src/lib/blur.ts`) ที่เก็บในคอลัมน์ `blur` ของตาราง `file`
- `src/lib/server/convert.ts`: แปลง HEIC ที่เบราว์เซอร์เปิดไม่ได้ ด้วย Cloudflare Images ถ้าจะเปลี่ยนเจ้าแก้ที่ไฟล์นี้ไฟล์เดียว
- `src/routes/album/[album]/`: หน้าอัลบั้ม ส่วนประกอบอยู่ใน `src/lib/components/album/`
- `src/lib/faces/`: หาใบหน้าและแปลงเป็นตัวเลขในเบราว์เซอร์ ส่วนการเก็บและเทียบอยู่ใน `src/lib/server/faces/` อ่านต่อในหัวข้อค้นหาด้วยใบหน้า
- `samples/`: อัลบั้มและภาพวาดตัวอย่างสำหรับรันในเครื่องเท่านั้น ไม่อยู่ใน build รูปใน `samples/pictures` วาดครั้งแรกครั้งเดียว ราว 60 MB และไม่เข้า git
- `src/lib/components/logo.svelte`: โลโก้บนหน้าเว็บ ส่วน `brand/` เป็นไฟล์โลโก้สำหรับใช้นอกเว็บ
- `docs/pictures/`: รูปใน README ภาพตัวละครวาดด้วย `scripts/draw-characters.mjs` ภาพหน้าจอถ่ายจากอัลบั้มตัวอย่างเท่านั้น เพราะ repo เป็น public
- `messages/`: ข้อความไทยและอังกฤษ ภาษาหลักคือไทย
- `src/routes/+error.svelte`: หน้า 404 และหน้า error ที่ผู้ใช้เห็น โดยดูจาก status เท่านั้น ไม่แสดงข้อความของ error
- `src/lib/components/loading-scene.svelte`: ภาพระหว่างรอ ขึ้นเมื่อเปลี่ยนหน้านานเกินสามวินาที ก่อนหน้านั้นเป็นช่องสีเทา
- `src/error.html`: หน้าสำรองเมื่อสร้างหน้าปกติไม่ได้ เช่น ฐานข้อมูลล่ม จึงมีทั้งสองภาษาและไม่ใช้ไฟล์อื่น
- `src/routes/fonts.css`: สลับหน้าที่ของสองฟอนต์ได้ที่นี่
- `src/routes/layout.css`: ธีมจาก shadcn-svelte preset `b38BnVzik`

## เทสต์และ deploy อัตโนมัติ

`.github/workflows/ci.yml` ทำงานสามช่วง

- **Pull request**: ตรวจ type, lint, unit test และ e2e ยังไม่ขึ้นเว็บไหน
- **เข้า `main`**: เทสต์ชุดเดิมอีกรอบ ถ้าผ่านจึง deploy ขึ้น staging ในบัญชี Cloudflare ชื่อ Creasy แล้วเช็กว่าเว็บ ฐานข้อมูล และที่เก็บไฟล์ตอบ
- **กดเอง**: ที่ GitHub เลือก Actions > CI > Run workflow บน `main` จะเทสต์และขึ้น staging อีกรอบ ถ้าผ่าน GitHub จะรอให้เจ้าของโปรเจกต์กดอนุมัติในหน้าของรอบนั้น แล้วจึงขึ้นเว็บจริง

| stage        | ที่อยู่                                |
| ------------ | ---------------------------------- |
| `staging`    | https://next.stg-photo.creasy.club |
| `production` | https://photo.creasy.club          |

ที่อยู่อยู่ใน `sites` ของ `alchemy.run.ts` แต่ละ stage มีฐานข้อมูล ที่เก็บไฟล์ และ `BETTER_AUTH_SECRET` ของตัวเอง ของเว็บจริงตั้ง `RemovalPolicy.protect()` ไว้ ถ้า deploy ไหนจะลบหรือสร้างใหม่ จะหยุดก่อนแตะอะไร

ฐานข้อมูลและที่เก็บไฟล์ของ stage ที่มี `inAsia` อยู่สิงคโปร์ใกล้คนใช้เว็บ ทั้งคู่ย้ายภูมิภาคไม่ได้หลังสร้าง จึงสร้างใหม่จากไทยโดยไม่ระบุภูมิภาค (Cloudflare เลือกที่ใกล้คนสร้าง ส่วน `apac` อาจได้โตเกียวหรือฮ่องกง) แล้ว `scripts/move-to-asia.ts` คัดลอกและเทียบข้อมูลให้ก่อน deploy ครั้งเดียว ของเดิมในอเมริกาถูกล็อกไม่ให้แก้ และยังเก็บไว้จนกว่าจะบอกให้ลบ

ถ้าย้ายหรือ deploy ไม่สำเร็จ CI จะปลดล็อกฐานข้อมูลเดิมให้เองด้วย `scripts/move-to-asia.ts <stage> settle` หลังย้ายสำเร็จแล้วอย่าถอย `alchemy.run.ts` กลับไปก่อนย้าย เพราะเว็บจะกลับไปใช้ฐานข้อมูลเดิมที่ล็อกอยู่และไม่มีข้อมูลใหม่ (Alchemy จะหยุด deploy แบบนั้นเอง) ถ้า deploy ครั้งแรกล้มเหลว ให้แก้แล้ว deploy ใหม่ ไม่ใช่ถอยโค้ด

เว็บจริงเคยอยู่ที่ `next.photo.creasy.club` และ `photo.creasy.club` เคยเป็นของเว็บเก่า ลิงก์จากทั้งสองที่ รวมถึงลิงก์รูปที่แชร์จาก `photo-api.creasy.club` พาไปหน้าเดียวกันในเว็บนี้ กฎทั้งหมดอยู่ใน `src/lib/server/old-links.ts` ส่วนเว็บเก่าดูได้อย่างเดียวที่ `deprecated.photo.creasy.club` ฐานข้อมูลและไฟล์ของมันยังเก็บไว้ `scripts/move-address.ts` ย้ายที่อยู่ให้ตอน deploy ครั้งเดียว หลังจากนั้นลบได้

passkey ของเว็บจริงผูกกับ `photo.creasy.club` ตั้งแต่แรก ห้ามเปลี่ยน `passkeyDomain` ไม่อย่างนั้น passkey ที่มีอยู่จะใช้ไม่ได้ทั้งหมด

ค่าลับอยู่ใน GitHub ที่ Settings > Environments > `staging` และ `production` ชื่อเหมือนกันทั้งสองที่

repo นี้เป็น public ทุกคนเห็นโค้ด ประวัติ ข้อความใน PR และ log ของ Actions จึงห้ามใส่รหัสลับหรือข้อมูลของคนจริงลงไป เข้า `main` ได้ผ่าน pull request ที่ CI และ Security ผ่านเท่านั้น และ CI ของ pull request จากคนนอกต้องรอคนในทีมกดอนุญาตก่อน

| ชื่อ                                         | ใช้ทำอะไร                                          |
| ------------------------------------------ | ------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`                     | ต้องมี ไม่อย่างนั้น deploy ไม่ได้ สิทธิ์อยู่ด้านล่าง             |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | ปุ่ม login ด้วย Google                               |
| `CREASY_CLIENT_ID`, `CREASY_CLIENT_SECRET` | ปุ่ม login ด้วย Creasy และที่เก็บรูป ถ้าไม่มีจะสร้างอัลบั้มไม่ได้ |
| `SUPER_ADMIN_EMAIL`                        | อีเมลของ super admin คนแรก                         |
| `FACE_KEY`                                 | กุญแจเข้ารหัสข้อมูลใบหน้า ถ้าไม่มี ค้นหาด้วยใบหน้าจะปิด        |

- สิทธิ์ของ token ระดับบัญชี Creasy: Workers Scripts, Workers R2 Storage, D1 และ Secrets Store เป็น Edit กับ Account Settings เป็น Read ระดับโซน `creasy.club`: Workers Routes เป็น Edit และ Zone เป็น Read
- Redirect URI ที่ต้องเพิ่มใน client คือ `<ที่อยู่>/api/auth/callback/google` และ `<ที่อยู่>/api/auth/callback/creasy` ของทั้งสอง stage
- หลัง deploy `scripts/check-site.sh` เช็กว่าเว็บตอบ แต่ระบบกันบอทของ `creasy.club` มักไม่ให้เครื่องของ GitHub เข้า ถ้าขึ้นคำเตือนว่าเข้าไม่ได้ ให้เปิดเว็บดูเอง
- ทุกหน้าส่ง `Cache-Control: no-transform` (`src/hooks.server.ts`) เพราะ Cloudflare จะแทรกสคริปต์นับผู้ชมและจับบอทเข้ามาเอง ซึ่งขัดกับนโยบายความเป็นส่วนตัว
- `no-transform` ทำให้ Cloudflare ไม่บีบอัดหน้าเว็บให้ด้วย Worker จึงบีบอัดเองเป็น brotli หรือ gzip ตามที่เบราว์เซอร์รับได้ (`src/lib/server/compress.ts`) ยกเว้นตอน `bun run dev`
- เปลี่ยนค่าลับแล้วต้องกด Re-run ที่ deploy ล่าสุด ค่าใหม่จึงจะขึ้นเว็บ
- `BETTER_AUTH_SECRET` สร้างเองตอน deploy ครั้งแรก
- Alchemy จำว่า deploy อะไรไว้แล้วใน Worker `photo-next-state` ห้ามลบ และแยกจาก `alchemy-state-store` ที่โปรเจกต์อื่นในบัญชีใช้

## ค้นหาด้วยใบหน้า

- โมเดลสองตัวใน `src/lib/faces/models/` ทำงานใน Web Worker ของเบราว์เซอร์ YuNet หาใบหน้า แล้ว SFace แปลงแต่ละหน้าเป็นตัวเลข 128 ตัว เซลฟี่จึงไม่ออกจากเครื่อง ครั้งแรกโหลดราว 14 MB
- ทีมงานเปิดทีละอัลบั้มในสตูดิโอ แล้วเบราว์เซอร์ของทีมงานจะไล่หาใบหน้าในรูป (`src/lib/face-work.svelte.ts`) รูปที่อัปโหลดเพิ่มก็ทำต่อให้เอง ถ้าปิดเว็บก่อนเสร็จ จะทำต่อเมื่อเปิดอัลบั้มนั้นในสตูดิโออีกครั้ง
- ตัวเลขของทั้งอัลบั้มอยู่ในไฟล์เดียวใน R2 ชื่อ `FACES` ที่ `faces/<album ID>` เข้ารหัสด้วย `FACE_KEY` ไม่มีชื่อคนและไม่อยู่ใน D1 ถ้าปิดการค้นหาหรือลบอัลบั้ม ไฟล์จะถูกลบ ถ้าลบรูป ไฟล์จะถูกเขียนใหม่โดยไม่มีรูปนั้น
- `FACE_KEY` คือตัวเลขสุ่ม 32 bytes แบบ base64url สร้างได้ด้วย `openssl rand -base64 32 | tr '+/' '-_' | tr -d '='` ถ้าเปลี่ยน ไฟล์เดิมจะอ่านไม่ได้และต้องหาใบหน้าใหม่ทุกอัลบั้ม
- ค้นได้เฉพาะคนที่เข้าสู่ระบบ ไม่เกิน 60 ครั้งต่อชั่วโมง หน้าแรกค้นเฉพาะอัลบั้มที่ publish และเปิดค้นหาไว้
- เกณฑ์ความเหมือนอยู่ใน `alike` ของ `src/lib/server/faces/match.ts` วัดกับรูปงานจริงของผู้ใหญ่ 787 รูป โดยเทียบกับโมเดลที่ใหญ่กว่า เจอราว 80% ของรูปของคนนั้น และผิดคนไม่ถึง 1% ยังไม่ได้วัดกับเซลฟี่จริง กับเด็กแม่นน้อยลงมาก (เจอ 30–42%)
- ถ้าเปลี่ยนโมเดลหรือวิธีตัดหน้า ตัวเลขเดิมจะเทียบกันไม่ได้ ให้เพิ่ม `version` ใน `pack.ts` แล้วหาใหม่ทุกอัลบั้ม

## อีเมล

ส่งผ่าน Cloudflare Email Sending จาก `no-reply@creasy.club` (`src/lib/server/email/sender.ts`) โดเมนนี้ตั้งค่าไว้แล้วในบัญชี Creasy และ Worker ส่งได้จากที่อยู่นี้เท่านั้น

- ตอนนี้มีฉบับเดียว: แจ้งซูเปอร์แอดมินทุกคนที่ยืนยันอีเมลแล้ว เมื่อมีคำขอใช้ระบบหรือขออัลบั้มเพิ่ม
- `sendEmail()` ส่งแยกทีละคนหลังตอบผู้ใช้แล้ว ถ้าส่งไม่ได้จะมีแค่ใน log ส่วนคำขอยังอยู่ในสตูดิโอ
- ในเครื่องไม่มีอีเมลออกไปจริง `bun run dev` เขียนเป็นไฟล์ไว้ใน `.alchemy/local/email`

## ตรวจความปลอดภัย

`.github/workflows/security.yml` รันใน pull request, บน `main` และทุกวันจันทร์

| งาน          | ตรวจอะไร                                             | ผลเมื่อเจอ                            |
| ------------ | ---------------------------------------------------- | ----------------------------------- |
| Secrets      | รหัสลับที่หลุดในทุก commit (Gitleaks)                      | ไม่ผ่าน                               |
| Code         | โค้ดเสี่ยง (Semgrep) และ `{@html}` ในไฟล์ Svelte         | ไม่ผ่านเมื่อเป็นระดับ `ERROR` นอกนั้นแค่แสดง |
| Workflows    | ช่องโหว่ใน GitHub Actions (zizmor)                     | ไม่ผ่าน                               |
| Dependencies | ช่องโหว่ที่ประกาศแล้วของแพ็กเกจใน `bun.lock` (OSV-Scanner) | แค่รายงานใน PR แต่รอบวันจันทร์จะไม่ผ่าน    |

- ช่องโหว่ที่พักการเตือนไว้ พร้อมเหตุผลและวันหมดอายุ อยู่ใน `osv-scanner.toml`
- Semgrep อ่านไฟล์ `.svelte` ได้ไม่ครบ ตรรกะที่สำคัญจึงควรอยู่ในไฟล์ `.ts`
- Dependabot เสนออัปเดตแพ็กเกจและ Actions ทุกสัปดาห์ ยกเว้น Alchemy, Effect, Drizzle และ Elysia ที่ต้องอัปเกรดเอง
- Bun จะไม่ติดตั้งเวอร์ชันที่เพิ่งออกไม่ถึง 7 วัน (`minimumReleaseAge` ใน `bunfig.toml`)

## บริการภายนอกและความเป็นส่วนตัว

หน้า `/privacy` เขียนตามที่โค้ดทำจริง ถ้าเปลี่ยนข้อมูลที่เก็บ คนที่เห็น คุกกี้ หรือบริการภายนอก ให้แก้ข้อความและวันที่ในหน้านั้นด้วย หน้านั้นต้องระบุบริการภายนอกทุกเจ้าที่เบราว์เซอร์ของผู้ชมติดต่อโดยตรง ตอนนี้มี

- OpenFreeMap: แผนที่ในรายละเอียดรูป เห็น IP และบริเวณที่ดู
- ที่เก็บรูปโปรไฟล์ของ Google หรือ Creasy: รูปช่างภาพและรูปของคนที่ login อยู่ เห็น IP

## ข้อควรรู้

- `bun run dev` แยก `ALCHEMY_HOME` ไว้ในโปรเจกต์ จึงไม่แตะบัญชีที่ล็อกอินไว้ในเครื่อง
- Alchemy v2 รับเฉพาะ migration ของ Drizzle v1 จึงใช้ Drizzle รุ่น RC ตารางประกาศด้วย `snakeCase.table()` แทน option `casing` เดิม
- Workers ไม่ยอมให้สร้างโค้ดระหว่างรับ request จึงคอมไพล์ route ของ Elysia ตอน build (`aot` ใน `vite.config.ts`) โค้ดใน `src/lib/server/api/` จึง import `$app/server` ไม่ได้ ให้ใช้ `getEnv()`
- `patches/` แก้ D1 `batch` ใน Alchemy รุ่น beta.88 ซึ่งพังเฉพาะตอนรันในเครื่อง เมื่ออัปเกรด Alchemy ให้ลองลบ patch ออก ถ้า `src/lib/server/db/index.test.ts` ยังผ่านก็ไม่ต้องใช้แล้ว
- `bun run lint` ใช้สองตัว: ESLint (`eslint.config.js`) ตรวจไฟล์ `.svelte` และกฎของ Svelte ส่วน Oxlint (`.oxlintrc.json`) ตรวจไฟล์ที่เหลือ เพราะ Oxlint ยังไม่ตรวจกฎที่ต้องรู้ type ในไฟล์ `.svelte` เช่น ลืม `await`
- `bun run check` และ Oxlint ใช้ TypeScript 7 แต่แพ็กเกจ `typescript` ยังเป็นรุ่น 6 ให้ SvelteKit ใช้ตอน build เพราะรุ่น 7 พังเมื่อรันด้วย Bun ([bun#39747](https://github.com/oven-sh/bun/issues/39747)) และให้ typescript-eslint ใช้ เพราะยังไม่รองรับรุ่น 7
- WebAssembly ที่วาดรูปตัวอย่างลิงก์ต้องอยู่เป็นไฟล์แยก (`wasmFiles` ใน `vite.config.ts`) เพราะ Workers ไม่ยอมให้คอมไพล์ระหว่างรับ request
- D1 จำกัด pattern ของ `LIKE` ไว้ที่ 50 bytes หรือราว 16 ตัวอักษรไทย การค้นหาจึงใช้ `instr`
- `username` ใน `src/lib/server/db/schema.ts` กันซ้ำด้วย index แยก ไม่ใช้ `unique()` เพราะ Drizzle จะสร้างตาราง `user` ใหม่ แล้ว D1 จะลบ session ทั้งหมดตามไปด้วย
- ZIP ของรูปที่เลือกสร้างไปส่งไปบน Workers จึงไม่กินหน่วยความจำ แต่ใช้เวลา CPU ตามขนาดไฟล์ แผนฟรีของ Workers ให้แค่ 10 ms ต่อ request จึงต้องใช้แผนเสียเงิน จำกัดครั้งละ 100 รูป (`mostPhotosInZip`)
- สถานะระงับและ role อ่านจาก D1 ทุก request จึงห้ามเปิด `session.cookieCache` ใน Better Auth
- บัญชีที่อีเมลตรงกันจะรวมกันเฉพาะเมื่อยืนยันอีเมลแล้วทั้งสองฝั่ง จึงห้ามใส่ `trustedProviders`
- บัญชี Creasy ที่ยังไม่ยืนยันอีเมล จะเก็บเป็นที่อยู่แทนใน `@unverified.invalid` ก่อนส่งอีเมลหรือแสดงอีเมล ให้เช็ก `emailVerified` เสมอ
