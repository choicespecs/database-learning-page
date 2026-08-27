import { useState } from "react";
import { Node } from "./primitives/Node";
import { Arrow } from "./primitives/Arrow";
import { InfoPanel } from "./primitives/InfoPanel";

type Kind = "1:1" | "1:N" | "M:N";

const KIND_ORDER: Kind[] = ["1:1", "1:N", "M:N"];
const KIND_LABELS: Record<Kind, string> = {
  "1:1": "One-to-One",
  "1:N": "One-to-Many",
  "M:N": "Many-to-Many",
};

interface TableSpec {
  id: string;
  label: string;
  fields: string[];
  note: string;
}

interface EdgeSpec {
  from: string;
  to: string;
  label: string;
  /** cardinality marker drawn at the `from` end */
  fromCard: string;
  /** cardinality marker drawn at the `to` end */
  toCard: string;
}

interface KindSpec {
  tables: TableSpec[];
  edges: EdgeSpec[];
  /** table that carries the foreign key(s) — highlighted */
  highlight: string;
  summary: string;
}

const KINDS: Record<Kind, KindSpec> = {
  "1:1": {
    tables: [
      {
        id: "users",
        label: "Users",
        fields: ["user_id (PK)", "email", "password_hash"],
        note: "The core account row. At most one profile row points back to it.",
      },
      {
        id: "profiles",
        label: "Profiles",
        fields: ["profile_id (PK)", "user_id (FK, UNIQUE)", "bio", "avatar_url"],
        note: "Rarely-read or bulky columns split into their own table. The UNIQUE constraint on user_id is what makes this one-to-one rather than one-to-many — a user can never accumulate a second profile row.",
      },
    ],
    edges: [
      { from: "profiles", to: "users", label: "user_id", fromCard: "1", toCard: "1" },
    ],
    highlight: "profiles",
    summary:
      "One row on each side. Put the FK on either table and add a UNIQUE constraint to it. Often used to split a wide table or to isolate sensitive columns.",
  },
  "1:N": {
    tables: [
      {
        id: "customers",
        label: "Customers",
        fields: ["customer_id (PK)", "name", "email"],
        note: "The 'one' side. Notice it stores nothing about orders — no list of order IDs.",
      },
      {
        id: "orders",
        label: "Orders",
        fields: ["order_id (PK)", "customer_id (FK)", "total", "placed_at"],
        note: "The 'many' side. Every order carries the customer_id it belongs to. Many orders share one customer_id; each order has exactly one.",
      },
    ],
    edges: [
      { from: "orders", to: "customers", label: "customer_id", fromCard: "N", toCard: "1" },
    ],
    highlight: "orders",
    summary:
      "The most common relationship. The foreign key always lives on the many side. A nullable FK means the link is optional (an order with no customer); NOT NULL makes it mandatory.",
  },
  "M:N": {
    tables: [
      {
        id: "students",
        label: "Students",
        fields: ["student_id (PK)", "name"],
        note: "One 'many' side. A student relates to any number of courses — through the junction table, never directly.",
      },
      {
        id: "enrollments",
        label: "Enrollments",
        fields: ["student_id (FK)", "course_id (FK)", "grade", "enrolled_at"],
        note: "The junction table. Its primary key is the pair (student_id, course_id), so the same student can't enrol in the same course twice. Attributes of the pairing itself — grade, enrolled_at — live here, not on Students or Courses.",
      },
      {
        id: "courses",
        label: "Courses",
        fields: ["course_id (PK)", "title"],
        note: "The other 'many' side. A course relates to any number of students, again only through the junction table.",
      },
    ],
    edges: [
      { from: "enrollments", to: "students", label: "student_id", fromCard: "N", toCard: "1" },
      { from: "enrollments", to: "courses", label: "course_id", fromCard: "N", toCard: "1" },
    ],
    highlight: "enrollments",
    summary:
      "A relational database has no direct many-to-many. You model it as two one-to-many relationships pointing into a junction (join) table in the middle.",
  },
};

