/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("mensajes_entrantes");

  const record0 = new Record(collection);
    record0.set("contenido", "Cliente quiere cancelar pedido #12345 urgentemente");
    record0.set("estado", "requiere_humano");
    record0.set("tipo_respuesta", "action_card");
    record0.set("urgencia", "urgente");
    record0.set("respuesta_contenido", "{'titulo': 'Solicitud de Cancelaci\u00f3n Urgente', 'problema': 'Cliente reporta que necesita cancelar su pedido inmediatamente', 'detalles': ['Pedido #12345', 'Monto: $450.00', 'Estado: En preparaci\u00f3n', 'Raz\u00f3n: Cambio de planes'], 'contexto': 'El cliente ha intentado contactar 3 veces en las \u00faltimas 2 horas'}");
  try {
    app.save(record0);
  } catch (e) {
    if (e.message.includes("Value must be unique")) {
      console.log("Record with unique value already exists, skipping");
    } else {
      throw e;
    }
  }

  const record1 = new Record(collection);
    record1.set("contenido", "Cliente pregunta por estado de env\u00edo del pedido #67890");
    record1.set("estado", "requiere_humano");
    record1.set("tipo_respuesta", "status_card");
    record1.set("urgencia", "normal");
    record1.set("respuesta_contenido", "{'titulo': 'Consulta de Estado de Env\u00edo', 'pasos': ['Confirmado', 'Preparando', 'Enviado', 'Entregado'], 'paso_actual': 2, 'detalle': 'El pedido est\u00e1 siendo preparado en el almac\u00e9n. Se espera env\u00edo en 24 horas'}");
  try {
    app.save(record1);
  } catch (e) {
    if (e.message.includes("Value must be unique")) {
      console.log("Record with unique value already exists, skipping");
    } else {
      throw e;
    }
  }

  const record2 = new Record(collection);
    record2.set("contenido", "Error en transacci\u00f3n de pago, cliente no puede completar compra");
    record2.set("estado", "requiere_humano");
    record2.set("tipo_respuesta", "action_card");
    record2.set("urgencia", "urgente");
    record2.set("respuesta_contenido", "{'titulo': 'Error de Pago - Acci\u00f3n Requerida', 'problema': 'Cliente reporta error al procesar tarjeta de cr\u00e9dito', 'detalles': ['Error: Transacci\u00f3n rechazada', 'Intentos: 2', 'Monto: $189.99', 'M\u00e9todo: Visa'], 'contexto': 'Cliente est\u00e1 esperando asistencia inmediata'}");
  try {
    app.save(record2);
  } catch (e) {
    if (e.message.includes("Value must be unique")) {
      console.log("Record with unique value already exists, skipping");
    } else {
      throw e;
    }
  }

  const record3 = new Record(collection);
    record3.set("contenido", "Cliente pregunta sobre especificaciones t\u00e9cnicas del producto XYZ");
    record3.set("estado", "requiere_humano");
    record3.set("tipo_respuesta", "info_card");
    record3.set("urgencia", "normal");
    record3.set("respuesta_contenido", "{'titulo': 'Consulta de Especificaciones', 'items': [{'clave': 'Producto', 'valor': 'Monitor 4K UltraWide'}, {'clave': 'Resoluci\u00f3n', 'valor': '3840 x 1600'}, {'clave': 'Tama\u00f1o', 'valor': '34 pulgadas'}, {'clave': 'Conectividad', 'valor': 'HDMI 2.1, DisplayPort 1.4'}]}");
  try {
    app.save(record3);
  } catch (e) {
    if (e.message.includes("Value must be unique")) {
      console.log("Record with unique value already exists, skipping");
    } else {
      throw e;
    }
  }

  const record4 = new Record(collection);
    record4.set("contenido", "Cliente recibi\u00f3 producto defectuoso, solicita reemplazo inmediato");
    record4.set("estado", "requiere_humano");
    record4.set("tipo_respuesta", "action_card");
    record4.set("urgencia", "urgente");
    record4.set("respuesta_contenido", "{'titulo': 'Producto Defectuoso - Reemplazo Solicitado', 'problema': 'Cliente reporta que el producto lleg\u00f3 con da\u00f1o f\u00edsico', 'detalles': ['Pedido: #54321', 'Producto: Laptop Gaming', 'Da\u00f1o: Pantalla rota', 'Fecha de entrega: Hoy'], 'contexto': 'Cliente muy insatisfecho, requiere resoluci\u00f3n r\u00e1pida'}");
  try {
    app.save(record4);
  } catch (e) {
    if (e.message.includes("Value must be unique")) {
      console.log("Record with unique value already exists, skipping");
    } else {
      throw e;
    }
  }

  const record5 = new Record(collection);
    record5.set("contenido", "Cliente necesita cambiar direcci\u00f3n de entrega antes de que se env\u00ede");
    record5.set("estado", "requiere_humano");
    record5.set("tipo_respuesta", "info_card");
    record5.set("urgencia", "normal");
    record5.set("respuesta_contenido", "{'titulo': 'Cambio de Direcci\u00f3n de Entrega', 'items': [{'clave': 'Pedido', 'valor': '#98765'}, {'clave': 'Direcci\u00f3n Actual', 'valor': 'Calle Principal 123, Apt 4B'}, {'clave': 'Nueva Direcci\u00f3n', 'valor': 'Avenida Central 456, Apt 2A'}, {'clave': 'Tiempo Disponible', 'valor': '2 horas antes del env\u00edo'}]}");
  try {
    app.save(record5);
  } catch (e) {
    if (e.message.includes("Value must be unique")) {
      console.log("Record with unique value already exists, skipping");
    } else {
      throw e;
    }
  }
}, (app) => {
  // Rollback: record IDs not known, manual cleanup needed
})
