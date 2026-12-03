import { config } from '../config.mjs';
import { notifyBranchMembersAndAdmins } from '../repositories/notifications.repository.mjs';
import { listExpiringImportLines } from '../repositories/expiry.repository.mjs';

const dateOnly = (value) => value instanceof Date
  ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  : String(value).slice(0, 10);

export const scanExpiringInventory = async (db) => {
  const expiringLines = await listExpiringImportLines(db, config.expiryAlertDays);
  let recipientNotifications = 0;

  for (const line of expiringLines) {
    const daysRemaining = Number(line.days_remaining);
    recipientNotifications += await notifyBranchMembersAndAdmins(db, line.branch_id, {
      type: 'EXPIRY',
      title: 'Sản phẩm sắp hết hạn',
      message: `${line.item_name} tại chi nhánh ${line.branch_name} sẽ hết hạn ngày ${dateOnly(line.expiry_date)} (còn ${daysRemaining} ngày). Phiếu nhập ${line.receipt_code}.`,
      targetPath: '/(tabs)/inventory',
      entityType: 'EXPIRY_BATCH',
      entityId: String(line.batch_line_id),
      idempotencyKey: `expiry:${line.batch_line_id}:${config.expiryAlertDays}`,
    });
  }

  return { checkedLines: expiringLines.length, recipientNotifications };
};