const NODE_WIDTH = 168;
const NODE_HEIGHT = 60;
const NODE_GAP = 104;
const ROW_Y = 44;

export default function RelationshipsDiagram() {
  const [kind, setKind] = useState<Kind>("1:N");
  const [selected, setSelected] = useState<string | null>(null);

  const spec = KINDS[kind];
  const ids = spec.tables.map((t) => t.id);

  const maxTables = Math.max(...KIND_ORDER.map((k) => KINDS[k].tables.length));
  const viewWidth = maxTables * (NODE_WIDTH + NODE_GAP) - NODE_GAP + 20;
  const viewHeight = ROW_Y + NODE_HEIGHT + 34;
  const rowWidth = ids.length * (NODE_WIDTH + NODE_GAP) - NODE_GAP;
  const offsetX = (viewWidth - 20 - rowWidth) / 2;

  const xById = Object.fromEntries(ids.map((id, i) => [id, offsetX + i * (NODE_WIDTH + NODE_GAP)]));
  const idxById = Object.fromEntries(ids.map((id, i) => [id, i]));

  function edgeX(id: string, otherId: string) {
    return idxById[otherId] > idxById[id] ? xById[id] + NODE_WIDTH : xById[id];
  }

  const lineY = ROW_Y + NODE_HEIGHT / 2;
  const selectedTable = spec.tables.find((t) => t.id === selected) ?? null;

  return (
    <div>
      <div className="diagram-toggle-group" role="tablist" aria-label="Relationship type">
        {KIND_ORDER.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            className={`diagram-toggle${kind === k ? " diagram-toggle--active" : ""}`}
            onClick={() => {
              setKind(k);
              setSelected(null);
            }}
          >
            {KIND_LABELS[k]}
          </button>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        width="100%"
        role="img"
        aria-label={`${KIND_LABELS[kind]} relationship schema`}
      >
        {spec.edges.map((e, i) => {
          const fromX = edgeX(e.from, e.to);
          const toX = edgeX(e.to, e.from);
          const dir = toX > fromX ? 1 : -1;
          return (
            <g key={i}>
              <Arrow x1={fromX} y1={lineY} x2={toX} y2={lineY} label={e.label} />
              <text
                x={fromX + dir * 12}
                y={lineY + 16}
                textAnchor="middle"
                fill="var(--diagram-text)"
                fontFamily="var(--font-mono)"
                fontSize="12"
                fontWeight={600}
              >
                {e.fromCard}
              </text>
              <text
                x={toX - dir * 12}
                y={lineY + 16}
                textAnchor="middle"
                fill="var(--diagram-text)"
                fontFamily="var(--font-mono)"
                fontSize="12"
                fontWeight={600}
              >
                {e.toCard}
              </text>
            </g>
          );
        })}
        {spec.tables.map((t) => (
          <Node
            key={t.id}
            x={xById[t.id]}
            y={ROW_Y}
            width={NODE_WIDTH}
            height={NODE_HEIGHT}
            label={t.label}
            sublabel={t.fields[0]}
            state={t.id === spec.highlight ? "healthy" : "neutral"}
            onClick={() => setSelected(t.id)}
          />
        ))}
      </svg>

      <InfoPanel
        label={selectedTable?.label ?? KIND_LABELS[kind]}
        content={
          selectedTable
            ? `Columns: ${selectedTable.fields.join(", ")}. ${selectedTable.note}`
            : spec.summary
        }
        hint="Click a table to see its columns and the role it plays."
      />

      <div className="diagram-legend">
        <div className="diagram-legend__item">
          <span className="diagram-legend__swatch" style={{ background: "var(--diagram-state-healthy)" }} />
          Table that holds the foreign key(s)
        </div>
        <div className="diagram-legend__item">1 / N — how many rows that side can match</div>
      </div>
    </div>
  );
}
