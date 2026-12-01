import "dotenv/config";
import { pool } from "../index";
import { syncAllOperatorFullArt } from "../../modules/operators/operators.sync";

syncAllOperatorFullArt()
  .catch((err) => {
    console.error("[db:sync-art] Failed to sync full art:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
