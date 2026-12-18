# รายงานการตรวจสอบความปลอดภัย (Security Review Report) — PwChange

**วันที่ตรวจสอบ**: 2026-12-18  
**Target Framework**: .NET 8 (`net8.0`) / ASP.NET Core Minimal API  
**สถานะ**: รายงานผลการตรวจสอบ (ยังไม่มีการแก้ไขโค้ด)

---

## 1. ภาพรวมสถาปัตยกรรม (Project Overview)

* **โครงสร้างโปรเจค**: Single-project ASP.NET Core 8 Web Application (`PwChange.csproj`)
  * เปิดใช้งาน `Nullable` และ `ImplicitUsings`
  * Dependency หลัก: `System.DirectoryServices.Protocols` `8.0.0` (ติดตั้งแบบ offline ผ่าน `packages/` ตาม `nuget.config`)
* **ประเภทแอปพลิเคชัน**: Minimal API + Static Web Frontend (`wwwroot/index.html`, `wwwroot/js/site.js`, `wwwroot/css/site.css`)
* **จุดเชื่อมต่อภายนอก**:
  * **Active Directory**: ผ่าน LDAPS (พอร์ต 636, `AuthType.Negotiate` ใช้สิทธิ์ IIS App Pool identity) หรือ fallback ผ่าน `NetUserChangePassword` (`netapi32.dll`) ใน `AdService.cs`
  * **File System**: เขียน Audit Log แบบ JSON Lines ลง `logs/audit-yyyyMMdd.log`
  * **ไม่พบการเชื่อมต่อ**: Database, SMTP, External HTTP API หรือ Message Queue
* **ผลการรันเครื่องมือ**:
  * `dotnet build --no-restore -warnaserror`: ผ่าน (0 Warning(s), 0 Error(s))
  * `dotnet list package --vulnerable --include-transitive` / `--deprecated` / `--outdated`: ไม่สามารถรันได้ในสภาพแวดล้อมนี้ (ติดสิทธิ์เข้าถึง Global `NuGet.Config` และ `nuget.config` ตั้งเป็น offline source)
  * `gitleaks` / `trufflehog`: ไม่ได้ติดตั้งในเครื่อง (ตรวจประวัติ Git ด้วย `git log` และค้นหา pattern ด้วย `Select-String` แทน)

---

## 2. Executive Summary

โปรเจค **PwChange** มีขนาดเล็ก โครงสร้างชัดเจน และมีมาตรการป้องกันพื้นฐานที่ดีหลายจุด เช่น การป้องกัน LDAP Injection, การไม่เก็บ credential ของ service account, การใช้ `System.Text.Json` สำหรับ audit log และ Security Headers พื้นฐาน

**ระดับความเสี่ยงโดยรวม: Medium**

| ระดับความรุนแรง | จำนวน |
| :--- | :---: |
| Critical | 0 |
| High | 1 |
| Medium | 1 |
| Low | 5 |
| Info | 1 |

---

## 3. ตาราง Findings

| ID | ความรุนแรง | หัวข้อ | ไฟล์:บรรทัด | OWASP Category |
| :--- | :--- | :--- | :--- | :--- |
| **F-01** | **High** | Rate Limiting อิง IP อย่างเดียว เสี่ยง Account Lockout DoS และ Global DoS หลัง Proxy | `Program.cs:15-21`, `Program.cs:47-54` | A04:2021 Insecure Design / A07:2021 |
| **F-02** | **Medium** | Username Enumeration ผ่าน Error Code `LOCKED` | `AdService.cs:40, 53-55, 80-81`, `Program.cs:52-53` | A07:2021 Identification and Authentication Failures |
| **F-03** | **Low** | CSP อนุญาต `'unsafe-inline'` ใน `script-src`/`style-src` และขาด `frame-ancestors` | `Program.cs:38` | A05:2021 Security Misconfiguration |
| **F-04** | **Low** | ไม่ได้จำกัด Request Body Size, ไม่ได้ปิด `Server` header และตั้ง `AllowedHosts: "*"` | `Program.cs:5`, `appsettings.json:3` | A05:2021 Security Misconfiguration |
| **F-05** | **Low** | Audit Log ใช้ปี พ.ศ. ตาม Culture เครื่อง, เขียนไฟล์แบบ Synchronous Lock และไม่มี Retention | `AdService.cs:190-205`, `logs/audit-25691202.log:1` | A09:2021 Security Logging and Monitoring Failures |
| **F-06** | **Low** | ขาด Guard ป้องกันการเปิด `IgnoreCertErrors` / `Debug` ใน Production และเปิดเผยชื่อโดเมนภายใน | `AdService.cs:25`, `AdService.cs:133-135`, `appsettings.json:4-11` | A05:2021 Security Misconfiguration |
| **F-07** | **Low** | สคริปต์ดาวน์โหลดแพ็กเกจไม่มีการตรวจ Checksum/Signature | `scripts/get-packages.ps1:10-11` | A08:2021 Software and Data Integrity Failures |
| **F-08** | **Info** | ไม่มีกลไก CSRF/Origin Validation (บรรเทาด้วย `application/json` และไม่มี Cookie Auth) | `Program.cs:47-54` | A01:2021 Broken Access Control |

