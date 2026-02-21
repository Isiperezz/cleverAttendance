/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");

  collection.fields.add(new TextField({
    name: "conversation_id",
    required: false,
  }));

  collection.fields.add(new TextField({
    name: "role",
    required: false,
  }));

  collection.fields.add(new TextField({
    name: "nota_humano",
    required: false,
  }));

  collection.addIndex("idx_conversation_id", false, "conversation_id", "");

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");
  collection.fields.removeByName("conversation_id");
  collection.fields.removeByName("role");
  collection.fields.removeByName("nota_humano");
  return app.save(collection);
});
