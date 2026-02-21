/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");
  
  collection.fields.add(new SelectField({
    name: "urgencia",
    required: false,
    values: ["urgente", "normal"]
  }));
  
  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");
  collection.fields.removeByName("urgencia");
  return app.save(collection);
})
