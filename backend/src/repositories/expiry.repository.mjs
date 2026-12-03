export const listExpiringImportLines = (db, daysAhead) =>
  db.all(
    `SELECT lot.id AS batch_line_id, p.name AS item_name, lot.expiry_date,
       st.code AS receipt_code, lot.branch_id, b.name AS branch_name,
       DATEDIFF(day, CAST(GETDATE() AS date), lot.expiry_date) AS days_remaining
     FROM inventory_lots lot
     JOIN products p ON p.sku = lot.sku
     JOIN branches b ON b.id = lot.branch_id
     LEFT JOIN stock_transfers st ON st.id = lot.source_transfer_id
     WHERE lot.expiry_date IS NOT NULL AND lot.remaining_quantity > 0
       AND lot.expiry_date >= CAST(GETDATE() AS date)
       AND lot.expiry_date <= DATEADD(day, ?, CAST(GETDATE() AS date))
     ORDER BY lot.expiry_date, b.name, p.name`,
    daysAhead
  );
