import React, { useEffect, useMemo, useRef } from "react";
import { create } from "zustand";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
} from "@tanstack/react-table";
import type { ColumnDef } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";

type Level = "client" | "algo" | "market";

type Order = {
  id: number;
  parentId?: number;
  level: Level;

  clientOrderId: number;

  symbol: string;
  ric: string;
  exchange: string;

  trader: string;
  clientName: string;

  side: "BUY" | "SELL" | "SHORT";

  quantity: number;
  doneQty: number;
  availableQty: number;

  price: number;
  avgPrice: number;

  state: string;
  tif: string;

  created: string;
};

type Store = {
  ordersById: Map<number, Order>;
  childrenByParent: Map<number, number[]>;
  selectedId: number | null;
  sortConfig: { key: keyof Order; direction: "asc" | "desc" } | null;
  filterText: string;

  init: () => void;
  select: (id: number) => void;
  randomUpdate: () => void;
  setSort: (key: keyof Order) => void;
  setFilter: (text: string) => void;
};

const useStore = create<Store>((set, get) => ({
  ordersById: new Map(),
  childrenByParent: new Map(),
  selectedId: null,
  sortConfig: null,
  filterText: "",
  setSort: (key) => set((state) => {
    const isSameKey = state.sortConfig?.key === key;
    const direction = isSameKey && state.sortConfig?.direction === "asc" ? "desc" : "asc";
    return { sortConfig: { key, direction } };
  }),
  setFilter: (text) => set({ filterText: text }),
  init: () => {
    const symbols = ["AAPL", "MSFT", "GOOG", "TSLA", "AMZN"];
    const exchanges = ["NASDAQ", "NYSE", "BSE", "NSE"];
    const traders = ["TRDR1", "TRDR2", "TRDR3"];
    const clients = ["Goldman", "Morgan", "JP", "Citi"];
    const sides: Order["side"][] = ["BUY", "SELL", "SHORT"];
    const states = ["NEW", "PARTIAL", "FILLED", "CANCELLED"];
    const tifs = ["DAY", "IOC", "GTC"];
    const rand = (arr: any[]) => arr[Math.floor(Math.random() * arr.length)];
    const randInt = (min: number, max: number) =>
      Math.floor(Math.random() * (max - min + 1)) + min;
    if (get().ordersById.size > 0) return;

    const ordersById = new Map<number, Order>();
    const childrenByParent = new Map<number, number[]>();

    let id = 1;
    const now = new Date().toISOString();

    const add = (order: Order) => {
      ordersById.set(order.id, order);
      if (order.parentId) {
        if (!childrenByParent.has(order.parentId)) {
          childrenByParent.set(order.parentId, []);
        }
        childrenByParent.get(order.parentId)!.push(order.id);
      }
    };

    for (let c = 0; c < 50; c++) {
      const clientId = id++;
      const symbol = rand(symbols);
      const qty = randInt(500, 5000);
      const done = randInt(0, qty);

      add({
        id: clientId,
        level: "client",
        clientOrderId: clientId,
        symbol,
        ric: symbol + ".OQ",
        exchange: rand(exchanges),
        trader: rand(traders),
        clientName: rand(clients),
        side: rand(sides),

        quantity: qty,
        doneQty: done,
        availableQty: qty - done,

        price: randInt(80, 500) + Math.random(),
        avgPrice: randInt(80, 500) + Math.random(),

        state: rand(states),
        tif: rand(tifs),
        created: now,
      });

      for (let a = 0; a < 3; a++) {
        const algoId = id++;

        add({
          id: algoId,
          parentId: clientId,
          level: "algo",
          clientOrderId: clientId,
          symbol,
          ric: symbol + ".OQ",
          exchange: rand(exchanges),
          trader: rand(traders),
          clientName: rand(clients),
          side: rand(sides),

          quantity: qty,
          doneQty: done,
          availableQty: qty - done,

          price: randInt(80, 500) + Math.random(),
          avgPrice: randInt(80, 500) + Math.random(),

          state: rand(states),
          tif: rand(tifs),
          created: now,
        });

        for (let m = 0; m < 50; m++) {
          const marketId = id++;
          const price = 100 + Math.random();

          add({
            id: marketId,
            parentId: algoId,
            level: "market",
            clientOrderId: clientId,
            symbol,
            ric: symbol + ".OQ",
            exchange: rand(exchanges),
            trader: rand(traders),
            clientName: rand(clients),
            side: rand(sides),

            quantity: qty,
            doneQty: done,
            availableQty: qty - done,

            price: randInt(80, 500) + Math.random(),
            avgPrice: randInt(80, 500) + Math.random(),

            state: rand(states),
            tif: rand(tifs),
            created: now,
          });
        }
      }
    }

    set({ ordersById, childrenByParent });
  },

  select: (id) => set({ selectedId: id }),

  randomUpdate: () => {
    const { ordersById } = get();
    const keys = Array.from(ordersById.keys());
    const id = keys[Math.floor(Math.random() * keys.length)];
    const order = ordersById.get(id)!;

    order.price += (Math.random() - 0.5) * 0.5;
    order.doneQty = Math.min(order.quantity, order.doneQty + Math.random() * 5);

    set({ ordersById: new Map(ordersById) });
  },
}));

