import test from 'node:test';
import assert from 'node:assert/strict';
import { getOverview, getPeriodRanges, getRevenueChart } from '../src/repositories/dashboard.repository.mjs';
import { insertTransfer } from '../src/repositories/transfers.repository.mjs';

test('period ranges cover the current and previous calendar period', () => {
  const now = new Date(2026, 11, 2, 15, 30);

  const today = getPeriodRanges('TODAY', now);
  assert.deepEqual(
    [today.currentStart.getDate(), today.currentEnd.getDate(), today.previousStart.getDate()],
    [2, 3, 1]
  );

  const week = getPeriodRanges('THIS_WEEK', now);
  assert.equal(week.currentStart.getDay(), 1);
  assert.equal(week.currentEnd.getDay(), 1);
  assert.equal(week.previousEnd.getTime(), week.currentStart.getTime());

  const month = getPeriodRanges('THIS_MONTH', now);
  assert.deepEqual(
    [month.currentStart.getMonth(), month.currentStart.getDate(), month.previousStart.getMonth()],
    [11, 1, 10]
  );
});

test('overview aggregates live tables and scopes metrics to the selected branch', async () => {
  const calls = [];
  const db = {
    async get(sql, ...params) {
      calls.push({ sql, params });
      assert.equal((sql.match(/\?/g) ?? []).length, params.length);
      if (sql.includes('AS current_revenue')) {
        return {
          current_revenue: 125000,
          previous_revenue: 100000,
          current_order_count: 7,
          previous_order_count: 5,
        };
      }
      if (sql.includes('missing_cost_lines')) {
        return { profit_amount: 56000, missing_cost_lines: 0, estimated_cost_lines: 0 };
      }
      if (sql.includes('FROM inventory')) return { total: 3 };
      if (sql.includes('FROM staff')) return { total: 2 };
      throw new Error('Unexpected dashboard query');
    },
  };

  const result = await getOverview(db, 'TODAY', 'branch-1', new Date(2026, 11, 2, 12));

  assert.deepEqual(result, {
    overview: {
      todayRevenue: 125000,
      yesterdayRevenue: 100000,
      revenueChangePercent: 25,
      todayOrderCount: 7,
      activeStaffCount: 2,
      lowStockItemCount: 3,
      profitAmount: 56000,
      profitIsEstimated: false,
    },
    orderCountDelta: 2,
  });
  assert.equal(calls.length, 4);
  assert.ok(calls.every(({ sql }) => !sql.includes('dashboard_overviews')));
  assert.ok(calls.every(({ params }) => params.includes('branch-1')));
});

test('overview uses a product baseline cost and flags the profit as estimated', async () => {
  const db = {
    async get(sql) {
      if (sql.includes('AS current_revenue')) {
        return {
          current_revenue: 100000,
          previous_revenue: 0,
          current_order_count: 1,
          previous_order_count: 0,
        };
      }
      if (sql.includes('missing_cost_lines')) {
        return { profit_amount: 20000, missing_cost_lines: 0, estimated_cost_lines: 1 };
      }
      if (sql.includes('FROM inventory')) return { total: 0 };
      if (sql.includes('FROM staff')) return { total: 0 };
      throw new Error('Unexpected dashboard query');
    },
  };

  const result = await getOverview(db, 'TODAY', 'branch-1', new Date(2026, 11, 2, 12));

  assert.equal(result.overview.profitAmount, 20000);
  assert.equal(result.overview.profitIsEstimated, true);
});

test('overview reports profit as unavailable if neither receipt nor baseline cost exists', async () => {
  const db = {
    async get(sql) {
      if (sql.includes('AS current_revenue')) {
        return {
          current_revenue: 100000,
          previous_revenue: 0,
          current_order_count: 1,
          previous_order_count: 0,
        };
      }
      if (sql.includes('missing_cost_lines')) {
        return { profit_amount: 0, missing_cost_lines: 1, estimated_cost_lines: 0 };
      }
      if (sql.includes('FROM inventory')) return { total: 0 };
      if (sql.includes('FROM staff')) return { total: 0 };
      throw new Error('Unexpected dashboard query');
    },
  };

  const result = await getOverview(db, 'TODAY', 'branch-1', new Date(2026, 11, 2, 12));

  assert.equal(result.overview.profitAmount, null);
  assert.equal(result.overview.profitIsEstimated, false);
});

test('revenue chart builds daily points from database totals and normalizes bars', async () => {
  const db = {
    async get(sql, ...params) {
      assert.match(sql, /FROM orders/);
      assert.equal((sql.match(/\?/g) ?? []).length, params.length);
      assert.ok(params.includes('branch-1'));
      return { day_0: 500000, day_1: 1500000, day_2: 0 };
    },
  };

  const points = await getRevenueChart(db, 3, 'branch-1', new Date(2026, 11, 2, 12));

  assert.deepEqual(points, [
    { day: '30', value: 0.5, heightPercent: 33 },
    { day: '01', value: 1.5, heightPercent: 100 },
    { day: '02', value: 0, heightPercent: 0, isActive: true },
  ]);
});

test('purchase receipt stores its unit import price on the transfer item', async () => {
  const writes = [];
  const db = {
    async run(sql, ...params) {
      writes.push({ sql, params });
      return { changes: 1 };
    },
    async get(sql) {
      assert.match(sql, /FROM stock_transfers/);
      return {
        id: 'receipt-1',
        code: 'PN-1001',
        type: 'IMPORT',
        status: 'RECEIVED',
        to_branch_id: 'branch-1',
        created_by_name: 'Manager',
        created_at: new Date(2026, 11, 2),
      };
    },
    async all(sql) {
      if (sql.includes('stock_transfer_items')) {
        return [
          {
            item_id: 'inventory-1',
            item_name: 'Product',
            quantity: 2,
            unit: 'piece',
            import_price: 150,
          },
        ];
      }
      return [];
    },
  };

  const transfer = await insertTransfer(db, {
    id: 'receipt-1',
    code: 'PN-1001',
    type: 'IMPORT',
    status: 'RECEIVED',
    toBranchId: 'branch-1',
    createdByName: 'Manager',
    createdAt: new Date(2026, 11, 2),
    items: [
      {
        itemId: 'inventory-1',
        itemName: 'Product',
        quantity: 2,
        unit: 'piece',
        importPrice: 150,
      },
    ],
  });

  const itemInsert = writes.find(({ sql }) => sql.includes('INSERT INTO stock_transfer_items'));
  assert.ok(itemInsert.sql.includes('import_price'));
  assert.equal(itemInsert.params[5], 150);
  assert.equal(transfer.items[0].importPrice, 150);
});
