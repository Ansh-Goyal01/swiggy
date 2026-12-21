import { useRef, useState } from "react";
import { FileDown, FileUp } from "lucide-react";
import { menuFile, exportLiveMenu } from "@/lib/swiggy/menu-file";
import type { Evening } from "../useEvening";
export function downloadMenu(
  menu: Parameters<typeof exportLiveMenu>[0],
  bills: Evening["bills"],
) {
  const file = exportLiveMenu(menu, bills);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }),
  );
  a.download = "Swiggy-Batch-menu.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export default function MenuTransfer({ e }: { e: Evening }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, fail] = useState("");
  const count = Object.keys(e.bills).length;
  async function load(file: File) {
    fail("");
    try {
      if (file.size > 20000) throw Error();
      const parsed = menuFile.parse(JSON.parse(await file.text()));
      await e.changeMenu(parsed);
    } catch {
      fail(
        "Use the menu JSON with three different dishes and matching totals. Leave out personal details.",
      );
    }
  }
  function download() {
    if (!e.menu) return;
    try {
      downloadMenu(e.menu, e.bills);
    } catch {
      fail(
        "Couldn’t verify all three bills. Check that every dish has a complete total.",
      );
    }
  }
  if (e.props.live && !e.live) return null;
  return (
    <div className="transfer">
      <div className="caption">Restaurant data</div>
      {e.live ? (
        <>
          <small>
            Open each dish’s bill in Live mode. Export includes menu prices and
            fees only. No purchase is needed.
          </small>
          <button
            className="secondary"
            disabled={count !== 3 || e.busy}
            onClick={download}
          >
            <FileDown />
            Export bills ({count}/3)
          </button>
        </>
      ) : (
        <>
          <small>
            {e.imported
              ? e.imported.restaurant +
                " · " +
                e.imported.source +
                " · " +
                e.imported.date
              : "Load three one-meal bills from one restaurant. Importing starts a new evening."}
          </small>
          <input
            type="file"
            ref={input}
            accept=".json,application/json"
            aria-label="Restaurant menu file"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void load(file);
            }}
          />
          <button
            className="secondary"
            disabled={e.busy}
            onClick={() => input.current?.click()}
          >
            <FileUp />
            Import menu JSON
          </button>
          {e.imported && (
            <button
              className="secondary"
              disabled={e.busy}
              onClick={() => {
                fail("");
                e.changeMenu();
              }}
            >
              Restore original menu
            </button>
          )}
        </>
      )}
      {error && (
        <small className="error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
