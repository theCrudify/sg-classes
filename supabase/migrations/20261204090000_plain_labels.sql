-- Plain-language labels for statuses people see; codes are unchanged.
update app.invoice_statuses set label_en = 'Cancelled', label_id = 'Dibatalkan' where code = 'void';
update app.lesson_statuses set label_en = 'Not held', label_id = 'Tidak terlaksana' where code = 'voided';
update app.ledger_kinds set label_en = 'Hours returned (lesson not held)',
  label_id = 'Jam dikembalikan (pertemuan tidak terlaksana)' where code = 'lesson_reversal';
update app.ledger_kinds set label_en = 'Hours removed (refund or payment undone)',
  label_id = 'Jam dikurangi (refund atau pembayaran dibatalkan)' where code = 'purchase_reversal';
