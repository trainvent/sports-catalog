import { DATA_RELEASE } from "../../../lib/config.ts";
import { readWorkbookCatalog } from "../../../lib/workbook/online.ts";
import { WORKBOOK_UI } from "./workbook-ui.ts";

export function loadWorkbookCatalog(release = DATA_RELEASE) {
  return readWorkbookCatalog(path => fetch(path, { credentials: "omit" }), WORKBOOK_UI, release);
}
