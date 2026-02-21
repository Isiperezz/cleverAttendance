/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");
  collection.listRule = "";
  collection.viewRule = "";
  collection.createRule = "";
  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");
  collection.listRule = "";
  collection.viewRule = "";
  collection.createRule = "";
  return app.save(collection);
})
