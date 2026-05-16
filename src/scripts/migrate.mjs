import { closePool, pingDatabase, runSqlFile } from "../lib/db.mjs";

async function main() {
  await pingDatabase();
  await runSqlFile("./db/schema.sql");
  console.log("Schema applied: db/schema.sql");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