---

## 4. รายละเอียดแต่ละ Finding

### F-01: Rate Limiting อิง IP อย่างเดียว เสี่ยง Account Lockout DoS และ Global DoS หลัง Proxy
* **ความรุนแรง**: **High** (ยืนยันแล้ว)
* **คำอธิบายปัญหาและผลกระทบ**:
  1. `AddRateLimiter` แบ่ง partition ด้วย `ctx.Connection.RemoteIpAddress` เพียงอย่างเดียว (`5` ครั้ง / `5` นาที) โดยไม่มีการจำกัด **ต่อชื่อผู้ใช้ (per-username)** ผู้โจมตีที่เปลี่ยน IP หรือใช้หลาย IP สามารถส่งคำขอรหัสผ่านผิดใส่บัญชีเป้าหมายจน AD ล็อกบัญชี (Account Lockout DoS) ได้
  2. หากแอปวางหลัง Reverse Proxy / Load Balancer / NAT โดยไม่ได้ตั้งค่า `ForwardedHeadersOptions` ค่า `RemoteIpAddress` จะเป็น IP ของ Proxy ทำให้ผู้ใช้ทั้งองค์กรใช้โควตา 5 ครั้งร่วมกัน (Global DoS) และ Audit Log จะบันทึก IP ของ Proxy แทน IP ผู้ใช้งานจริง
* **โค้ดที่พบ** (`Program.cs:15-21`):
  ```csharp
  builder.Services.AddRateLimiter(o =>
  {
      o.RejectionStatusCode = 429;
      o.AddPolicy("pw", ctx => RateLimitPartition.GetFixedWindowLimiter(
          ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
          _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(5) }));
  });
  ```
* **วิธีโจมตีโดยสังเขป**: ผู้โจมตีส่งคำขอ `POST /api/change-password` ด้วย `username` เป้าหมายและ `oldPassword` ที่ผิดจากหลาย IP เพื่อดันตัวนับ Bad Password Count ใน AD ให้เกิน Threshold จนบัญชีถูกล็อก
* **แนวทางแก้ไข (.NET 8)**:
  * เพิ่ม Rate Limit ต่อ `username` (เช่น 3 ครั้ง / 15 นาที) ใน `PasswordChangeService` โดยใช้ `IMemoryCache` หรือ `PartitionedRateLimiter` เพื่อตัดคำขอก่อนส่งถึง DC
  * หากวางหลัง Reverse Proxy ที่เชื่อถือได้ ให้ตั้งค่า `UseForwardedHeaders` พร้อมระบุ `KnownProxies` / `KnownNetworks` ให้ชัดเจน

### F-02: Username Enumeration ผ่าน Error Code `LOCKED`
* **ความรุนแรง**: **Medium** (ยืนยันแล้ว)
* **คำอธิบายปัญหาและผลกระทบ**:
  แม้ `AdService.cs:40` จะคืน `"INVALID_CREDENTIALS"` เมื่อไม่พบบัญชีเพื่อป้องกันการไล่ชื่อผู้ใช้ แต่เมื่อบัญชีที่มีอยู่จริงถูกล็อก ระบบคืน `"LOCKED"` ใน HTTP 400 ทำให้ผู้โจมตีแยกแยะได้ว่าบัญชีใดมีตัวตนอยู่ใน AD
* **โค้ดที่พบ** (`AdService.cs:53-55`):
  ```csharp
  if (msg.Contains("00000056")) return "INVALID_CREDENTIALS"; // Incorrect old password
  if (msg.Contains("00000775")) return "LOCKED";              // Account locked
  if (msg.Contains("0000052D")) return "AD_POLICY";           // Password rejected by policy
  ```
