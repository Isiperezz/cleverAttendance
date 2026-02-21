/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
    const superusers = app.findCollectionByNameOrId("_superusers")
    const record = new Record(superusers)

    record.set("email", "admin@hermes.local")
    record.set("password", "admin1234567890")

    app.save(record)
})
