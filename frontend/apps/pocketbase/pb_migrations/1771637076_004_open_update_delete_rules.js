/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");

  // Empty string = anyone can update/delete (same as listRule/viewRule/createRule).
  // null = only superusers. We need the Python backend to be able to update records.
  collection.updateRule = "";
  collection.deleteRule = "";

  app.save(collection);

  // Re-read and verify the value was saved (workaround for PocketBase JS runtime
  // coercing empty string to null on some versions).
  const verify = app.findCollectionByNameOrId("mensajes_entrantes");
  if (verify.updateRule === null) {
    // Force via raw SQL as a fallback
    app.db().newQuery(
      "UPDATE _collections SET update_rule='' WHERE name='mensajes_entrantes'"
    ).execute();
  }
}, (app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");
  collection.updateRule = null;
  collection.deleteRule = null;
  app.save(collection);
});
