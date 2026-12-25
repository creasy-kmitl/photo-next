# CreasyPhoto@NEXT

ตอนนี้มีแค่โครงโปรเจกต์ ยังไม่มีฟีเจอร์ และยังไม่ผูกกับบัญชี Cloudflare ใด ทุกอย่างรันในเครื่อง

## เริ่มใช้งาน

ต้องมี [Bun](https://bun.sh) และ Node.js 22 ขึ้นไป

```sh
bun install
bun run setup   # สร้าง .env พร้อม secret แบบสุ่ม (ไม่แสดงค่า และไม่เข้า git)
bun run dev     # http://localhost:5173 พร้อม D1 และ R2 จำลองในเครื่อง
```

| คำสั่ง                  | ทำอะไร                                                             |
| --------------------- | ------------------------------------------------------------------ |
| `bun run check`       | ตรวจ type                                                          |
| `bun run lint`        | Prettier และ ESLint                                                |
| `bun run test:unit`   | Vitest                                                             |
| `bun run test:e2e`    | Playwright กับ production build บน workerd (runtime ของ Cloudflare) |
| `bun run build`       | production build                                                   |
| `bun run preview`     | เปิด build ล่าสุดบน workerd ที่ http://localhost:4173                   |
| `bun run db:generate` | สร้าง migration จาก `src/lib/server/db/schema.ts`                   |

ก่อนรัน `test:e2e` ครั้งแรก ให้ลงเบราว์เซอร์ด้วย `PLAYWRIGHT_SKIP_BROWSER_GC=1 bunx playwright install chromium --only-shell` ตัวแปรข้างหน้ากันไม่ให้ Playwright ลบเบราว์เซอร์ของโปรเจกต์อื่นในเครื่อง

## อะไรอยู่ที่ไหน

- `alchemy.run.ts`: D1, R2 และ Worker ทั้งหมด
- `src/lib/server/api/`: Elysia ที่ `/api` เรียกแบบมี type ผ่าน `createApi()` ใน `src/lib/api.ts`
- `src/lib/server/auth.ts`: Better Auth ที่ `/api/auth`
- `src/lib/server/email/`: อีเมลที่เขียนด้วย Svelte
- `messages/`: ข้อความไทยและอังกฤษ ภาษาหลักคือไทย
- `src/routes/fonts.css`: สลับหน้าที่ของสองฟอนต์ได้ที่นี่
- `src/routes/layout.css`: ธีมจาก shadcn-svelte preset `b38BnVzik`

## ข้อควรรู้

- ไม่มีคำสั่ง deploy โดยตั้งใจ จนกว่าจะเลือกบัญชี Cloudflare และโดเมน เมื่อถึงตอนนั้นให้ทบทวน `state` ใน `alchemy.run.ts` ด้วย
- `bun run dev` แยก `ALCHEMY_HOME` ไว้ในโปรเจกต์ จึงไม่แตะบัญชีที่ล็อกอินไว้ในเครื่อง
- Alchemy v2 รับเฉพาะ migration ของ Drizzle v1 จึงใช้ Drizzle รุ่น RC ตารางประกาศด้วย `snakeCase.table()` แทน option `casing` เดิม
- Workers ไม่ยอมให้สร้างโค้ดระหว่างรับ request จึงคอมไพล์ route ของ Elysia ตอน build (`aot` ใน `vite.config.ts`) โค้ดใน `src/lib/server/api/` จึง import `$app/server` ไม่ได้ ให้ใช้ `getEnv()`
- Better Auth ยังไม่ต่อฐานข้อมูล เพราะต้องมีตาราง user, session, account และ verification ก่อน
