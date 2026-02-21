/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");

  collection.fields.add(new TextField({
    name: "tenant_config",
    required: false,
  }));

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");
  collection.fields.removeByName("tenant_config");
  return app.save(collection);
});
