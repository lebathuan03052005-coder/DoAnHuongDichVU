# Expired inventory lots and disposal API

## Lot tracking

`POST /api/purchase-receipts` adds one `inventory_lots` row for each received line. A lot stores its branch, SKU, source receipt, received and remaining quantity, and optional expiry date. Transfer receipt consumes source lots FEFO and preserves each source lot's expiry date at the receiving branch; any shortage quantity is consumed from the sender but is not added to the receiver.

Existing stock is migrated as a legacy lot with no expiry date. Historic stock cannot be allocated reliably to purchase batches because the database has no per-batch sale history. Newly entered receipt lots have full expiry tracking.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/inventory/expiry-lots?branchId=b1&sku=CF001&status=EXPIRED` | List lots with remaining quantity. `status` is `ALL`, `EXPIRED`, or `UPCOMING`. Non-admins are restricted to assigned branches. |
| POST | `/api/inventory/expired-disposals` | Record expired stock disposal, decrement the selected lot and aggregate inventory in one transaction, save evidence, and notify branch staff/managers and system admins. |
| GET | `/api/inventory/expired-disposals?branchId=b1&limit=50&offset=0` | Paginated disposal history. `limit` is 1–100. |
| GET | `/api/inventory/expired-disposals/:id/evidence` | Return evidence metadata and Base64 images to an authorized branch member. |

### Create request

```json
{
  "branchId": "b1",
  "lotId": "lot_123",
  "quantity": 2,
  "note": "Bao bì bị hở",
  "evidence": [
    {
      "fileName": "proof.jpg",
      "mimeType": "image/jpeg",
      "dataBase64": "/9j/4AAQ..."
    }
  ]
}
```

The API requires 1–5 images, supports JPG, PNG, and WebP, and limits each image to 10 MB. The JSON request limit is 75 MB. The lot must belong to the selected branch, have a known expiry date earlier than today, and contain enough remaining quantity. The operation is all-or-nothing, does not delete the product, and writes an idempotent notification fan-out to the existing notifications table.
