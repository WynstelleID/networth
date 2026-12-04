// Self-check for the receipt parser: node --experimental-strip-types scripts/check-receipt.ts
import assert from "node:assert/strict"
import { parseReceipt } from "../src/lib/receipt.ts"

const jago = parseReceipt("Transfer Berhasil\n04 Des 2026, 09:12\nKe\nSHOPEEPAY - DANDI\nJumlah\nRp 500.000\nBiaya\nRp 0\nSaldo tersisa Rp 3.250.000\nJago")
assert.equal(jago.type, "transfer"); assert.equal(jago.amount, 500000); assert.equal(jago.date, "2026-12-04"); assert.equal(jago.counterparty, "SHOPEEPAY - DANDI"); assert.ok(jago.hints.includes("jago"))

const qris = parseReceipt("Pembayaran Berhasil\nMerchant: KOPI KENANGAN\nTotal Bayar Rp45.000\n3/12/2026 18:20\nShopeePay")
assert.equal(qris.type, "expense"); assert.equal(qris.amount, 45000); assert.equal(qris.date, "2026-12-03"); assert.equal(qris.counterparty, "KOPI KENANGAN")

const bca = parseReceipt("m-Transfer\nBERHASIL\n2026-12-01\nRp 1.250.000,00\nBiaya Admin Rp 6.500,00\nBCA")
assert.equal(bca.amount, 1250000); assert.equal(bca.fee, 6500); assert.equal(bca.date, "2026-12-01")

const income = parseReceipt("Uang Masuk\nIDR 2.000.000\n5 December 2026")
assert.equal(income.type, "income"); assert.equal(income.amount, 2000000); assert.equal(income.date, "2026-12-05")
console.log("receipt parser: all checks passed")