function Table({ data, onRowClick }: any) {
  const columns = useMemo<ColumnDef<any>[]>(() => [
    { header: "Order ID", accessorKey: "id", size: 80 },
    { header: "Client ID", accessorKey: "clientOrderId", size: 80 },
    { header: "Parent", accessorKey: "parentId", size: 80 },

    { header: "Symbol", accessorKey: "symbol", size: 90 },
    { header: "RIC", accessorKey: "ric", size: 110 },
    { header: "Exch", accessorKey: "exchange", size: 100 },

    { header: "Client", accessorKey: "clientName", size: 120 },
    { header: "Trader", accessorKey: "trader", size: 90 },

    {
      header: "Side",
      accessorKey: "side",
      size: 70,
      cell: (info) => {
        const v = info.getValue() as string;
        return <span style={{ color: v === "BUY" ? "#00c853" : "#ff5252" }}>{v}</span>;
      },
    },

    { header: "Qty", accessorKey: "quantity", size: 80 },
    { header: "Done", accessorKey: "doneQty", size: 80 },
    { header: "Avail", accessorKey: "availableQty", size: 80 },

    {
      header: "Done %",
      size: 90,
      cell: (info) => {
        const r = info.row.original;
        return ((r.doneQty / r.quantity) * 100).toFixed(1) + "%";
      },
    },

    {
      header: "Price",
      accessorKey: "price",
      size: 90,
      cell: (i) => Number(i.getValue()).toFixed(2),
    },

    {
      header: "Avg Px",
      accessorKey: "avgPrice",
      size: 90,
      cell: (i) => Number(i.getValue()).toFixed(2),
    },

    {
      header: "Order Val",
      size: 110,
      cell: (i) => {
        const r = i.row.original;
        return (r.quantity * r.price).toFixed(0);
      },
    },

    {
      header: "Done Val",
      size: 110,
      cell: (i) => {
        const r = i.row.original;
        return (r.doneQty * r.avgPrice).toFixed(0);
      },
    },

    { header: "State", accessorKey: "state", size: 90 },
    { header: "TIF", accessorKey: "tif", size: 70 },

    { header: "Created", accessorKey: "created", size: 180 },
  ], []);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const headerGroups = table.getHeaderGroups();

  const gridTemplate = headerGroups[0].headers
    .map((h) => `${(h.column.columnDef.size as number) || 100}px`)
    .join(" ");

  const parentRef = useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 32,
  });

  const totalWidth = headerGroups[0].headers.reduce(
    (sum, h) => sum + ((h.column.columnDef.size as number) || 100),
    0
  );

  return (
    <div
      ref={parentRef}
      style={{
        height: 320,
        overflow: "auto",
        border: "1px solid #2a2f3a",
        background: "#0f1117",
        color: "#cbd5e1",
        fontSize: 12,
      }}
    >
      <div style={{ width: totalWidth }}>
      {/* HEADER */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: gridTemplate,
          background: "#1a1d25",
          borderBottom: "1px solid #2a2f3a",
          fontWeight: 600,
          position: "sticky",
          top: 0,
          zIndex: 2,
        }}
      >
        {headerGroups[0].headers.map((header) => {
          const sortConfig = useStore(s => s.sortConfig);
          const setSort = useStore(s => s.setSort);
          const isSorted = sortConfig?.key === header.column.columnDef.accessorKey;

          return (
            <div 
              key={header.id} 
              onClick={() => setSort(header.column.columnDef.accessorKey as keyof Order)}
              style={{ padding: "6px", cursor: "pointer", userSelect: "none" }}
            >
              {flexRender(header.column.columnDef.header, header.getContext())}
              {isSorted && sortConfig?.direction === "asc" && " ▲"}
              {isSorted && sortConfig?.direction === "desc" && " ▼"}
            </div>
          );
        })}
      </div>

      {/* BODY */}
      <div style={{ height: rowVirtualizer.getTotalSize(), position: "relative" }}>
        {rowVirtualizer.getVirtualItems().map((virtualRow) => {
          const rows = table.getRowModel().rows;
          const row = rows[virtualRow.index];
          if (!row) return null;

          return (
            <div
              key={row.id}
              onClick={() => onRowClick?.(row.original.id)}
              style={{
                position: "absolute",
                transform: `translateY(${virtualRow.start}px)`,
                display: "grid",
                gridTemplateColumns: gridTemplate,
                width: totalWidth,
                borderBottom: "1px solid #1f2937",
                cursor: "pointer",
              }}
            >
              {row.getVisibleCells().map((cell) => (
                <div
                  key={cell.id}
                  style={{
                    padding: "4px",
                    paddingLeft: (row.original.depth || 0) * 12 + 4,
                    whiteSpace: "nowrap",
                  }}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      
    </div>
    </div>
  );
}

export default function App() {
  const init = useStore((s) => s.init);
  const ordersById = useStore((s) => s.ordersById);
  const childrenByParent = useStore((s) => s.childrenByParent);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const randomUpdate = useStore((s) => s.randomUpdate);
  const sortConfig = useStore((s) => s.sortConfig);
  const filterText = useStore((s) => s.filterText);
  const setFilter = useStore(s => s.setFilter);

  useEffect(() => {
    init();
    const interval = setInterval(randomUpdate, 500);
    return () => clearInterval(interval);
  }, []);

  const mainRows = useMemo(() => {
  const { ordersById, childrenByParent, sortConfig, filterText } = useStore.getState();
  
  // 1. Get all Client orders
  let clients = Array.from(ordersById.values()).filter(o => o.level === "client");

  // 2. Apply Filtering
  const matchesFilter = (order: Order, filter: string) => {
    const f = filter.toLowerCase();

    return Object.values(order).some(val =>
      String(val).toLowerCase().includes(f)
    );
  };

  if (filterText) {
    clients = clients.filter(client => {
      const clientMatches = matchesFilter(client, filterText);

      const children = childrenByParent.get(client.id) || [];

      const childMatches = children.some(cid =>
        matchesFilter(ordersById.get(cid)!, filterText)
      );

      // Keep client if:
      // - client matches OR
      // - any child matches
      return clientMatches || childMatches;
    });
}

  // 3. Apply Sorting (On Clients only)
  if (sortConfig) {
    clients.sort((a, b) => {
      const v1 = a[sortConfig.key];
      const v2 = b[sortConfig.key];
      if (v1 < v2) return sortConfig.direction === "asc" ? -1 : 1;
      if (v1 > v2) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }

  // 4. Rebuild the list with Algos underneath
  const rows: any[] = [];
  clients.forEach(client => {
    rows.push({ ...client, depth: 0 });
    const algos = childrenByParent.get(client.id) || [];
    algos.forEach(aid => {
      rows.push({ ...ordersById.get(aid), depth: 1 });
    });
  });

  return rows;
}, [ordersById, childrenByParent, sortConfig, filterText]);


  const marketRows = useMemo(() => {
    if (!selectedId) return [];

    const result: any[] = [];

    const dfs = (id: number) => {
      const children = childrenByParent.get(id) || [];
      for (let cid of children) {
        const child = ordersById.get(cid)!;
        if (child.level === "market") result.push(child);
        else dfs(cid);
      }
    };

    dfs(selectedId);
    return result;
  }, [selectedId, ordersById, childrenByParent]);

  return (
    <div style={{ padding: 20, height: "100vh" }}>
      <h2>Main Orders (Client + Algo)</h2>
      <input
        value={filterText}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter orders..."
        style={{
          marginBottom: 10,
          padding: 6,
          width: 300
        }}
      />
      <Table data={mainRows} onRowClick={select} />

      <h2 style={{ marginTop: 20 }}>Market Orders</h2>
      <Table data={marketRows} />
    </div>
  );
}