* **วิธีโจมตีโดยสังเขป**: ส่งคำขอทดสอบรายชื่อผู้ใช้ หากได้ response `error: "LOCKED"` จะยืนยันได้ว่าบัญชีนั้นมีอยู่จริงใน AD
* **แนวทางแก้ไข (.NET 8)**:
  บันทึก `"LOCKED"` ลงใน `AuditLog` ภายในตามเดิม แต่คืน `"INVALID_CREDENTIALS"` ออกไปยัง client เพื่อป้องกันการเปิดเผยสถานะบัญชี

### F-03: CSP อนุญาต `'unsafe-inline'` ใน `script-src`/`style-src` และขาด `frame-ancestors`
* **ความรุนแรง**: **Low** (ยืนยันแล้ว)
* **คำอธิบายปัญหาและผลกระทบ**:
  `Program.cs:38` ตั้งค่า `style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'` ทั้งที่ `wwwroot/index.html` แยก CSS/JS ออกเป็นไฟล์ภายนอกหมดแล้ว และขาด `frame-ancestors 'none'`
* **แนวทางแก้ไข (.NET 8)**:
  ```csharp
  c.Response.Headers["Content-Security-Policy"] =
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self'; script-src 'self'";
  ```

### F-04: ไม่ได้จำกัด Request Body Size, ไม่ได้ปิด `Server` header และตั้ง `AllowedHosts: "*"`
* **ความรุนแรง**: **Low** (ยืนยันแล้ว)
* **คำอธิบายปัญหาและผลกระทบ**:
  * ค่าเริ่มต้นของ Kestrel อนุญาต request body ~30 MB ซึ่งใหญ่เกินจำเป็นสำหรับ JSON เปลี่ยนรหัสผ่าน
  * ไม่ได้ปิด `AddServerHeader = false` และ `appsettings.json:3` ตั้ง `"AllowedHosts": "*"`
* **แนวทางแก้ไข (.NET 8)**:
  ```csharp
  builder.WebHost.ConfigureKestrel(k =>
  {
      k.AddServerHeader = false;
      k.Limits.MaxRequestBodySize = 16 * 1024;
  });
  ```
  และกำหนด `AllowedHosts` ให้ตรงกับโดเมนจริงใน `appsettings.Production.json`

### F-05: Audit Log ใช้ปี พ.ศ. ตาม Culture เครื่อง, เขียนไฟล์แบบ Synchronous Lock และไม่มี Retention
* **ความรุนแรง**: **Low** (ยืนยันแล้ว)
* **คำอธิบายปัญหาและผลกระทบ**:
  `DateTimeOffset.Now` ที่ไม่ได้ระบุ `CultureInfo.InvariantCulture` ทำให้ชื่อไฟล์และ timestamp เป็นปี พ.ศ. (พบจริงใน `logs/audit-25691202.log`) ซึ่งอาจไม่เข้ากันกับ SIEM/Log parser อีกทั้ง `lock (_lock)` ครอบ `File.AppendAllText` อาจเกิด contention เมื่อมีโหลดสูง และยังไม่มีนโยบายลบ log เก่า
* **แนวทางแก้ไข (.NET 8)**:
  ใช้ `CultureInfo.InvariantCulture` (หรือ UTC) ในการจัดรูปแบบวันที่และชื่อไฟล์ และพิจารณาเขียน log แบบ async ผ่าน `Channel<string>` + `BackgroundService` พร้อม log retention

### F-06: ขาด Guard ป้องกันการเปิด `IgnoreCertErrors` / `Debug` ใน Production และเปิดเผยชื่อโดเมนภายใน
* **ความรุนแรง**: **Low** (ยืนยันแล้วในส่วน Guard / ต้องตรวจค่าจริงบน Production เพิ่ม)
* **คำอธิบายปัญหาและผลกระทบ**:
  ค่าใน repo ตั้งเป็น `false` แล้ว แต่ยังไม่มี startup guard เตือนหรือบล็อกหากเผลอเปิด `IgnoreCertErrors: true` (ปิดการตรวจ TLS Cert ของ DC) หรือ `Debug: true` (เปิดเผย error ภายในของ LDAP/Win32) ใน Production และมีชื่อโดเมนภายใน (`paolohospital.local`, `PAOLOHOSPITAL`) commit อยู่ใน `appsettings.json`
* **แนวทางแก้ไข (.NET 8)**:
  เพิ่มการตรวจสอบใน `.Validate(...)` ตอน startup หรือ log warning ระดับ `Critical` หาก `IgnoreCertErrors` หรือ `Debug` เป็น `true` นอก Development environment

### F-07: สคริปต์ดาวน์โหลดแพ็กเกจไม่มีการตรวจ Checksum/Signature
* **ความรุนแรง**: **Low** (ยืนยันแล้ว)
* **คำอธิบายปัญหาและผลกระทบ**:
  `scripts/get-packages.ps1` ดาวน์โหลด `.nupkg` โดยไม่มีการตรวจสอบ SHA-256 หรือ NuGet package signature
