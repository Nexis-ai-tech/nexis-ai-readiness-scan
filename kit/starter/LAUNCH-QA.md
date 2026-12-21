# Launch and QA checklist · เช็กลิสต์ก่อนปล่อยและตรวจคุณภาพ

Tick these yourself. This page links to the existing kit instead of repeating it. หน้านี้ลิงก์ไปยังชุดเดิม ไม่คัดลอกซ้ำ

Back to the [starter](README.md).

## 1. Before you build · ก่อนเริ่มทำ

- [ ] Write the public hostname and who may authorize a check (see [DELIVERY.md](../DELIVERY.md#before-release)). ระบุโฮสต์สาธารณะและผู้อนุมัติ
- [ ] Choose one skill name and one assistant. See [skill names](README.md#skill-names--ชื่อสกิล). เลือกชื่อสกิลและผู้ช่วยอย่างละหนึ่ง
- [ ] Decide where filled reports live: `reports/`, outside Git. ตัดสินใจที่เก็บรายงาน

## 2. QA on your own machine · ตรวจในเครื่อง

- [ ] Mobile layout, main navigation and every important link work. เลย์เอาต์มือถือ เมนู และลิงก์สำคัญใช้ได้
- [ ] Forms are tested only in a mock environment, never with real customer data. ทดสอบฟอร์มในสภาพแวดล้อมจำลองเท่านั้น
- [ ] Each page has one clear title, a heading structure and text that is readable without scripts. ทุกหน้ามีชื่อหน้า หัวข้อ และเนื้อหาที่อ่านได้โดยไม่ต้องใช้สคริปต์
- [ ] `robots.txt`, `sitemap.xml` and canonical links point at the production hostname, not a preview. ชี้ไปที่โฮสต์จริง ไม่ใช่พรีวิว
- [ ] Image text alternatives, page language and contact details are present and correct. ข้อความแทนรูป ภาษา และข้อมูลติดต่อครบ
- [ ] Review any private preview offline only; never paste its address into a prompt. พรีวิวส่วนตัวตรวจแบบออฟไลน์เท่านั้น

## 3. After release · หลังปล่อยเว็บ

- [ ] Record the release time and time zone. บันทึกเวลาปล่อยและเขตเวลา
- [ ] Use the existing [post-release prompt](../DELIVERY.md#after-release--prompt-for-your-existing-agent). It asks for permission before any check. ใช้คำสั่งหลังปล่อยเดิม
- [ ] Compare only the same host and scoring version, measured on opposite sides of the release. See [workflow 4](../../WORKFLOWS.md#4-after-deployment) and [workflow 7](../../WORKFLOWS.md#7-post-deployment-evidence-record). เทียบเฉพาะโฮสต์และเวอร์ชันคะแนนเดียวกัน
- [ ] A result older than the release cannot confirm the release. Mark it unknown. ผลที่เก่ากว่าเวลาปล่อยยืนยันไม่ได้
- [ ] Fill a [client report](templates/client-report.md) or a [before/after report](templates/before-after-report.md). กรอกรายงาน

## 4. Handoff · ส่งมอบ

- [ ] Three lines only, as in [Client handoff](../DELIVERY.md#client-handoff--blank). สามบรรทัด
- [ ] Remove personal details, IDs and raw output. Review before sharing. ลบข้อมูลส่วนตัว รหัส และผลดิบ
- [ ] For another release, ask for new authorization. Never set an automatic schedule. ปล่อยครั้งใหม่ต้องขออนุญาตใหม่ ห้ามตั้งเวลาอัตโนมัติ

More: [public toolkit](../TOOLS.md) · [eight workflows](../../WORKFLOWS.md) · [Thai kit](../TH.md)
