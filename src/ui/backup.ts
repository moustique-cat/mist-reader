import { TOKENIZER } from "../core/constants";
import { backupFileName } from "../core/format";
import {
  blankProgress,
  mergeProgress,
  progressFromBackup,
} from "../core/progress";
import type { BackupFile, BackupItem, TextMeta } from "../core/types";
import type { AppState } from "./app-state";
import { byId } from "./dom";
import { errorText, showNote } from "./notes";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/** Wires "Back up to a file" and "Restore from a backup"; results show in `keepMsg`. */
export function wireBackup(state: AppState, keepMsg: HTMLElement): void {
  const say = (msg: string) => showNote(keepMsg, msg);
  const restoreInput = byId<HTMLInputElement>("restore-input");

  byId("backup-btn").addEventListener("click", () => {
    // Texts whose body can't be read are left out; the rest keep list order.
    const jobs = Array.from(state.texts.keys()).map((id) =>
      state.bodies.get(id).then(
        (body): BackupItem => ({
          id,
          // looked up once the body arrives, as before
          meta: state.texts.get(id) as TextMeta,
          body,
          progress:
            state.store.readProgress(id) || state.progress.get(id) || null,
        }),
        () => null,
      ),
    );
    Promise.all(jobs).then((results) => {
      const items = results.filter((it) => it !== null);
      const data: BackupFile = {
        app: "mist-reader",
        version: 1,
        exportedAt: new Date().toISOString(),
        texts: items,
      };
      const blob = new Blob([JSON.stringify(data)], {
        type: "application/json",
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = backupFileName(new Date());
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      say(
        "Backed up " +
          items.length +
          (items.length === 1 ? " text." : " texts.") +
          " Keep the file somewhere you’ll find it.",
      );
    });
  });

  byId("restore-btn").addEventListener("click", () => {
    restoreInput.value = "";
    restoreInput.click();
  });

  restoreInput.addEventListener("change", () => {
    const f = restoreInput.files && restoreInput.files[0];
    if (!f) return;
    f.text()
      .then((txt) => {
        let data: unknown;
        try {
          data = JSON.parse(txt);
        } catch {
          data = null;
        }
        if (
          !isRecord(data) ||
          data.app !== "mist-reader" ||
          !Array.isArray(data.texts)
        ) {
          say("That file isn’t a Mist Reader backup.");
          return;
        }
        let added = 0;
        let updated = 0;
        let skipped = 0;
        let failed: unknown = null;

        // Items are untrusted: the original's checks, and progress is checked too.
        const restoreOne = (it: unknown): Promise<void> | undefined => {
          if (
            !isRecord(it) ||
            typeof it.id !== "string" ||
            !it.meta ||
            typeof it.body !== "string"
          ) {
            skipped++;
            return;
          }
          const tokenizer = isRecord(it.meta) ? it.meta.tokenizer : undefined;
          if ((tokenizer || 1) !== TOKENIZER) {
            skipped++;
            return;
          }
          // Malformed progress counts as none, so it can't lower saved progress.
          const progress = progressFromBackup(it.progress);
          if (!state.texts.has(it.id)) {
            state.bodies.set(it.id, it.body);
            return state.store
              .createText(
                it.id,
                it.meta as TextMeta,
                it.body,
                // no saved progress: levels stay empty, as before (decoding pads)
                progress || blankProgress(0, Date.now()),
              )
              .then(() => {
                added++;
              });
          }
          const merged = mergeProgress(
            state.store.readProgress(it.id),
            progress,
          );
          if (!merged) return;
          return state.store.writeProgress(it.id, merged).then(() => {
            updated++;
          });
        };

        let p = Promise.resolve();
        for (const it of data.texts as unknown[]) {
          p = p
            .then(() => restoreOne(it))
            .catch((e: unknown) => {
              failed = e;
            });
        }
        p.then(() => {
          const parts: string[] = [];
          if (added)
            parts.push("added " + added + (added === 1 ? " text" : " texts"));
          if (updated) parts.push("brought " + updated + " up to date");
          if (skipped) parts.push("skipped " + skipped + " it couldn’t read");
          let msg = parts.length
            ? "Restored: " + parts.join(", ") + "."
            : "Nothing to restore.";
          if (failed)
            msg += " Some texts weren’t restored. " + errorText(failed);
          say(msg);
        });
      })
      .catch(() => say("That file couldn’t be read."));
  });
}