* **แนวทางแก้ไข**: เพิ่ม `Get-FileHash` เทียบค่า SHA-256 หรือรัน `dotnet nuget verify --all` หลังดาวน์โหลด

### F-08: ไม่มีกลไก CSRF / Origin Validation
* **ความรุนแรง**: **Info** (ยืนยันแล้ว)
* **คำอธิบายปัญหาและผลกระทบ**:
  `POST /api/change-password` ไม่มี Antiforgery token แต่ความเสี่ยงต่ำมากเพราะไม่ได้ใช้ Cookie Auth และบังคับ `Content-Type: application/json` โดยไม่เปิด CORS
* **แนวทางแก้ไข**: คงนโยบายไม่เปิด CORS ไว้ และหากเพิ่ม Cookie Auth ในอนาคตให้เปิดใช้ `AddAntiforgery()` / `UseAntiforgery()`

---

## 5. สิ่งที่ทำได้ดีอยู่แล้ว (Good Practices)

1. **ป้องกัน LDAP Injection**: มีทั้ง `NormalizeUsername` กรองอักขระต้องห้าม และ `Esc()` escape filter ตาม RFC 4515 (`AdService.cs:67, 152-154`)
2. **Zero Stored AD Credentials**: ใช้ IIS App Pool identity (`AuthType.Negotiate`) ไม่มีการเก็บ service account password
3. **LDAPS โดยค่าเริ่มต้น**: บังคับ `SecureSocketLayer = true` บนพอร์ต 636 และปิด `IgnoreCertErrors` เป็นค่าเริ่มต้น
4. **ไม่พบ Hardcoded Secrets / SQLi / Command Injection / Unsafe Deserialization**: และใน frontend ใช้ `.textContent` สำหรับข้อมูลที่รับจาก API
5. **Security Headers & Global Exception Handler**: ซ่อน stack trace ด้วย JSON error กลาง, ตั้ง `UseHsts()`, `UseHttpsRedirection()`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`
6. **Audit Log ปลอดภัยจาก Log Injection**: ใช้ `JsonSerializer.Serialize` และไม่บันทึกรหัสผ่าน

---

## 6. Remediation Roadmap

* **ต้องแก้ทันที (Immediate)**:
  1. **(F-01)** เพิ่ม Per-Username Rate Limiting และตั้งค่า `UseForwardedHeaders` (หากอยู่หลัง Reverse Proxy)
  2. **(F-02)** ซ่อนสถานะ `LOCKED` ใน API response (คืน `INVALID_CREDENTIALS` แทน โดยเก็บ `LOCKED` ไว้ใน Audit Log)
* **ภายใน 1 เดือน (Short-term)**:
  3. **(F-03)** ลบ `'unsafe-inline'` ออกจาก CSP และเพิ่ม `frame-ancestors 'none'`
  4. **(F-04)** ปิด `Kestrel.AddServerHeader`, จำกัด `MaxRequestBodySize`, และกำหนด `AllowedHosts`
  5. **(F-05)** เปลี่ยน Audit Log timestamp/filename ให้ใช้ `CultureInfo.InvariantCulture` (ปี ค.ศ.)
* **ระยะยาว (Long-term)**:
  6. **(F-05, F-06, F-07)** ทำ Async Audit Log + Retention, เพิ่ม Startup Guard สำหรับ `IgnoreCertErrors`/`Debug`, ตรวจ hash/signature ของ offline NuGet package และตั้ง Dependabot/SCA ใน CI/CD

---

## 7. สิ่งที่ตรวจไม่ได้ (ต้องตรวจสอบเพิ่มบนสภาพแวดล้อมจริง)

1. `dotnet list package --vulnerable --include-transitive` บนเครื่อง build ที่มีสิทธิ์เข้าถึง NuGet config และอินเทอร์เน็ต เพื่อตรวจ CVE ของ `System.DirectoryServices.Protocols 8.0.0`
2. ค่าจริงของ `appsettings.json` / `appsettings.Production.json`, สิทธิ์ IIS Application Pool Identity, สิทธิ์ NTFS ของโฟลเดอร์ `logs/`, การตั้งค่า HTTPS/TLS Cipher Suites และ `RemoveServerHeader` ในระดับ IIS
3. สถาปัตยกรรมเครือข่ายจริง (WAF / Reverse Proxy / Load Balancer คั่นหน้า IIS หรือไม่)
