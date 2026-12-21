# Before and after report · รายงานก่อนและหลังปล่อย

Edit offline. One release, one host. Save a filled copy in `reports/` (outside Git). แก้ไขแบบออฟไลน์ หนึ่งการปล่อย หนึ่งโฮสต์ เก็บไว้ใน `reports/`

## Release · การปล่อย

- Public hostname: [hostname]
- Release time and time zone: [date, time, zone]
- What changed: [short description]

## Two records · สองบันทึก

| | Before the release | After the release |
|---|---|---|
| Measured at (time and zone) | [ ] | [ ] |
| Score out of 100 | [number or "none"] | [number or "none"] |
| Scoring version | [number] | [number] |
| Reused result? | [yes/no/unknown] | [yes/no/unknown] |

## Can we say it changed? · สรุปได้ไหมว่าเปลี่ยน

- [ ] Same host and same scoring version on both sides.
- [ ] One record is before the release and one is after it.
- [ ] The after record is not a reused result older than the release.

If any box is empty, write **not verified** and give no difference. Timing alone does not prove the release caused a change. ถ้าช่องใดว่าง ให้เขียนว่า ยืนยันไม่ได้ และไม่ระบุส่วนต่าง

## Handoff in three lines · สรุปสามบรรทัด

1. We checked [scope] at [measurement time and zone], [before/after/unknown relative to release].
2. We observed [one fact]. We could not confirm [one limitation].
3. We suggest [next check], subject to your review.

Offline rehearsal with fictional records: [DELIVERY.md](../../DELIVERY.md#offline-rehearsal).
