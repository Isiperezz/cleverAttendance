/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");

  // Delete ALL existing records from mensajes_entrantes to start with a clean DB.
  const records = app.findAllRecords(collection);
  for (const record of records) {
    app.delete(record);
  }

  console.log(`[migration] Deleted ${records.length} seed records from mensajes_entrantes`);
}, (app) => {
  // Rollback: no-op — the original seed migration can be re-run if needed
});
